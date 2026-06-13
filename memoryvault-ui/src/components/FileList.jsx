import React, { useState, useEffect } from "react";
import api from "../services/api";
import { 
  FileIcon, FileTextIcon, PdfIcon, ImageIcon, WordIcon, 
  DownloadIcon, ShareIcon, DeleteIcon, ChatIcon 
} from "./Icons";

function FileList({ refreshTrigger, onChatSelect, onDownload, onShare, onDelete, searchMatch, setSearchMatch }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState("info");
  const limit = 5;

  // Sync page state with searchMatch page
  useEffect(() => {
    if (searchMatch && searchMatch.page && page !== searchMatch.page) {
      setPage(searchMatch.page);
    }
  }, [searchMatch]);

  // Handle scroll and auto-download when file is loaded on current page
  useEffect(() => {
    if (searchMatch && files.some(f => f.id === searchMatch.id)) {
      // Scroll to matched file row
      setTimeout(() => {
        const el = document.getElementById(`file-row-${searchMatch.id}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 300);

      // If banner click action is pending, trigger download
      if (searchMatch.action === "open") {
        const file = files.find(f => f.id === searchMatch.id);
        if (file) {
          handleDownload(file.id, file.original_name || file.filename);
        }
        // Reset action so it runs only once
        if (setSearchMatch) {
          setSearchMatch(prev => prev ? { ...prev, action: null } : null);
        }
      }
    }
  }, [files, searchMatch]);

  useEffect(() => {
    fetchFiles();
  }, [page, refreshTrigger]);

  async function fetchFiles() {
    setLoading(true);
    try {
      const response = await api.get(`/files?page=${page}&limit=${limit}`);
      const data = response.data || [];
      setFiles(data);
      setHasMore(data.length === limit);
    } catch (error) {
      showToast("Failed to load files", "error");
    } finally {
      setLoading(false);
    }
  }

  function showToast(msg, type = "info") {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => setToastMessage(""), 3000);
  }

  function parseFilename(rawName) {
    if (!rawName) return { name: "Unknown", ext: "", version: "v1" };
    
    // Check if it matches: filename.ext_v<digits>
    const match = rawName.match(/(.*)_v(\d+)$/);
    let displayName = rawName;
    let version = "v1";

    if (match) {
      displayName = match[1];
      version = `v${match[2]}`;
    }

    const ext = "." + displayName.split(".").pop().toLowerCase();
    return { name: displayName, ext, version };
  }

  function getFileIcon(ext) {
    switch (ext) {
      case ".pdf":
        return <PdfIcon style={{ color: "#ef4444" }} />;
      case ".png":
      case ".jpg":
      case ".jpeg":
        return <ImageIcon style={{ color: "#06b6d4" }} />;
      case ".txt":
        return <FileTextIcon style={{ color: "#9ca3af" }} />;
      case ".docx":
      case ".doc":
        return <WordIcon style={{ color: "#3b82f6" }} />;
      default:
        return <FileIcon style={{ color: "var(--color-primary)" }} />;
    }
  }

  function formatSize(bytes) {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  async function handleDownload(id, rawName) {
    const parsed = parseFilename(rawName);
    try {
      const response = await api.get(`/download/${id}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", parsed.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast("Download started", "success");
      if (onDownload) onDownload(parsed.name);
    } catch (err) {
      showToast("Download failed", "error");
    }
  }

  async function handleShare(id) {
    const file = files.find(f => f.id === id);
    const parsed = parseFilename(file?.filename);
    try {
      const response = await api.post(`/share/${id}`);
      const link = response.data.share_link;
      await navigator.clipboard.writeText(link);
      showToast("Share link copied to clipboard!", "success");
      if (onShare) onShare(parsed.name);
    } catch (err) {
      showToast("Sharing failed", "error");
    }
  }

  async function handleDelete(id) {
    const file = files.find(f => f.id === id);
    const parsed = parseFilename(file?.filename);
    try {
      await api.delete(`/file/${id}`);
      showToast("File deleted", "success");
      setDeletingId(null);
      fetchFiles();
      if (onDelete) onDelete(parsed.name);
    } catch (err) {
      showToast(err.response?.data?.error || "Delete failed", "error");
    }
  }

  return (
    <div className="glass-panel animate-fade-in" style={{ padding: "24px", minHeight: "350px", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h3 style={{ fontSize: "1.1rem", color: "var(--text-primary)" }}>Your Vaulted Files</h3>
        <button 
          onClick={fetchFiles}
          className="btn btn-secondary" 
          style={{ padding: "6px 14px", fontSize: "0.8rem" }}
        >
          Refresh List
        </button>
      </div>

      {loading ? (
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "12px", padding: "40px 0" }}>
          <div className="animate-spin" style={{
            width: "30px",
            height: "30px",
            border: "3px solid #2d2d39",
            borderTopColor: "var(--color-primary)",
            borderRadius: "50%"
          }} />
          <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Scanning vault...</span>
        </div>
      ) : files.length === 0 ? (
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "8px", padding: "40px 0" }}>
          <span style={{ fontSize: "2.5rem" }}>📦</span>
          <span style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text-secondary)" }}>Vault is empty</span>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Upload files above to secure them in the vault</span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1 }}>
          {files.map((file) => {
            const parsed = parseFilename(file.original_name || file.filename);
            parsed.version = `v${file.version || 1}`;
            const isMatched = searchMatch && searchMatch.id === file.id;
            const isDeleting = deletingId === file.id;

            return (
              <div 
                key={file.id} 
                id={`file-row-${file.id}`}
                className="glass-panel" 
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 20px",
                  background: isMatched ? "rgba(139, 92, 246, 0.08)" : "var(--bg-main)",
                  borderColor: isMatched ? "var(--color-primary)" : "var(--border-subtle)",
                  boxShadow: isMatched ? "0 0 15px rgba(139, 92, 246, 0.2)" : "none",
                  borderRadius: "12px",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--bg-card-hover)";
                  e.currentTarget.style.borderColor = "var(--border-accent)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = isMatched ? "rgba(139, 92, 246, 0.08)" : "var(--bg-main)";
                  e.currentTarget.style.borderColor = isMatched ? "var(--color-primary)" : "var(--border-subtle)";
                }}
              >
                {/* File Info */}
                <div style={{ display: "flex", alignItems: "center", gap: "14px", overflow: "hidden", flex: 1 }}>
                  <div style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "8px",
                    background: "#16161c",
                    border: "1px solid var(--border-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}>
                    {getFileIcon(parsed.ext)}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", overflow: "hidden", textAlign: "left" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "var(--text-primary)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }} title={parsed.name}>
                        {parsed.name}
                      </span>
                      <span className="badge badge-version">{parsed.version}</span>
                    </div>
                    <span className="badge badge-size" style={{ alignSelf: "flex-start" }}>
                      {formatSize(file.size)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {isDeleting ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <button 
                        className="btn btn-danger" 
                        style={{ padding: "6px 12px", fontSize: "0.75rem" }}
                        onClick={() => handleDelete(file.id)}
                      >
                        Confirm
                      </button>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: "6px 12px", fontSize: "0.75rem" }}
                        onClick={() => setDeletingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button 
                        className="btn-icon-only" 
                        title="Chat with File AI"
                        onClick={() => onChatSelect(file.id, parsed.name)}
                        style={{ color: "var(--color-primary)" }}
                      >
                        <ChatIcon style={{ width: "16px", height: "16px" }} />
                      </button>
                      <button 
                        className="btn-icon-only" 
                        title="Download"
                        onClick={() => handleDownload(file.id, file.original_name || file.filename)}
                      >
                        <DownloadIcon style={{ width: "16px", height: "16px" }} />
                      </button>
                      <button 
                        className="btn-icon-only" 
                        title="Generate Share Link"
                        onClick={() => handleShare(file.id)}
                      >
                        <ShareIcon style={{ width: "16px", height: "16px" }} />
                      </button>
                      <button 
                        className="btn-icon-only" 
                        title="Delete"
                        onClick={() => setDeletingId(file.id)}
                        style={{ color: "var(--color-danger)" }}
                      >
                        <DeleteIcon style={{ width: "16px", height: "16px" }} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "24px", paddingTop: "16px", borderTop: "1px solid var(--border-subtle)" }}>
        <button 
          className="btn btn-secondary" 
          style={{ padding: "6px 14px", fontSize: "0.8rem" }}
          disabled={page === 1}
          onClick={() => setPage(prev => Math.max(1, prev - 1))}
        >
          Previous
        </button>
        <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: "600" }}>
          Page {page}
        </span>
        <button 
          className="btn btn-secondary" 
          style={{ padding: "6px 14px", fontSize: "0.8rem" }}
          disabled={!hasMore || loading}
          onClick={() => setPage(prev => prev + 1)}
        >
          Next
        </button>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="toast-container">
          <div className={`toast ${toastType === "success" ? "success" : "error"}`}>
            <span>{toastType === "success" ? "✅" : "❌"}</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default FileList;

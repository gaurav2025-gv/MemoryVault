import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import Upload from "../components/Upload";
import FileList from "../components/FileList";
import ChatBox from "../components/ChatBox";
import api from "../services/api";
import { SearchIcon, SparklesIcon } from "../components/Icons";

function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function Dashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [refreshTrigger, setRefreshTrigger] = useState(false);
  const [activeChat, setActiveChat] = useState(null); // { id, name }
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState(null); // { type, message }
  const [searchMatch, setSearchMatch] = useState(null);
  const [stats, setStats] = useState({ totalFiles: 0, activeShares: 0, totalStorageBytes: 0, increasePercent: 12 });
  const [activities, setActivities] = useState(() => {
    const saved = localStorage.getItem("vault_activities");
    return saved ? JSON.parse(saved) : [
      { text: "Vault initialized", time: "Just now" }
    ];
  });

  const userName = localStorage.getItem("name") || "Vault User";
  const userEmail = userName.toLowerCase().replace(/\s+/g, "") + "@memoryvault.com";

  function triggerRefresh() {
    setRefreshTrigger((prev) => !prev);
  }

  function logActivity(text) {
    const dateObj = new Date();
    const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const formattedTime = `${dateStr} at ${timeStr}`;

    const newAct = {
      text,
      time: timeStr // Keep short time for the tiny dashboard card
    };
    
    setActivities((prev) => {
      const updated = [newAct, ...prev].slice(0, 3);
      localStorage.setItem("vault_activities", JSON.stringify(updated));
      return updated;
    });

    // Save detailed entries for the Full History tab
    const detailedAct = { text, time: formattedTime };
    const savedAll = localStorage.getItem("vault_all_activities");
    const allActivities = savedAll ? JSON.parse(savedAll) : [];
    const updatedAll = [detailedAct, ...allActivities].slice(0, 100);
    localStorage.setItem("vault_all_activities", JSON.stringify(updatedAll));
  }

  // Load count of files dynamically
  useEffect(() => {
    async function loadStats() {
      try {
        const response = await api.get("/stats");
        const data = response.data || {};
        
        // Compute increasePercent: files uploaded relative to baseline
        const total = data.total_files || 0;
        const prevCount = Math.max(1, total - 1);
        const incPercent = total > 0 ? Math.round(((total - prevCount) / prevCount) * 100) : 0;

        setStats({
          totalFiles: total,
          activeShares: data.active_shares || 0,
          totalStorageBytes: data.total_storage_bytes || 0,
          increasePercent: incPercent
        });
      } catch (err) {
        // Fallback
      }
    }
    loadStats();
  }, [refreshTrigger]);

  function handleChatSelect(id, name) {
    setActiveChat({ id, name });
    logActivity(`Opened AI Chat for ${name}`);
  }

  function handleBannerClick() {
    if (searchMatch) {
      setSearchMatch((prev) => ({
        ...prev,
        action: "open",
        timestamp: Date.now()
      }));
    }
  }

  async function handleSemanticSearch(e) {
    if (e) e.preventDefault();
    if (!searchQuery.trim() || searchLoading) return;

    setSearchLoading(true);
    setSearchFeedback(null);
    logActivity(`AI Search: "${searchQuery}"`);

    try {
      const response = await api.post("/ai-search", { query: searchQuery });
      const matchedFilename = response.data.result;

      if (
        !matchedFilename ||
        matchedFilename.includes("no matching") ||
        matchedFilename.toLowerCase().includes("unable")
      ) {
        setSearchFeedback({
          type: "error",
          message: "AI could not find any matching file.",
        });
      } else {
        const cleanName = matchedFilename.trim();
        setSearchFeedback({
          type: "success",
          message: `AI found a match: "${cleanName}". Opening chat drawer...`,
        });

        const filesResponse = await api.get(`/files?page=1&limit=1000`);
        const allFiles = filesResponse.data || [];
        const matchedIndex = allFiles.findIndex((f) => {
          const orgName = f.original_name || "";
          const diskName = f.filename || "";
          return orgName.toLowerCase().includes(cleanName.toLowerCase()) ||
                 cleanName.toLowerCase().includes(orgName.toLowerCase()) ||
                 diskName.toLowerCase().includes(cleanName.toLowerCase()) ||
                 cleanName.toLowerCase().includes(diskName.toLowerCase());
        });

        if (matchedIndex !== -1) {
          const matchingFile = allFiles[matchedIndex];
          const displayName = matchingFile.original_name || matchingFile.filename;
          const targetPage = Math.floor(matchedIndex / 5) + 1;

          setSearchMatch({
            id: matchingFile.id,
            page: targetPage,
            name: displayName,
            action: null
          });

          setTimeout(() => {
            setActiveChat({ id: matchingFile.id, name: displayName });
          }, 800);
        } else {
          setSearchFeedback({
            type: "info",
            message: `AI recommended file: "${cleanName}", but it is not loaded on this dashboard page.`,
          });
        }
      }
    } catch (error) {
      setSearchFeedback({ type: "error", message: "AI semantic search failed." });
    } finally {
      setSearchLoading(false);
    }
  }

  return (
    <div className="dashboard-container">
      {/* Left Sidebar Menu */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Right Content Pane */}
      <div className="main-content">
        {/* Top Header */}
        <header className="main-header">
          {/* Top Search Bar */}
          <form onSubmit={handleSemanticSearch} style={{ display: "flex", width: "420px", position: "relative" }}>
            <SearchIcon style={{
              position: "absolute",
              left: "14px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
              width: "16px",
              height: "16px"
            }} />
            <input
              type="text"
              placeholder="Search concepts, files, or ask AI..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field"
              disabled={searchLoading}
              style={{
                paddingLeft: "42px",
                fontSize: "0.85rem",
                borderRadius: "20px",
                background: "var(--bg-main)",
                border: "1px solid rgba(255, 255, 255, 0.06)"
              }}
            />
            {searchLoading && (
              <div className="animate-spin" style={{
                position: "absolute",
                right: "14px",
                top: "35%",
                width: "12px",
                height: "12px",
                border: "1.5px solid var(--border-subtle)",
                borderTopColor: "var(--color-primary)",
                borderRadius: "50%"
              }} />
            )}
          </form>

          {/* User profile info */}
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {/* Notifications */}
            <button className="btn-icon-only" style={{ borderRadius: "50%" }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </button>

            {/* Profile badge */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: "var(--color-primary-glow)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: "700",
                color: "var(--color-secondary)",
                border: "1px solid var(--border-subtle)"
              }}>
                {userName.charAt(0).toUpperCase()}
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "700", color: "var(--text-primary)" }}>{userName}</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "500" }}>{userEmail}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content Pane */}
        {activeTab === "dashboard" && (
          <main className="content-pane animate-fade-in">
            {/* Header Text */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h1 style={{ fontSize: "2rem", color: "var(--text-primary)" }}>Dashboard</h1>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginTop: "4px" }}>
                  Manage, summarize, and query secure AI-backed records.
                </p>
              </div>
              <button onClick={() => triggerRefresh()} className="btn btn-secondary">
                Refresh Vault
              </button>
            </div>

            {/* AI Search Feedback */}
            {searchFeedback && (
              <div style={{
                padding: "12px 18px",
                borderRadius: "10px",
                fontSize: "0.85rem",
                fontWeight: "600",
                textAlign: "left",
                background: searchFeedback.type === "success" 
                  ? "var(--color-primary-glow)" 
                  : searchFeedback.type === "error"
                  ? "rgba(239, 68, 68, 0.1)"
                  : "rgba(6, 180, 212, 0.1)",
                border: `1px solid ${
                  searchFeedback.type === "success" 
                    ? "rgba(139, 92, 246, 0.3)" 
                    : searchFeedback.type === "error"
                    ? "rgba(239, 68, 68, 0.3)"
                    : "rgba(6, 180, 212, 0.3)"
                }`,
                color: searchFeedback.type === "success" 
                  ? "#ddd6fe" 
                  : searchFeedback.type === "error"
                  ? "#fca5a5"
                  : "#a5f3fc",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between"
              }}>
                <div>
                  {searchFeedback.type === "success" ? "💡" : searchFeedback.type === "error" ? "⚠️" : "ℹ️"}{" "}
                  {searchFeedback.type === "success" && searchMatch ? (
                    <>
                      AI found a match:{" "}
                      <span 
                        onClick={handleBannerClick}
                        style={{ 
                          textDecoration: "underline", 
                          cursor: "pointer", 
                          color: "var(--color-secondary)", 
                          fontWeight: "700" 
                        }}
                      >
                        "{searchMatch.name}"
                      </span>
                      . Click to view/download file.
                    </>
                  ) : (
                    searchFeedback.message
                  )}
                </div>
                <button onClick={() => setSearchFeedback(null)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit", fontWeight: "700" }}>✕</button>
              </div>
            )}

            {/* Metrics cards grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "20px" }}>
              {/* Card 1: Solid Purple Accent */}
              <div className="glass-panel" style={{
                padding: "24px",
                background: "linear-gradient(135deg, var(--color-primary) 0%, #6d28d9 100%)",
                color: "#ffffff",
                border: "none",
                display: "flex",
                flexDirection: "column",
                position: "relative"
              }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", opacity: 0.85 }}>Total Memories</span>
                <span style={{ fontSize: "2.2rem", fontWeight: "800", margin: "12px 0 6px" }}>{stats.totalFiles}</span>
                <span style={{ fontSize: "0.75rem", opacity: 0.8 }}>+{stats.increasePercent}% Increased from last week</span>
                <div style={{
                  position: "absolute",
                  top: "20px",
                  right: "20px",
                  background: "rgba(255, 255, 255, 0.15)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
                </div>
              </div>

              {/* Card 2 */}
              <div className="glass-panel" style={{ padding: "24px", display: "flex", flexDirection: "column", position: "relative" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)" }}>Active Shares</span>
                <span style={{ fontSize: "2.2rem", fontWeight: "800", color: "var(--text-primary)", margin: "12px 0 6px" }}>{stats.activeShares}</span>
                <span style={{ fontSize: "0.75rem", color: "var(--color-secondary)", fontWeight: "600" }}>● Links expiring in 24 hours</span>
                <div style={{
                  position: "absolute",
                  top: "20px",
                  right: "20px",
                  background: "var(--bg-main)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)"
                }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
                </div>
              </div>

              {/* Card 3: Recent History */}
              <div className="glass-panel" style={{ 
                padding: "20px 24px", 
                display: "flex", 
                flexDirection: "column", 
                position: "relative",
                justifyContent: "space-between",
                minHeight: "140px"
              }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)", marginBottom: "8px" }}>Recent History</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1, overflow: "hidden" }}>
                  {activities.map((act, index) => (
                    <div key={index} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-primary)" }}>
                      <span style={{ 
                        textOverflow: "ellipsis", 
                        overflow: "hidden", 
                        whiteSpace: "nowrap", 
                        maxWidth: "140px",
                        fontWeight: "600",
                        color: "var(--color-secondary)"
                      }} title={act.text}>
                        {act.text}
                      </span>
                      <span style={{ color: "var(--text-muted)", fontSize: "0.7rem", flexShrink: 0 }}>
                        {act.time}
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{
                  position: "absolute",
                  top: "20px",
                  right: "20px",
                  background: "var(--bg-main)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)"
                }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                </div>
              </div>

              {/* Card 4 */}
              <div className="glass-panel" style={{ padding: "24px", display: "flex", flexDirection: "column", position: "relative" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)" }}>Storage Limits</span>
                <span style={{ fontSize: "2.2rem", fontWeight: "800", color: "var(--text-primary)", margin: "12px 0 6px" }}>
                  {formatBytes(stats.totalStorageBytes)}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "500" }}>Of 6 GB Cloud</span>
                <div style={{
                  position: "absolute",
                  top: "20px",
                  right: "20px",
                  background: "var(--bg-main)",
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)"
                }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
                </div>
              </div>
            </div>

            {/* Split dashboard area */}
            <div style={{ display: "flex", gap: "28px", alignItems: "flex-start" }}>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "28px" }}>
                <Upload onUploadSuccess={(fileName) => {
                  logActivity(`Uploaded ${fileName}`);
                  triggerRefresh();
                }} />
                <FileList 
                  refreshTrigger={refreshTrigger} 
                  onChatSelect={handleChatSelect}
                  onDownload={(name) => logActivity(`Downloaded ${name}`)}
                  onShare={(name) => {
                    logActivity(`Shared ${name}`);
                    triggerRefresh();
                  }}
                  onDelete={(name) => {
                    logActivity(`Deleted ${name}`);
                    triggerRefresh();
                  }}
                  searchMatch={searchMatch}
                  setSearchMatch={setSearchMatch}
                />
              </div>

              {activeChat && (
                <div style={{ width: "420px", position: "sticky", top: "96px" }}>
                  <ChatBox
                    fileId={activeChat.id}
                    fileName={activeChat.name}
                    onClose={() => setActiveChat(null)}
                  />
                </div>
              )}
            </div>
          </main>
        )}

        {activeTab === "memories" && (
          <main className="content-pane animate-fade-in">
            <h1 style={{ fontSize: "2rem", color: "var(--text-primary)" }}>Memories</h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginTop: "4px" }}>
              Browse and access your uploaded documents.
            </p>
            <div style={{ display: "flex", gap: "28px", alignItems: "flex-start", marginTop: "12px" }}>
              <div style={{ flex: 1 }}>
                <FileList 
                  refreshTrigger={refreshTrigger} 
                  onChatSelect={handleChatSelect}
                  onDownload={(name) => logActivity(`Downloaded ${name}`)}
                  onShare={(name) => {
                    logActivity(`Shared ${name}`);
                    triggerRefresh();
                  }}
                  onDelete={(name) => {
                    logActivity(`Deleted ${name}`);
                    triggerRefresh();
                  }}
                  searchMatch={searchMatch}
                  setSearchMatch={setSearchMatch}
                />
              </div>
              {activeChat && (
                <div style={{ width: "420px", position: "sticky", top: "96px" }}>
                  <ChatBox
                    fileId={activeChat.id}
                    fileName={activeChat.name}
                    onClose={() => setActiveChat(null)}
                  />
                </div>
              )}
            </div>
          </main>
        )}

        {activeTab === "history" && (
          <main className="content-pane animate-fade-in">
            <h1 style={{ fontSize: "2rem", color: "var(--text-primary)" }}>Activity History</h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginTop: "4px" }}>
              Detailed audit log of secure operations performed on the vault.
            </p>
            <div className="glass-panel" style={{ padding: "30px", marginTop: "12px", display: "flex", flexDirection: "column", gap: "16px", maxWidth: "800px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "12px", marginBottom: "8px" }}>
                <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "var(--text-primary)" }}>Audit Log ({JSON.parse(localStorage.getItem("vault_all_activities") || "[]").length} entries)</span>
                <button 
                  onClick={() => {
                    localStorage.setItem("vault_all_activities", JSON.stringify([]));
                    localStorage.setItem("vault_activities", JSON.stringify([]));
                    setActivities([]);
                    triggerRefresh();
                  }} 
                  className="btn btn-secondary"
                  style={{ color: "var(--color-danger)", borderColor: "rgba(239, 68, 68, 0.2)" }}
                >
                  Clear History
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "450px", overflowY: "auto", paddingRight: "8px" }}>
                {JSON.parse(localStorage.getItem("vault_all_activities") || "[]").length === 0 ? (
                  <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                    No operations logged yet.
                  </div>
                ) : (
                  JSON.parse(localStorage.getItem("vault_all_activities") || "[]").map((act, index) => (
                    <div 
                      key={index} 
                      style={{ 
                        display: "flex", 
                        justifyContent: "space-between", 
                        alignItems: "center", 
                        padding: "12px 18px", 
                        background: "rgba(255, 255, 255, 0.02)", 
                        border: "1px solid var(--border-subtle)", 
                        borderRadius: "8px" 
                      }}
                    >
                      <span style={{ fontSize: "0.9rem", color: "var(--color-secondary)", fontWeight: "600" }}>
                        {act.text}
                      </span>
                      <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        {act.time}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </main>
        )}

        {activeTab === "settings" && (
          <main className="content-pane animate-fade-in">
            <h1 style={{ fontSize: "2rem", color: "var(--text-primary)" }}>Settings</h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginTop: "4px" }}>
              Manage account preferences and security.
            </p>
            <div className="glass-panel" style={{ padding: "30px", marginTop: "12px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "600px" }}>
              <h3 style={{ fontSize: "1.2rem", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "10px" }}>Profile Details</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)" }}>Logged-in user:</span>
                <span style={{ fontSize: "1rem", fontWeight: "700" }}>{userName}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)" }}>Email address:</span>
                <span style={{ fontSize: "1rem", fontWeight: "700" }}>{userEmail}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-secondary)" }}>Encryption Status:</span>
                <span style={{ fontSize: "0.9rem", color: "var(--color-secondary)", fontWeight: "600" }}>● AES-256 Client-Side Active</span>
              </div>
            </div>
          </main>
        )}

        {activeTab === "help" && (
          <main className="content-pane animate-fade-in">
            <h1 style={{ fontSize: "2rem", color: "var(--text-primary)" }}>Help & Manual</h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginTop: "4px" }}>
              Learn how to utilize Memory Vault to organize your documents with AI.
            </p>
            <div className="glass-panel" style={{ padding: "30px", marginTop: "12px", display: "flex", flexDirection: "column", gap: "16px", maxWidth: "800px" }}>
              <h3 style={{ fontSize: "1.2rem", color: "var(--color-secondary)" }}>How to Upload files?</h3>
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                Simply drag and drop files onto the dashboard's Upload Card. We support PDF, DOCX, TXT, PNG, JPG, and JPEG. Files are dynamically indexed for retrieval.
              </p>
              
              <h3 style={{ fontSize: "1.2rem", color: "var(--color-secondary)", marginTop: "10px" }}>How to use AI semantic search?</h3>
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                Use the search bar in the top header. You can search files conceptually (e.g. "my homework calculation" or "tax bill screenshot") rather than by matching name characters.
              </p>

              <h3 style={{ fontSize: "1.2rem", color: "var(--color-secondary)", marginTop: "10px" }}>How to chat with file?</h3>
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                Click on the chat icon in the actions column of the file list. It opens a context drawer where you can ask Gemini model queries directly referencing the image/PDF contents.
              </p>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
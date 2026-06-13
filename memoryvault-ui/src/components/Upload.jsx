import React, { useState, useRef } from "react";
import api from "../services/api";
import { UploadIcon } from "./Icons";

function Upload({ onUploadSuccess }) {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef(null);

  const allowedTypes = [".pdf", ".png", ".jpg", ".jpeg", ".txt", ".docx"];
  const maxSizeBytes = 10 * 1024 * 1024; // 10 MB

  function validateFile(file) {
    if (!file) return false;
    
    // Check file size
    if (file.size > maxSizeBytes) {
      setErrorMessage("File too large. Max size is 10 MB.");
      return false;
    }

    // Check extension
    const extension = "." + file.name.split(".").pop().toLowerCase();
    const isAllowed = allowedTypes.some(type => {
      if (type === ".jpg" || type === ".jpeg") {
        return extension === ".jpg" || extension === ".jpeg";
      }
      return type === extension;
    });

    if (!isAllowed) {
      setErrorMessage(`Invalid file type. Allowed: ${allowedTypes.join(", ")}`);
      return false;
    }

    setErrorMessage("");
    return true;
  }

  function handleDrag(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  }

  function handleChange(e) {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
      }
    }
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setUploading(true);
    setProgress(15);
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const timer = setInterval(() => {
        setProgress(prev => (prev >= 90 ? 90 : prev + 10));
      }, 150);

      await api.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      clearInterval(timer);
      setProgress(100);
      
      setTimeout(() => {
        setUploading(false);
        setSelectedFile(null);
        setProgress(0);
        if (onUploadSuccess) onUploadSuccess(selectedFile.name);
      }, 400);

    } catch (error) {
      setUploading(false);
      setProgress(0);
      const errMsg = error.response?.data?.error || "Upload failed. Try again.";
      setErrorMessage(errMsg);
    }
  }

  return (
    <div className="glass-panel" style={{ padding: "24px" }}>
      <h3 style={{ fontSize: "1.1rem", marginBottom: "16px", color: "var(--text-primary)" }}>
        Upload New Memory
      </h3>

      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
        style={{
          border: dragActive ? "2px dashed var(--color-primary)" : "2px dashed var(--border-subtle)",
          background: dragActive ? "var(--color-primary-glow)" : "var(--bg-main)",
          borderRadius: "12px",
          padding: "32px 20px",
          textAlign: "center",
          cursor: "pointer",
          transition: "all 0.2s ease"
        }}
        onMouseEnter={(e) => {
          if (!dragActive) {
            e.currentTarget.style.borderColor = "var(--border-accent)";
            e.currentTarget.style.background = "var(--bg-card-hover)";
          }
        }}
        onMouseLeave={(e) => {
          if (!dragActive) {
            e.currentTarget.style.borderColor = "var(--border-subtle)";
            e.currentTarget.style.background = "var(--bg-main)";
          }
        }}
      >
        <input 
          ref={fileInputRef}
          type="file"
          style={{ display: "none" }}
          onChange={handleChange}
          accept={allowedTypes.join(",")}
        />

        <div style={{
          display: "inline-flex",
          width: "48px",
          height: "48px",
          borderRadius: "50%",
          background: dragActive ? "var(--color-primary-glow)" : "rgba(255, 255, 255, 0.04)",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--color-primary)",
          marginBottom: "12px",
          border: "1px solid var(--border-subtle)"
        }}>
          <UploadIcon style={{ width: "22px", height: "22px" }} />
        </div>

        <p style={{ fontSize: "0.95rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "4px" }}>
          {selectedFile ? selectedFile.name : "Drag & drop your file here"}
        </p>
        <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
          {selectedFile 
            ? `Size: ${(selectedFile.size / 1024 / 1024).toFixed(2)} MB - Click to change`
            : `Support PDF, PNG, JPG, TXT, DOCX up to 10MB`
          }
        </p>
      </div>

      {errorMessage && (
        <div style={{
          marginTop: "12px",
          padding: "10px 14px",
          background: "rgba(239, 68, 68, 0.1)",
          border: "1px solid rgba(239, 68, 68, 0.25)",
          color: "#fca5a5",
          borderRadius: "8px",
          fontSize: "0.85rem",
          fontWeight: "600",
          textAlign: "left"
        }}>
          {errorMessage}
        </div>
      )}

      {selectedFile && !uploading && (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
          <button 
            className="btn btn-secondary" 
            style={{ padding: "8px 16px", fontSize: "0.85rem" }}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedFile(null);
              setErrorMessage("");
            }}
          >
            Clear
          </button>
          <button 
            className="btn btn-primary"
            style={{ padding: "8px 20px", fontSize: "0.85rem" }}
            onClick={(e) => {
              e.stopPropagation();
              handleUpload();
            }}
          >
            Upload File
          </button>
        </div>
      )}

      {uploading && (
        <div style={{ marginTop: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: "6px" }}>
            <span>Uploading...</span>
            <span>{progress}%</span>
          </div>
          <div style={{
            height: "6px",
            background: "rgba(255, 255, 255, 0.06)",
            borderRadius: "9999px",
            overflow: "hidden"
          }}>
            <div style={{
              width: `${progress}%`,
              height: "100%",
              background: "var(--color-primary)",
              transition: "width 0.15s ease-out",
              borderRadius: "9999px"
            }} />
          </div>
        </div>
      )}
    </div>
  );
}

export default Upload;

import React from "react";
import { useNavigate } from "react-router-dom";
import { UserIcon, LogoutIcon } from "./Icons";

function Navbar() {
  const navigate = useNavigate();
  const userName = localStorage.getItem("name") || "Vault User";

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("name");
    navigate("/");
  }

  return (
    <nav className="glass-panel" style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "16px 28px",
      borderRadius: "0 0 16px 16px",
      borderTop: "none",
      marginBottom: "24px"
    }}>
      {/* Brand Logo & Name */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <div style={{
          width: "36px",
          height: "36px",
          borderRadius: "8px",
          background: "linear-gradient(135deg, var(--color-primary), var(--color-secondary))",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 15px var(--color-primary-glow)"
        }}>
          <span style={{ fontSize: "1.2rem", fontWeight: "800", color: "#fff" }}>M</span>
        </div>
        <span style={{
          fontSize: "1.3rem",
          fontWeight: "800",
          letterSpacing: "-0.03em",
          background: "linear-gradient(135deg, #fff 40%, var(--text-secondary) 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent"
        }}>
          MemoryVault
        </span>
      </div>

      {/* User Actions */}
      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 14px",
          background: "rgba(255,255,255,0.03)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "9999px"
        }}>
          <UserIcon style={{ color: "var(--color-primary)", width: "16px", height: "16px" }} />
          <span style={{ fontSize: "0.85rem", fontWeight: "600", color: "var(--text-primary)" }}>
            {userName}
          </span>
        </div>

        <button 
          onClick={handleLogout}
          className="btn btn-secondary"
          style={{
            padding: "8px 16px",
            fontSize: "0.85rem",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            borderColor: "rgba(239, 68, 68, 0.2)",
            background: "rgba(239, 68, 68, 0.05)",
            color: "#fca5a5"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)";
            e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.4)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(239, 68, 68, 0.05)";
            e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.2)";
          }}
        >
          <LogoutIcon style={{ width: "14px", height: "14px" }} />
          Logout
        </button>
      </div>
    </nav>
  );
}

export default Navbar;

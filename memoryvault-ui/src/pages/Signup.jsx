import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";

function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const navigate = useNavigate();

  async function handleSignup(e) {
    if (e) e.preventDefault();
    if (!name || !email || !password || loading) return;

    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      await api.post("/signup", { name, email, password });
      
      setSuccessMsg("Account registered successfully! Redirecting to login...");
      
      setTimeout(() => {
        navigate("/");
      }, 2000);

    } catch (error) {
      setErrorMsg(error.response?.data?.error || "Registration failed. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="split-container">
      {/* Left side: Looping motion video */}
      <div className="split-left">
        <video 
          src="/bg-video.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            zIndex: 0
          }}
        />
        {/* Semi-transparent deep purple-to-black gradient overlay */}
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "linear-gradient(135deg, rgba(139, 92, 246, 0.75) 0%, rgba(8, 8, 10, 0.95) 100%)",
          zIndex: 1
        }} />

        {/* Branding header overlay */}
        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 10px rgba(0, 0, 0, 0.1)"
          }}>
            <span style={{ fontSize: "1.2rem", fontWeight: "800", color: "var(--color-primary)", fontFamily: "var(--font-display)", textTransform: "uppercase" }}>M</span>
          </div>
          <span style={{
            fontSize: "1.5rem",
            fontWeight: "400",
            letterSpacing: "0.06em",
            color: "#ffffff",
            fontFamily: "var(--font-display)",
            textTransform: "uppercase"
          }}>
            MemoryVault
          </span>
        </div>

        {/* Dynamic hero texts overlay */}
        <div style={{ position: "relative", zIndex: 2, textAlign: "left", marginBottom: "40px" }}>
          <h2 style={{
            color: "#ffffff",
            fontSize: "3.6rem",
            fontWeight: "400",
            lineHeight: "1.1",
            maxWidth: "520px",
            fontFamily: "var(--font-display)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            textShadow: "0 2px 10px rgba(0,0,0,0.15)"
          }}>
            Create a secure vault account in seconds.
          </h2>
          <p style={{
            color: "rgba(255, 255, 255, 0.85)",
            fontSize: "0.95rem",
            marginTop: "20px",
            maxWidth: "480px",
            lineHeight: "1.6",
            fontFamily: "var(--font-sans)"
          }}>
            Join thousands of developers safeguarding sensitive code extracts, screenshots, layouts, and system documentation.
          </p>
        </div>

        {/* Bottom indicator static */}
        <div style={{ position: "relative", zIndex: 2, display: "flex", gap: "24px", fontFamily: "var(--font-sans)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "600", textTransform: "uppercase" }}>Encryption</span>
            <span style={{ fontSize: "0.85rem", color: "#ffffff", fontWeight: "700" }}>AES-256 GCM</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.6)", fontWeight: "600", textTransform: "uppercase" }}>AI Engine</span>
            <span style={{ fontSize: "0.85rem", color: "#ffffff", fontWeight: "700" }}>Gemini Multi-Modal</span>
          </div>
        </div>
      </div>

      {/* Right side: Registration form */}
      <div className="split-right">
        <form 
          onSubmit={handleSignup}
          className="glass-panel animate-fade-in" 
          style={{
            width: "100%",
            maxWidth: "400px",
            padding: "40px",
            textAlign: "center",
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.4)"
          }}
        >
          {/* Logo */}
          <div style={{
            width: "48px",
            height: "48px",
            borderRadius: "12px",
            background: "linear-gradient(135deg, var(--color-primary), var(--color-secondary))",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
            boxShadow: "0 4px 10px rgba(139, 92, 246, 0.2)"
          }}>
            <span style={{ fontSize: "1.5rem", fontWeight: "400", color: "#fff", fontFamily: "var(--font-display)" }}>M</span>
          </div>

          <h1 style={{ fontSize: "2.4rem", marginBottom: "8px", fontWeight: "400", color: "var(--text-primary)", letterSpacing: "0.04em" }}>Get Started</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "28px" }}>
            Secure backup & AI indexing under one vault
          </p>

          {errorMsg && (
            <div style={{
              padding: "10px 14px",
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid rgba(239, 68, 68, 0.25)",
              color: "#fca5a5",
              borderRadius: "8px",
              fontSize: "0.8rem",
              fontWeight: "600",
              marginBottom: "20px",
              textAlign: "left"
            }}>
              ❌ {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{
              padding: "10px 14px",
              background: "rgba(16, 185, 129, 0.1)",
              border: "1px solid rgba(16, 185, 129, 0.25)",
              color: "#a7f3d0",
              borderRadius: "8px",
              fontSize: "0.8rem",
              fontWeight: "600",
              marginBottom: "20px",
              textAlign: "left"
            }}>
              ✅ {successMsg}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">FULL NAME</label>
            <input
              type="text"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label className="form-label">EMAIL ADDRESS</label>
            <input
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              required
              disabled={loading}
            />
          </div>

          <div className="form-group" style={{ marginBottom: "28px" }}>
            <label className="form-label">PASSWORD</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              required
              disabled={loading}
              minLength={6}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ width: "100%", padding: "14px", marginBottom: "20px" }}
            disabled={loading}
          >
            {loading ? (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "center" }}>
                <div className="animate-spin" style={{
                  width: "16px",
                  height: "16px",
                  border: "2px solid rgba(255,255,255,0.2)",
                  borderTopColor: "#fff",
                  borderRadius: "50%"
                }} />
                Creating account...
              </div>
            ) : "Register Account"}
          </button>

          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
            Already have an account?{" "}
            <Link to="/" style={{ fontWeight: "600", color: "var(--color-secondary)" }}>
              Login
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default Signup;
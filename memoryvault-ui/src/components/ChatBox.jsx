import React, { useState, useEffect, useRef } from "react";
import api from "../services/api";
import { SendIcon, CloseIcon, SparklesIcon } from "./Icons";

function ChatBox({ fileId, fileName, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (fileId) {
      fetchChatHistory();
    }
  }, [fileId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  function scrollToBottom() {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function fetchChatHistory() {
    setHistoryLoading(true);
    setMessages([]);
    try {
      const response = await api.get(`/chat-history/${fileId}`);
      const history = response.data || [];
      
      const flatMessages = [];
      history.forEach((chat) => {
        flatMessages.push({ sender: "user", text: chat.message });
        flatMessages.push({ sender: "ai", text: chat.response });
      });

      setMessages(flatMessages);
    } catch (error) {
      console.error("Failed to load chat history:", error);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleSend(e) {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { sender: "user", text: userMessage }]);
    setLoading(true);

    try {
      const response = await api.post(`/chat/${fileId}`, { message: userMessage });
      const aiReply = response.data.answer;
      setMessages(prev => [...prev, { sender: "ai", text: aiReply }]);
    } catch (error) {
      setMessages(prev => [...prev, { 
        sender: "ai", 
        text: "Error: AI failed to process this query. Please check your credentials." 
      }]);
    } finally {
      setLoading(false);
    }
  }

  async function handleSummarize() {
    if (summaryLoading) return;
    setSummaryLoading(true);
    setMessages(prev => [...prev, { sender: "user", text: "Please summarize this document." }]);
    setLoading(true);

    try {
      const response = await api.get(`/summary/${fileId}`);
      const summaryText = response.data.summary;
      setMessages(prev => [...prev, { sender: "ai", text: summaryText }]);
    } catch (error) {
      setMessages(prev => [...prev, { 
        sender: "ai", 
        text: "Summary extraction failed. Ensure your file has readable text." 
      }]);
    } finally {
      setLoading(false);
      setSummaryLoading(false);
    }
  }

  return (
    <div className="glass-panel animate-slide-in" style={{
      display: "flex",
      flexDirection: "column",
      height: "calc(100vh - 120px)",
      maxHeight: "100%",
      background: "var(--bg-card)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "14px",
      zIndex: 10
    }}>
      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "16px 20px",
        borderBottom: "1px solid var(--border-subtle)"
      }}>
        <div style={{ overflow: "hidden", textAlign: "left" }}>
          <h4 style={{ fontSize: "1.1rem", color: "var(--text-primary)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
            Chat: {fileName}
          </h4>
          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Powered by Gemini Flash</span>
        </div>
        <button 
          onClick={onClose}
          className="btn-icon-only" 
          style={{ padding: "6px", borderRadius: "50%" }}
        >
          <CloseIcon style={{ width: "16px", height: "16px" }} />
        </button>
      </div>

      {/* Action panel */}
      <div style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-subtle)", display: "flex", gap: "8px" }}>
        <button
          className="btn"
          onClick={handleSummarize}
          disabled={summaryLoading || loading || historyLoading}
          style={{
            padding: "8px 14px",
            fontSize: "0.8rem",
            flex: 1,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            background: "var(--color-primary-glow)",
            border: "1px solid rgba(139, 92, 246, 0.2)",
            color: "var(--color-secondary)",
            fontFamily: "var(--font-sans)"
          }}
          onMouseEnter={(e) => {
            if (!summaryLoading && !loading && !historyLoading) {
              e.currentTarget.style.background = "rgba(139, 92, 246, 0.18)";
            }
          }}
          onMouseLeave={(e) => {
            if (!summaryLoading && !loading && !historyLoading) {
              e.currentTarget.style.background = "var(--color-primary-glow)";
            }
          }}
        >
          <SparklesIcon style={{ width: "14px", height: "14px" }} />
          {summaryLoading ? "Summarizing..." : "Summarize Vault File"}
        </button>
      </div>

      {/* Chat Messages Panel */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px"
      }}>
        {historyLoading ? (
          <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "10px" }}>
            <div className="animate-spin" style={{
              width: "24px",
              height: "24px",
              border: "2.5px solid #2d2d39",
              borderTopColor: "var(--color-primary)",
              borderRadius: "50%"
            }} />
            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>Loading history...</span>
          </div>
        ) : messages.length === 0 ? (
          <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "8px", color: "var(--text-secondary)", padding: "40px 0", textAlign: "center" }}>
            <span style={{ fontSize: "2rem" }}>🤖</span>
            <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>AI conversation ready</span>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Ask questions or request a summary about this file's context.</span>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isUser = msg.sender === "user";
            return (
              <div 
                key={index}
                style={{
                  display: "flex",
                  justifyContent: isUser ? "flex-end" : "flex-start",
                  width: "100%",
                  animation: "fadeIn 0.2s ease"
                }}
              >
                <div style={{
                  maxWidth: "85%",
                  padding: "10px 14px",
                  borderRadius: isUser ? "14px 14px 2px 14px" : "14px 14px 14px 2px",
                  background: isUser 
                    ? "var(--color-primary)" 
                    : "#1e1e24",
                  border: isUser ? "none" : "1px solid var(--border-subtle)",
                  color: "#ffffff",
                  fontSize: "0.88rem",
                  lineHeight: "1.4",
                  textAlign: "left",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  boxShadow: isUser ? "0 2px 6px rgba(139, 92, 246, 0.15)" : "none"
                }}>
                  {msg.text}
                </div>
              </div>
            );
          })
        )}

        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start", width: "100%" }}>
            <div style={{
              padding: "10px 14px",
              borderRadius: "14px 14px 14px 2px",
              background: "#1e1e24",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              gap: "6px",
              alignItems: "center"
            }}>
              <div className="animate-spin" style={{
                width: "10px",
                height: "10px",
                border: "1.5px solid #4b5563",
                borderTopColor: "var(--color-primary)",
                borderRadius: "50%"
              }} />
              <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>AI is searching vault...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <form 
        onSubmit={handleSend}
        style={{
          padding: "16px 20px",
          borderTop: "1px solid var(--border-subtle)",
          display: "flex",
          gap: "8px"
        }}
      >
        <input 
          type="text"
          placeholder="Ask AI anything..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || historyLoading}
          className="input-field"
          style={{
            padding: "10px 14px",
            fontSize: "0.85rem",
            background: "#141419"
          }}
        />
        <button 
          type="submit"
          disabled={!input.trim() || loading || historyLoading}
          className="btn btn-primary"
          style={{
            padding: "10px",
            width: "38px",
            height: "38px",
            borderRadius: "8px"
          }}
        >
          <SendIcon style={{ width: "16px", height: "16px" }} />
        </button>
      </form>
    </div>
  );
}

export default ChatBox;

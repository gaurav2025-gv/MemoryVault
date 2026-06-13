# MemoryVault 🔒🧠

MemoryVault is a secure, intelligent, and highly optimized personal record ledger and backup system. It leverages a modern Go backend and a glassmorphic React (Vite) frontend, integrated with Google's Gemini Multimodal AI for context-aware queries, summaries, and semantic file search.

Designed with data integrity, storage efficiency, and top-tier user experience in mind, MemoryVault implements deduplication, immutable WORM locking, and secure ephemeral sharing.

---

## 🌟 Key Features

*   **Intelligent Semantic Search:** Look up files conceptually (e.g., searching "dog" will locate `download.jpg` representing a dog image) using Gemini Multimodal AI rather than exact filename matching.
*   **Auto-Navigation & Highlights:** AI search match results automatically update the pagination, scroll the target file row directly into view, highlight it with a premium purple pulse glow, and offer instant open/download access.
*   **AES-256 Encryption-at-Rest:** All uploads are automatically encrypted at the server layer using AES-256 GCM before writing to storage.
*   **Global Deduplication:** Secure SHA-256 hash checks prevent duplicate files from consuming storage. Reuses physical disk references globally while preserving unique file records per user.
*   **Immutable WORM Lock (Rubrik Paradigm):** Files are protected by a 24-hour write-once-read-many (WORM) security block, preventing accidental or malicious deletion within 24 hours of upload.
*   **Secure Ephemeral Sharing:** Generate direct, sharing links with an integrated 24-hour expiration token.
*   **Interactive AI Chats:** Open a context-aware chat drawer on any document (PDF, PNG, JPG, DOCX, TXT) to converse with the Gemini model regarding its exact content.
*   **Comprehensive Audit History:** A dedicated "Activity History" log tracks every action, download, share, upload, and deletion.
*   **Sub-Second Asset Loading:** Authenticating pages feature highly optimized background videos served locally with preloading headers for instant visual rendering.

---

## 🛠️ Tech Stack

### Backend
*   **Language:** Go (Golang)
*   **Web Framework:** Gin Gonic
*   **Database:** SQLite / PostgreSQL compatible SQL query interface
*   **AI Engine:** Google Gemini SDK (Multimodal Context)

### Frontend
*   **Library:** React 19 + Vite
*   **Styling:** Vanilla CSS (curated HSL palettes, glassmorphism, responsive grid)
*   **Routing:** React Router v7
*   **HTTP Client:** Axios

---

## 🚀 Getting Started

### Prerequisites
*   Go (v1.20+)
*   Node.js (v18+)
*   Gemini API Key (Get one from [Google AI Studio](https://aistudio.google.com/))

### 1. Setup Backend
1. Clone the repository and navigate to the project root.
2. Create a `.env` file in the root directory:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. Run the backend server:
   ```bash
   go run .
   ```
   The backend will start on `http://localhost:8080`.

### 2. Setup Frontend
1. Navigate to the frontend directory:
   ```bash
   cd memoryvault-ui
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 🔒 Security & Optimization Protocols

### WORM (Write Once Read Many) Implementation
In `file_routes.go`, deletes are guarded by:
```go
if time.Since(createdAt) < 24*time.Hour {
    c.JSON(http.StatusForbidden, gin.H{
        "error": "WORM Lock Active: This backup is immutable and cannot be deleted within 24 hours of upload.",
    })
    return
}
```

### Media Preloading Optimization
Vite parses high-priority asset preloading instantly from `index.html`:
```html
<link rel="preload" as="video" href="/bg-video.mp4" type="video/mp4" />
```
Combined with component-level `<video preload="auto" ... />` configuration to guarantee rendering in < 1 second.

package main

import (
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func RegisterFileRoutes(
	r *gin.Engine,
	db *sql.DB,
) {
r.POST("/upload", AuthMiddleware(), func(c *gin.Context) {

	file, err := c.FormFile("file")

	if err != nil {

		c.JSON(
			http.StatusBadRequest,
			gin.H{
				"error":"No file uploaded",
			},
		)

		return
	}

	// File size validation (10 MB)

	if file.Size > 10*1024*1024 {

		c.JSON(
			http.StatusBadRequest,
			gin.H{
				"error":"File too large",
			},
		)

		return
	}

	// Extension validation

	allowedTypes := map[string]bool{
		".pdf":true,
		".png":true,
		".jpg":true,
		".txt":true,
		".docx":true,
	}

	ext := filepath.Ext(
		file.Filename,
	)

	if !allowedTypes[ext] {

		c.JSON(
			http.StatusBadRequest,
			gin.H{
				"error":"Invalid file type",
			},
		)

		return
	}

	// Read file bytes to calculate hash and encrypt
	openedFile, err := file.Open()
	if err != nil {
		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Failed to open upload stream",
			},
		)
		return
	}
	defer openedFile.Close()

	fileBytes, err := io.ReadAll(openedFile)
	if err != nil {
		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Failed to read upload data",
			},
		)
		return
	}

	// SHA-256 Content Hash calculation for deduplication
	hasher := sha256.New()
	hasher.Write(fileBytes)
	hashString := hex.EncodeToString(hasher.Sum(nil))

	var version int

	query := `
	SELECT COALESCE(MAX(version),0)
	FROM files
	WHERE original_name=$1
	`

	err = db.QueryRow(
		query,
		file.Filename,
	).Scan(&version)

	if err != nil {

		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Version check failed",
			},
		)

		return
	}

	version++

	newFilename := file.Filename +
		"_v" +
		strconv.Itoa(version)

	// Check if another record exists with the exact same content hash (Global Deduplication)
	var existingFilename string
	err = db.QueryRow(
		"SELECT filename FROM files WHERE hash=$1 LIMIT 1",
		hashString,
	).Scan(&existingFilename)

	deduplicated := false
	if err == nil && existingFilename != "" {
		// Content hash match! Deduplicate by reusing physical filename on disk.
		newFilename = existingFilename
		deduplicated = true
		log.Printf("Deduplication matched: Reusing file reference %s for hash %s", existingFilename, hashString)
	} else {
		// Unique content! Encrypt data before saving to disk (AES-256 GCM Encryption-at-Rest)
		encryptedBytes, err := encryptAES(fileBytes)
		if err != nil {
			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Encryption failed",
				},
			)
			return
		}

		err = os.WriteFile("./uploads/"+newFilename, encryptedBytes, 0644)
		if err != nil {
			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Failed to write encrypted file to disk",
				},
			)
			return
		}
	}

	userID := c.MustGet(
		"userID",
	).(int)

	query = `
	INSERT INTO files(
	original_name,
	filename,
	size,
	version,
	user_id,
	hash
	)
	VALUES($1,$2,$3,$4,$5,$6)
	`

	_, err = db.Exec(
		query,
		file.Filename,
		newFilename,
		file.Size,
		version,
		userID,
		hashString,
	)

	if err != nil {

		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Database save failed",
			},
		)

		return
	}

	// Trigger background AI description generation
	go func(filePath string, originalName string, v int) {
		// Wait a bit to ensure file is written completely to disk
		time.Sleep(500 * time.Millisecond)
		prompt := "Summarize this file in 1 short sentence (max 15 words) describing its type and core content for search matching. Do not include formatting or markdown."
		desc, err := askGeminiMultimodal(filePath, prompt)
		if err == nil && desc != "" {
			cleanDesc := strings.TrimSpace(desc)
			_, _ = db.Exec(
				"UPDATE files SET description=$1 WHERE original_name=$2 AND version=$3",
				cleanDesc,
				originalName,
				v,
			)
			log.Printf("Background AI description generated for %s: %s", originalName, cleanDesc)
		} else {
			log.Printf("Failed to generate background AI description for %s: %v", originalName, err)
		}
	}("./uploads/"+newFilename, file.Filename, version)

	log.Printf(
		"User %d uploaded %s (deduplicated: %v, hash: %s)",
		userID,
		newFilename,
		deduplicated,
		hashString,
	)

	c.JSON(
		http.StatusOK,
		gin.H{
			"message":"File received",
			"filename":newFilename,
			"version":version,
			"deduplicated":deduplicated,
		},
	)

})


// ---------------- FILES ----------------

r.GET("/files", AuthMiddleware(), func(c *gin.Context) {

	userID := c.MustGet(
		"userID",
	).(int)

	page := c.Query("page")
	limit := c.Query("limit")

	pageInt, err := strconv.Atoi(
		page,
	)

	if err != nil {
		pageInt = 1
	}

	limitInt, err := strconv.Atoi(
		limit,
	)

	if err != nil {
		limitInt = 5
	}
offset := (pageInt - 1) * limitInt

	query := `
	SELECT id,original_name,filename,size,version
	FROM files
	WHERE user_id=$1
	LIMIT $2
	OFFSET $3
	`

	rows, err := db.Query(
		query,
		userID,
		limitInt,
		offset,
	)

	if err != nil {

		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Database error",
			},
		)

		return
	}

	defer rows.Close()

	var files []File

	for rows.Next() {

		var file File

		rows.Scan(
			&file.ID,
			&file.OriginalName,
			&file.Filename,
			&file.Size,
			&file.Version,
		)

		files = append(
			files,
			file,
		)
	}

	c.JSON(
		http.StatusOK,
		files,
	)

})

r.GET("/stats", AuthMiddleware(), func(c *gin.Context) {
	userID := c.MustGet("userID").(int)

	var totalFiles int
	_ = db.QueryRow("SELECT COUNT(*) FROM files WHERE user_id=$1", userID).Scan(&totalFiles)

	var activeShares int
	query := `
		SELECT COUNT(DISTINCT s.id)
		FROM shares s
		JOIN files f ON s.file_id = f.id
		WHERE f.user_id = $1 AND s.expiry_time > NOW()
	`
	_ = db.QueryRow(query, userID).Scan(&activeShares)

	var totalStorageBytes int64
	_ = db.QueryRow("SELECT COALESCE(SUM(size), 0) FROM files WHERE user_id=$1", userID).Scan(&totalStorageBytes)

	c.JSON(http.StatusOK, gin.H{
		"total_files":         totalFiles,
		"active_shares":       activeShares,
		"total_storage_bytes": totalStorageBytes,
	})
})
// ---------------- DELETE ----------------

r.DELETE("/file/:id", AuthMiddleware(), func(c *gin.Context) {

	id := c.Param("id")

	fileID, err := strconv.Atoi(id)

	if err != nil {

		c.JSON(
			http.StatusBadRequest,
			gin.H{
				"error":"Invalid ID",
			},
		)

		return
	}

	userID := c.MustGet(
		"userID",
	).(int)

	var filename string
	var createdAt time.Time

	query := `
	SELECT filename, created_at
	FROM files
	WHERE id=$1
	AND user_id=$2
	`

	err = db.QueryRow(
		query,
		fileID,
		userID,
	).Scan(&filename, &createdAt)

	if err != nil {

		c.JSON(
			http.StatusForbidden,
			gin.H{
				"error":"Not your file",
			},
		)

		return
	}

	// Enforce 24-hour Immutable WORM lock (Rubrik paradigm)
	if time.Since(createdAt) < 24*time.Hour {
		c.JSON(
			http.StatusForbidden,
			gin.H{
				"error":"WORM Lock Active: This backup is immutable and cannot be deleted within 24 hours of upload (Rubrik Secure Protocol).",
			},
		)
		return
	}

	// Check if other records reference this same filename (Reference Count safety for Deduplication)
	var count int
	_ = db.QueryRow("SELECT COUNT(*) FROM files WHERE filename=$1", filename).Scan(&count)

	if count <= 1 {
		// Safe to delete from disk as this is the only reference
		_ = os.Remove("./uploads/" + filename)
		log.Printf("File deleted from disk: %s", filename)
	} else {
		log.Printf("Bypassing disk deletion for deduplicated file %s (%d references remaining)", filename, count-1)
	}

	query = `
	DELETE FROM files
	WHERE id=$1
	AND user_id=$2
	`

	result, err := db.Exec(
		query,
		fileID,
		userID,
	)

	if err != nil {

		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Delete failed",
			},
		)

		return
	}

	rowsAffected, _ := result.RowsAffected()

	if rowsAffected == 0 {

		c.JSON(
			http.StatusForbidden,
			gin.H{
				"error":"Not your file",
			},
		)

		return
	}

	log.Printf(
		"User %d deleted file record %d (%s)",
		userID,
		fileID,
		filename,
	)

	c.JSON(
		http.StatusOK,
		gin.H{
			"message":"File deleted",
		},
	)

})


// ---------------- DOWNLOAD ----------------

r.GET("/download/:id", AuthMiddleware(), func(c *gin.Context) {

	id := c.Param("id")

	fileID, err := strconv.Atoi(id)

	if err != nil {

		c.JSON(
			http.StatusBadRequest,
			gin.H{
				"error":"Invalid ID",
			},
		)

		return
	}

	var filename string

	query := `
	SELECT filename
	FROM files
	WHERE id=$1
	`

	err = db.QueryRow(
		query,
		fileID,
	).Scan(&filename)

	if err != nil {

		c.JSON(
			http.StatusNotFound,
			gin.H{
				"error":"File not found",
			},
		)

		return
	}

	data, err := os.ReadFile("./uploads/" + filename)
	if err != nil {
		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Failed to read file from disk",
			},
		)
		return
	}

	decrypted, err := decryptAES(data)
	if err == nil {
		data = decrypted
	}

	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, "application/octet-stream", data)

})


// ---------------- VERSIONS ----------------

r.GET("/versions/:filename", func(c *gin.Context) {

	filename := c.Param(
		"filename",
	)

	query := `
	SELECT
	id,
	original_name,
	filename,
	version
	FROM files
	WHERE original_name=$1
	ORDER BY version
	`

	rows, err := db.Query(
		query,
		filename,
	)

	if err != nil {

		c.JSON(
			http.StatusInternalServerError,
			gin.H{
				"error":"Database error",
			},
		)

		return
	}

	defer rows.Close()

	var files []File

	for rows.Next() {

		var file File

		rows.Scan(
			&file.ID,
			&file.OriginalName,
			&file.Filename,
			&file.Version,
		)

		files = append(
			files,
			file,
		)
	}

	c.JSON(
		http.StatusOK,
		files,
	)

})
// ---------------- OPEN SHARE LINK ----------------

r.GET(
	"/share/:token",
	func(c *gin.Context) {

		token := c.Param(
			"token",
		)

		var fileID int
		var expiryTime time.Time

		err := db.QueryRow(
			`
			SELECT
			file_id,
			expiry_time
			FROM shares
			WHERE share_token=$1
			`,
			token,
		).Scan(
			&fileID,
			&expiryTime,
		)

		if err != nil {

			c.JSON(
				http.StatusNotFound,
				gin.H{
					"error":"Invalid share link",
				},
			)

			return
		}

		if time.Now().After(
			expiryTime,
		) {

			c.JSON(
				http.StatusUnauthorized,
				gin.H{
					"error":"Link expired",
				},
			)

			return
		}

		var filename string

		err = db.QueryRow(
			`
			SELECT filename
			FROM files
			WHERE id=$1
			`,
			fileID,
		).Scan(
			&filename,
		)

		if err != nil {

			c.JSON(
				http.StatusNotFound,
				gin.H{
					"error":"File not found",
				},
			)

			return
		}

		data, err := os.ReadFile("./uploads/" + filename)
		if err != nil {
			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Failed to read file from disk",
				},
			)
			return
		}

		decrypted, err := decryptAES(data)
		if err == nil {
			data = decrypted
		}

		c.Header("Content-Disposition", "attachment; filename="+filename)
		c.Data(http.StatusOK, "application/octet-stream", data)

})
// ---------------- SHARE ----------------

r.POST(
	"/share/:id",
	AuthMiddleware(),
	func(c *gin.Context) {

		fileID, err := strconv.Atoi(
			c.Param("id"),
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid ID",
				},
			)

			return
		}

		userID := c.MustGet(
			"userID",
		).(int)

		var fileExists int

		err = db.QueryRow(
			`
			SELECT id
			FROM files
			WHERE id=$1
			AND user_id=$2
			`,
			fileID,
			userID,
		).Scan(
			&fileExists,
		)

		if err != nil {

			c.JSON(
				http.StatusForbidden,
				gin.H{
					"error":"File not found or not yours",
				},
			)

			return
		}

		shareToken := generateShareToken()

		expiryTime := time.Now().Add(
			24 * time.Hour,
		)

		_, err = db.Exec(
			`
			INSERT INTO shares(
			file_id,
			share_token,
			expiry_time
			)
			VALUES($1,$2,$3)
			`,
			fileID,
			shareToken,
			expiryTime,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Share failed",
				},
			)

			return
		}

		c.JSON(
			http.StatusOK,
			gin.H{
				"message":"Share link created",
				"share_link":
				"http://localhost:8080/share/" +
				shareToken,
				"expires_at":expiryTime,
			},
		)

})
r.GET("/ai-test", func(c *gin.Context){

	answer, err := askGemini(
		"Say hello in one line",
	)

	if err != nil {

		c.JSON(
			500,
			gin.H{
				"error":"AI failed",
			},
		)

		return
	}

	c.JSON(
		200,
		gin.H{
			"response":answer,
		},
	)

})
// ---------------- AI SUMMARY ----------------

r.GET(
	"/summary/:id",
	AuthMiddleware(),
	func(c *gin.Context) {

		fileID, err := strconv.Atoi(
			c.Param("id"),
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid ID",
				},
			)

			return
		}

		userID := c.MustGet(
			"userID",
		).(int)

		var filename string

		err = db.QueryRow(
			`
			SELECT filename
			FROM files
			WHERE id=$1
			AND user_id=$2
			`,
			fileID,
			userID,
		).Scan(
			&filename,
		)

		if err != nil {

			c.JSON(
				http.StatusNotFound,
				gin.H{
					"error":"File not found",
				},
			)

			return
		}

		filePath := "./uploads/" + filename
		ext := getActualExtension(filename)
		var prompt string
		if ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".pdf" {
			prompt = "Summarize the attached file in simple bullet points."
		} else {
			text, err := extractText(filePath)
			if err != nil {
				c.JSON(
					http.StatusInternalServerError,
					gin.H{
						"error": "Text extraction failed",
					},
				)
				return
			}
			prompt = createSummaryPrompt(text)
		}

		summary, err := askGeminiMultimodal(
			filePath,
			prompt,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"AI summary failed",
				},
			)

			return
		}

		c.JSON(
			http.StatusOK,
			gin.H{
				"summary":summary,
			},
		)

})
// ---------------- ASK AI ----------------

r.POST(
	"/ask/:id",
	AuthMiddleware(),
	func(c *gin.Context) {

		fileID, err := strconv.Atoi(
			c.Param("id"),
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid ID",
				},
			)

			return
		}

		userID := c.MustGet(
			"userID",
		).(int)

		var req QuestionRequest

		err = c.BindJSON(
			&req,
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid request",
				},
			)

			return
		}

		var filename string

		err = db.QueryRow(
			`
			SELECT filename
			FROM files
			WHERE id=$1
			AND user_id=$2
			`,
			fileID,
			userID,
		).Scan(
			&filename,
		)

		if err != nil {

			c.JSON(
				http.StatusNotFound,
				gin.H{
					"error":"File not found",
				},
			)

			return
		}

		filePath := "./uploads/" + filename
		ext := getActualExtension(filename)
		var prompt string
		if ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".pdf" {
			prompt = "Use the attached file to answer the following question.\n\nQuestion: " + req.Question
		} else {
			text, err := extractText(filePath)
			if err != nil {
				c.JSON(
					http.StatusInternalServerError,
					gin.H{
						"error": "Read failed",
					},
				)
				return
			}
			prompt = createQuestionPrompt(text, req.Question)
		}

		answer, err := askGeminiMultimodal(
			filePath,
			prompt,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"AI failed",
				},
			)

			return
		}

		c.JSON(
			http.StatusOK,
			gin.H{
				"answer":answer,
			},
		)

})
// ---------------- AI SEARCH ----------------

r.POST(
	"/ai-search",
	AuthMiddleware(),
	func(c *gin.Context) {

		userID := c.MustGet(
			"userID",
		).(int)

		var req SearchRequest

		err := c.BindJSON(
			&req,
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid request",
				},
			)

			return
		}

		rows, err := db.Query(
			`
			SELECT original_name, filename, description
			FROM files
			WHERE user_id=$1
			`,
			userID,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Database failed",
				},
			)

			return
		}

		defer rows.Close()

		var allFiles string
		var originalName, filename, description string

		for rows.Next() {

			rows.Scan(
				&originalName,
				&filename,
				&description,
			)

			allFiles += fmt.Sprintf("OriginalName: %s (StoredAs: %s) [Description: %s]\n", originalName, filename, description)
		}

		prompt := `
User search:
` + req.Query + `

Available files:
` + allFiles + `

Return only best matching OriginalName or StoredAs filename value.
`

		answer, err := askGemini(
			prompt,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"AI failed",
				},
			)

			return
		}

		c.JSON(
			http.StatusOK,
			gin.H{
				"result":answer,
			},
		)

})
// ---------------- CHAT WITH FILE ----------------

r.POST(
	"/chat/:id",
	AuthMiddleware(),
	func(c *gin.Context) {

		fileID, err := strconv.Atoi(
			c.Param("id"),
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid ID",
				},
			)

			return
		}

		userID := c.MustGet(
			"userID",
		).(int)

		var req ChatRequest

		err = c.BindJSON(
			&req,
		)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid request",
				},
			)

			return
		}

		var filename string

		err = db.QueryRow(
			`
			SELECT filename
			FROM files
			WHERE id=$1
			AND user_id=$2
			`,
			fileID,
			userID,
		).Scan(
			&filename,
		)

		if err != nil {

			c.JSON(
				http.StatusNotFound,
				gin.H{
					"error":"File not found",
				},
			)

			return
		}

		filePath := "./uploads/" + filename
		ext := getActualExtension(filename)
		var text string
		if !(ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".pdf") {
			var err error
			text, err = extractText(filePath)
			if err != nil {
				c.JSON(
					http.StatusInternalServerError,
					gin.H{
						"error": "Read failed",
					},
				)
				return
			}
		}

		prompt := buildChatPrompt(
			text,
			req.Message,
			fileID,
		)

		answer, err := askGeminiMultimodal(
			filePath,
			prompt,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"AI failed",
				},
			)

			return
		}

		c.JSON(
			http.StatusOK,
			gin.H{
				"answer":answer,
			},
		)
		_, err = db.Exec(
	`
	INSERT INTO chats(
	user_id,
	file_id,
	message,
	response
	)
	VALUES($1,$2,$3,$4)
	`,
	userID,
	fileID,
	req.Message,
	answer,
)

if err != nil {

	log.Println(
		"Chat save failed:",
		err,
	)

}

})
r.GET(
	"/chat-history/:id",
	AuthMiddleware(),
	func(c *gin.Context){

	fileID,_ := strconv.Atoi(
		c.Param("id"),
	)

	rows, err := db.Query(
		`
		SELECT
		message,
		response
		FROM chats
		WHERE file_id=$1
		ORDER BY created_at
		`,
		fileID,
	)

	if err != nil {

		c.JSON(
			500,
			gin.H{
				"error":"Database error",
			},
		)

		return
	}

	defer rows.Close()

	var chats []Chat

	for rows.Next() {

		var chat Chat

		rows.Scan(
			&chat.Message,
			&chat.Response,
		)

		chats = append(
			chats,
			chat,
		)
	}

	c.JSON(
		200,
		chats,
	)

})

	go backfillDescriptions(db)

}

func backfillDescriptions(db *sql.DB) {
	rows, err := db.Query("SELECT id, original_name, filename FROM files WHERE description = '' OR description IS NULL")
	if err != nil {
		log.Println("Backfill: failed to query database:", err)
		return
	}
	defer rows.Close()

	type fileItem struct {
		id           int
		originalName string
		filename     string
	}

	var items []fileItem
	for rows.Next() {
		var item fileItem
		if err := rows.Scan(&item.id, &item.originalName, &item.filename); err == nil {
			items = append(items, item)
		}
	}

	if len(items) == 0 {
		return
	}

	log.Printf("Backfill: Found %d files without description. Starting background generation...", len(items))

	for _, item := range items {
		filePath := "./uploads/" + item.filename
		// Ensure file exists
		if _, err := os.Stat(filePath); os.IsNotExist(err) {
			log.Printf("Backfill: File %s does not exist on disk, skipping", filePath)
			continue
		}

		prompt := "Summarize this file in 1 short sentence (max 15 words) describing its type and core content for search matching. Do not include formatting or markdown."
		desc, err := askGeminiMultimodal(filePath, prompt)
		if err != nil {
			log.Printf("Backfill: failed to generate description for %s (id: %d): %v", item.originalName, item.id, err)
			continue
		}

		cleanDesc := strings.TrimSpace(desc)
		_, err = db.Exec("UPDATE files SET description=$1 WHERE id=$2", cleanDesc, item.id)
		if err != nil {
			log.Printf("Backfill: failed to save description for %s: %v", item.originalName, err)
		} else {
			log.Printf("Backfill: Generated description for %s: %s", item.originalName, cleanDesc)
		}

		// Small sleep to respect rate limits
		time.Sleep(1 * time.Second)
	}
}
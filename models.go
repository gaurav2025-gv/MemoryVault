package main

type User struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type File struct {
	ID           int    `json:"id"`
	OriginalName string `json:"original_name"`
	Filename     string `json:"filename"`
	Size         int64  `json:"size"`
	Version      int    `json:"version"`
}
type QuestionRequest struct {
	Question string `json:"question"`
}
type SearchRequest struct {
	Query string `json:"query"`
}
type ChatRequest struct {
	Message string `json:"message"`
}
type Chat struct {
	ID int `json:"id"`
	UserID int `json:"user_id"`
	FileID int `json:"file_id"`
	Message string `json:"message"`
	Response string `json:"response"`
}
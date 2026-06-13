package main

import (
	"context"
	"log"
	"os"

	"google.golang.org/genai"
)

func askGemini(
	prompt string,
) (string, error) {

	ctx := context.Background()

	client, err := genai.NewClient(
		ctx,
		&genai.ClientConfig{
			APIKey: os.Getenv(
				"GEMINI_API_KEY",
			),
		},
	)

	if err != nil {
		log.Println("Gemini Client Error:", err)
		return "", err
	}

	modelsToTry := []string{
		"gemini-2.5-flash",
		"gemini-2.5-flash-lite",
		"gemini-3.1-flash-lite",
		"gemini-3-flash-preview",
		"gemini-2.5-pro",
	}
	var lastErr error
	var response *genai.GenerateContentResponse

	for _, modelName := range modelsToTry {
		response, err = client.Models.GenerateContent(
			ctx,
			modelName,
			genai.Text(prompt),
			nil,
		)
		if err == nil {
			return response.Text(), nil
		}
		log.Printf("Gemini Model %s Error: %v, attempting fallback...", modelName, err)
		lastErr = err
	}

	return "", lastErr
}

// askGeminiMultimodal sends the raw file and a text prompt to Gemini.
// This is critical for Images, PDFs, and other binary documents.
func askGeminiMultimodal(
	filePath string,
	prompt string,
) (string, error) {

	ctx := context.Background()

	client, err := genai.NewClient(
		ctx,
		&genai.ClientConfig{
			APIKey: os.Getenv(
				"GEMINI_API_KEY",
			),
		},
	)

	if err != nil {
		log.Println("Gemini Client Error:", err)
		return "", err
	}

	// Determine MIME type
	ext := getActualExtension(filePath)
	mimeType := "text/plain"
	switch ext {
	case ".png":
		mimeType = "image/png"
	case ".jpg", ".jpeg":
		mimeType = "image/jpeg"
	case ".pdf":
		mimeType = "application/pdf"
	}

	data, err := os.ReadFile(filePath)
	if err != nil {
		return "", err
	}

	// Decrypt AES encrypted files on-the-fly for Gemini
	decrypted, err := decryptAES(data)
	if err == nil {
		data = decrypted
	}

	// Create contents slice with the file (Blob) and the text prompt
	var contents []*genai.Content
	
	if mimeType == "image/png" || mimeType == "image/jpeg" || mimeType == "application/pdf" {
		part1 := genai.NewPartFromBytes(data, mimeType)
		part2 := genai.NewPartFromText(prompt)
		content := genai.NewContentFromParts([]*genai.Part{part1, part2}, "")
		contents = []*genai.Content{content}
	} else {
		// Fallback for regular text
		contents = genai.Text(string(data) + "\n\n" + prompt)
	}

	response, err := mGenerateContent(client, ctx, contents)

	if err != nil {
		log.Println("Gemini Multimodal Model Error:", err)
		return "", err
	}

	return response.Text(), nil
}

// helper wrapper to call GenerateContent with []*genai.Content
func mGenerateContent(client *genai.Client, ctx context.Context, contents []*genai.Content) (*genai.GenerateContentResponse, error) {
	modelsToTry := []string{
		"gemini-2.5-flash",
		"gemini-2.5-flash-lite",
		"gemini-3.1-flash-lite",
		"gemini-3-flash-preview",
		"gemini-2.5-pro",
	}
	var lastErr error
	var response *genai.GenerateContentResponse
	var err error

	for _, modelName := range modelsToTry {
		response, err = client.Models.GenerateContent(
			ctx,
			modelName,
			contents,
			nil,
		)
		if err == nil {
			return response, nil
		}
		log.Printf("Gemini Multimodal Model %s Error: %v, attempting fallback...", modelName, err)
		lastErr = err
	}

	return nil, lastErr
}
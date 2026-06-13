package main

import (
	"os"
	"strings"

	"github.com/ledongthuc/pdf"
)

func extractText(
	filePath string,
) (string, error) {

	// PDF check

	if strings.HasSuffix(
		filePath,
		".pdf",
	) {

		f, reader, err := pdf.Open(
			filePath,
		)

		if err != nil {
			return "", err
		}

		defer f.Close()

		var textBuilder strings.Builder

		totalPages := reader.NumPage()

		for i := 1; i <= totalPages; i++ {

			page := reader.Page(
				i,
			)

			if page.V.IsNull() {
				continue
			}

			text, err := page.GetPlainText(
				nil,
			)

			if err != nil {
				continue
			}

			textBuilder.WriteString(
				text,
			)
		}

		return textBuilder.String(), nil
	}

	// Normal text file

	data, err := os.ReadFile(
		filePath,
	)

	if err != nil {
		return "", err
	}

	return string(data), nil
}


// Build AI summary prompt

func createSummaryPrompt(
	text string,
) string {

	return `
Summarize the following content in simple bullet points:

` + text
}


// Build Q&A prompt

func createQuestionPrompt(
	text string,
	question string,
) string {

	return `
Use the following notes to answer:

Notes:
` + text + `

Question:
` + question
}


// Chat memory

var chatHistory = map[int]string{}


// Build chat prompt

func buildChatPrompt(
	fileText string,
	message string,
	fileID int,
) string {

	oldContext := chatHistory[
		fileID,
	]

	newContext :=
		oldContext +
		"\nUser: " +
		message

	chatHistory[
		fileID,
	] = newContext

	return `
Notes:
` + fileText + `

Conversation:
` + newContext

}
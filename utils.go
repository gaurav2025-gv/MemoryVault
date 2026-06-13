package main

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
)

func generateShareToken() string {

	bytes := make(
		[]byte,
		16,
	)

	_, err := rand.Read(
		bytes,
	)

	if err != nil {
		return ""
	}

	return hex.EncodeToString(
		bytes,
	)
}

func loadEnv() {
	file, err := os.Open(".env")
	if err != nil {
		return
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := scanner.Text()
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") || !strings.Contains(line, "=") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		key := strings.TrimSpace(parts[0])
		val := strings.TrimSpace(parts[1])
		val = strings.Trim(val, `"'`)
		os.Setenv(key, val)
	}
}

func getActualExtension(filename string) string {
	idx := strings.LastIndex(filename, "_v")
	if idx != -1 {
		suffix := filename[idx+2:]
		isDigits := true
		for _, char := range suffix {
			if char < '0' || char > '9' {
				isDigits = false
				break
			}
		}
		if isDigits && len(suffix) > 0 {
			filename = filename[:idx]
		}
	}
	return strings.ToLower(filepath.Ext(filename))
}
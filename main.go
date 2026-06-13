package main

import "github.com/gin-gonic/gin"

func main() {
	loadEnv()

	db := connectDB()
	defer db.Close()

	r := gin.Default()

	r.Use(CORSMiddleware())

	RegisterAuthRoutes(
		r,
		db,
	)

	RegisterFileRoutes(
		r,
		db,
	)

	r.Run(":8080")
}
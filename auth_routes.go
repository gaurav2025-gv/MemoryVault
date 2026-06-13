package main

import (
	"database/sql"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func RegisterAuthRoutes(
	r *gin.Engine,
	db *sql.DB,
) {

	// Signup
	r.POST("/signup", func(c *gin.Context) {

		var user User

		err := c.BindJSON(&user)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error": "Invalid data",
				},
			)

			return
		}

		query := `
		INSERT INTO users(
		name,
		email,
		password
		)
		VALUES($1,$2,$3)
		`

		hashedPassword, err := bcrypt.GenerateFromPassword(
			[]byte(user.Password),
			bcrypt.DefaultCost,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Hashing failed",
				},
			)

			return
		}

		_, err = db.Exec(
			query,
			user.Name,
			user.Email,
			string(hashedPassword),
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

		c.JSON(
			http.StatusOK,
			gin.H{
				"message":"User saved successfully",
			},
		)

	})

	// Login
	r.POST("/login", func(c *gin.Context) {

		var user User

		err := c.BindJSON(&user)

		if err != nil {

			c.JSON(
				http.StatusBadRequest,
				gin.H{
					"error":"Invalid data",
				},
			)

			return
		}

		var userID int
		var name string
		var storedPassword string

		query := `
		SELECT id,name,password
		FROM users
		WHERE email=$1
		`

		err = db.QueryRow(
			query,
			user.Email,
		).Scan(
			&userID,
			&name,
			&storedPassword,
		)

		if err != nil {

			c.JSON(
				http.StatusUnauthorized,
				gin.H{
					"error":"User not found",
				},
			)

			return
		}

		err = bcrypt.CompareHashAndPassword(
			[]byte(storedPassword),
			[]byte(user.Password),
		)

		if err != nil {

			c.JSON(
				http.StatusUnauthorized,
				gin.H{
					"error":"Wrong password",
				},
			)

			return
		}

		token, err := createToken(
			userID,
		)

		if err != nil {

			c.JSON(
				http.StatusInternalServerError,
				gin.H{
					"error":"Token creation failed",
				},
			)

			return
		}

		log.Printf(
			"User %d logged in",
			userID,
		)

		c.JSON(
			http.StatusOK,
			gin.H{
				"message":"Login successful",
				"name":name,
				"token":token,
			},
		)

	})

}
package main

import (
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func createToken(
	userID int,
) (string, error) {

	token := jwt.NewWithClaims(
		jwt.SigningMethodHS256,
		jwt.MapClaims{
			"user_id": userID,
			"exp": time.Now().Add(
				24 * time.Hour,
			).Unix(),
		},
	)

	return token.SignedString(
		[]byte("mysecretkey"),
	)
}

func getUserID(
	tokenString string,
) (int, error) {

	token, err := jwt.Parse(
		tokenString,
		func(token *jwt.Token) (interface{}, error) {

			return []byte(
				"mysecretkey",
			), nil
		},
	)

	if err != nil {

		return 0, err
	}

	claims := token.Claims.(jwt.MapClaims)

	userID := int(
		claims["user_id"].(float64),
	)

	return userID, nil
}
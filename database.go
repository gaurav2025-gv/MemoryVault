package main

import (
	"database/sql"
	"log"

	_ "github.com/lib/pq"
)

func connectDB() *sql.DB {

	connStr :=
		"host=localhost " +
		"port=5432 " +
		"user=postgres " +
		"password=Gaurav2529 " +
		"dbname=memoryvault " +
		"sslmode=disable"

	db, err := sql.Open(
		"postgres",
		connStr,
	)

	if err != nil {
		log.Fatal(err)
	}

	err = db.Ping()

	if err != nil {
		log.Fatal(err)
	}

	// Startup migrations for Rubrik security stack
	_, _ = db.Exec("ALTER TABLE files ADD COLUMN IF NOT EXISTS hash VARCHAR(64) DEFAULT '';")
	_, _ = db.Exec("ALTER TABLE files ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();")
	_, _ = db.Exec("ALTER TABLE files ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';")

	return db
}
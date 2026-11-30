// Local stand-in for the Vercel Go functions:
//
//	go run ./tools/devserver            # serves http://localhost:8787/api/{audit,metrics}
//	AUDIT_DEV_URL=http://localhost:8787 npm run dev
//
// next.config.ts proxies /api/* here during development when AUDIT_DEV_URL is set.
package main

import (
	"log"
	"net/http"
	"os"

	handler "refract/api"
)

func main() {
	addr := ":8787"
	if port := os.Getenv("PORT"); port != "" {
		addr = ":" + port
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/audit", handler.Audit)
	mux.HandleFunc("/api/metrics", handler.Metrics)
	log.Printf("REFRACT audit engine listening on http://localhost%s", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}

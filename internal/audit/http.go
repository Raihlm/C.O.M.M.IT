package audit

import (
	"encoding/json"
	"net/http"
)

const maxBody = 1 << 20 // 1 MiB is plenty for 60 days of personal data

// Serve decodes an Input from a POST body, runs fn and writes the JSON result.
// The audit is pure computation over the posted data: no secrets, no storage.
func Serve(w http.ResponseWriter, r *http.Request, fn func(Input) any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeError(w, http.StatusMethodNotAllowed, "use POST")
		return
	}
	var in Input
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))
	if err := dec.Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	if _, ok := parseDay(in.Today); !ok {
		writeError(w, http.StatusBadRequest, `"today" must be YYYY-MM-DD`)
		return
	}
	if in.WindowDays > 90 {
		in.WindowDays = 90
	}
	_ = json.NewEncoder(w).Encode(fn(in))
}

func writeError(w http.ResponseWriter, status int, msg string) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

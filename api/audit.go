// Vercel Go function: POST /api/audit
// Scores the Activity, Knowledge, Cashflow and Wellbeing pillars and raises red flags
// (burnout risk, spending leaks, FOMO allocation, abandoned courses, …).
package handler

import (
	"net/http"

	"refract/internal/audit"
)

// Audit returns metrics, pillar scores and flags for the posted audit.Input.
func Audit(w http.ResponseWriter, r *http.Request) {
	audit.Serve(w, r, func(in audit.Input) any { return audit.Compute(in) })
}

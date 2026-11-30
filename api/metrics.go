// Vercel Go function: POST /api/metrics
// Aggregates the posted data into raw metrics (consistency, energy, leaks, risk share, …)
// without scoring — handy for charts or for feeding an external analysis.
package handler

import (
	"net/http"

	"refract/internal/audit"
)

// Metrics returns only the aggregated metrics for the posted audit.Input.
func Metrics(w http.ResponseWriter, r *http.Request) {
	audit.Serve(w, r, func(in audit.Input) any { return audit.ComputeMetrics(in) })
}

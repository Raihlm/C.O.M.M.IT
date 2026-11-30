package audit

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"
)

// The fixture's expected.json is produced by the TypeScript engine
// (src/lib/audit/engine.ts). Matching it proves both engines agree.
func TestParityWithTypeScriptEngine(t *testing.T) {
	in := loadInput(t)
	got, err := json.Marshal(Compute(in))
	if err != nil {
		t.Fatal(err)
	}
	want, err := os.ReadFile("testdata/expected.json")
	if err != nil {
		t.Fatal(err)
	}
	var g, w any
	if err := json.Unmarshal(got, &g); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(want, &w); err != nil {
		t.Fatal(err)
	}
	if diff := compare("$", g, w); diff != "" {
		t.Fatalf("Go and TypeScript engines disagree at %s\n got: %s", diff, got)
	}
}

func TestScenarioHighlights(t *testing.T) {
	res := Compute(loadInput(t))
	if res.Scores.Overall == nil || *res.Scores.Overall != 29 {
		t.Fatalf("overall score = %v, want 29", res.Scores.Overall)
	}
	ids := []string{}
	for _, f := range res.Flags {
		ids = append(ids, f.ID)
	}
	if len(ids) == 0 || ids[0] != "burnout_risk" || res.Flags[0].Severity != "critical" {
		t.Fatalf("expected a critical burnout_risk flag first, got %v", ids)
	}
}

// An unreviewed today is still in progress, so its unfinished minimums are not a miss yet.
func TestOpenTodayIsNotAMiss(t *testing.T) {
	in := Input{
		Today:      "2026-11-30",
		WindowDays: 14,
		Days: []Day{
			{Date: "2026-11-29", ReviewDone: true, MinimumTotal: 2, MinimumDone: 2},
			{Date: "2026-11-30", ReviewDone: false, MinimumTotal: 3, MinimumDone: 0},
		},
	}
	m := ComputeMetrics(in)
	if m.MinimumDays != 1 || m.MinimumHitRate == nil || *m.MinimumHitRate != 1 {
		t.Fatalf("open today should be skipped: days=%d rate=%v", m.MinimumDays, m.MinimumHitRate)
	}
	in.Days[1].ReviewDone = true
	m = ComputeMetrics(in)
	if m.MinimumDays != 2 || m.MinimumHitRate == nil || *m.MinimumHitRate != 0.5 {
		t.Fatalf("reviewed today should count: days=%d rate=%v", m.MinimumDays, m.MinimumHitRate)
	}
}

func TestEmptyInputHasNoScores(t *testing.T) {
	res := Compute(Input{Today: "2026-11-30"})
	if res.Scores.Overall != nil || res.Scores.Activity != nil || res.Scores.Cashflow != nil {
		t.Fatalf("expected nil scores for empty input, got %+v", res.Scores)
	}
	if res.Flags == nil || len(res.Flags) != 0 {
		t.Fatalf("expected an empty (non-nil) flag list, got %v", res.Flags)
	}
	if res.Metrics.AbandonedCourses == nil || res.Metrics.StaleTracks == nil {
		t.Fatal("slices must encode as [] not null")
	}
}

func TestServe(t *testing.T) {
	raw, _ := os.ReadFile("testdata/input.json")
	rec := httptest.NewRecorder()
	Serve(rec, httptest.NewRequest(http.MethodPost, "/api/audit", bytes.NewReader(raw)), func(in Input) any { return Compute(in) })
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	rec = httptest.NewRecorder()
	Serve(rec, httptest.NewRequest(http.MethodGet, "/api/audit", nil), func(in Input) any { return nil })
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("GET should be 405, got %d", rec.Code)
	}
	rec = httptest.NewRecorder()
	Serve(rec, httptest.NewRequest(http.MethodPost, "/api/audit", bytes.NewReader([]byte(`{"today":"nope"}`))), func(in Input) any { return nil })
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("bad date should be 400, got %d", rec.Code)
	}
}

func TestJSRound(t *testing.T) {
	cases := map[float64]float64{2.5: 3, -2.5: -2, 0.49999999999999994: 0, 46.54: 47, -0.5: 0}
	for in, want := range cases {
		if got := jsRound(in); got != want {
			t.Errorf("jsRound(%v) = %v, want %v", in, got, want)
		}
	}
}

func loadInput(t *testing.T) Input {
	t.Helper()
	raw, err := os.ReadFile("testdata/input.json")
	if err != nil {
		t.Fatal(err)
	}
	var in Input
	if err := json.Unmarshal(raw, &in); err != nil {
		t.Fatal(err)
	}
	return in
}

func compare(path string, a, b any) string {
	switch av := a.(type) {
	case map[string]any:
		bv, ok := b.(map[string]any)
		if !ok || len(av) != len(bv) {
			return path + " (object keys differ)"
		}
		for k, v := range av {
			if d := compare(path+"."+k, v, bv[k]); d != "" {
				return d
			}
		}
	case []any:
		bv, ok := b.([]any)
		if !ok || len(av) != len(bv) {
			return path + " (array length differs)"
		}
		for i := range av {
			if d := compare(fmt.Sprintf("%s[%d]", path, i), av[i], bv[i]); d != "" {
				return d
			}
		}
	case float64:
		bv, ok := b.(float64)
		if !ok || math.Abs(av-bv) > 1e-9 {
			return fmt.Sprintf("%s: go=%v ts=%v", path, a, b)
		}
	default:
		if !reflect.DeepEqual(a, b) {
			return fmt.Sprintf("%s: go=%v ts=%v", path, a, b)
		}
	}
	return ""
}

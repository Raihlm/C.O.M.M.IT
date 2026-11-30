package audit

import (
	"math"
	"sort"
	"strings"
	"time"
)

const dayLayout = "2006-01-02"

func parseDay(s string) (time.Time, bool) {
	t, err := time.ParseInLocation(dayLayout, s, time.UTC)
	return t, err == nil
}

func addDays(key string, n int) string {
	t, ok := parseDay(key)
	if !ok {
		return key
	}
	return t.AddDate(0, 0, n).Format(dayLayout)
}

func daysBetween(a, b string) (int, bool) {
	ta, okA := parseDay(a)
	tb, okB := parseDay(b)
	if !okA || !okB {
		return 0, false
	}
	return int(jsRound(tb.Sub(ta).Hours() / 24)), true
}

// jsRound matches JavaScript's Math.round (ties go toward +Inf), unlike math.Round.
func jsRound(x float64) float64 {
	f := math.Floor(x)
	if x-f >= 0.5 {
		return f + 1
	}
	return f
}

func roundTo(x float64, places int) float64 {
	f := math.Pow(10, float64(places))
	return jsRound(x*f) / f
}

func clampInt(x, lo, hi int) int {
	if x < lo {
		return lo
	}
	if x > hi {
		return hi
	}
	return x
}

func avg(xs []float64) float64 {
	s := 0.0
	for _, x := range xs {
		s += x
	}
	return s / float64(len(xs))
}

func ptr[T any](v T) *T { return &v }

func hasEnergy(d Day) bool {
	return d.ReviewDone && d.Energy != nil && *d.Energy >= 1 && *d.Energy <= 5
}

func isLearning(t Topic) bool { return t.Status == "learning" || t.Status == "review" }

// ComputeMetrics aggregates the input over the trailing window ending today.
func ComputeMetrics(in Input) Metrics {
	n := in.WindowDays
	if n == 0 {
		n = 14
	}
	if n < 1 {
		n = 1
	}
	today := in.Today
	from := addDays(today, -(n - 1))
	inWindow := func(d string) bool { return d >= from && d <= today }

	// ── activity ──
	active := map[string]bool{}
	for _, l := range in.Logs {
		if inWindow(l.Date) {
			active[l.Date] = true
		}
	}
	for _, d := range in.DoneDates {
		if inWindow(d) {
			active[d] = true
		}
	}
	for _, d := range in.Days {
		if d.ReviewDone && inWindow(d.Date) {
			active[d.Date] = true
		}
	}

	var windowDays []Day
	for _, d := range in.Days {
		if inWindow(d.Date) {
			windowDays = append(windowDays, d)
		}
	}
	var hit []float64
	reviews := 0
	var energyDays []Day
	for _, d := range windowDays {
		// Today only counts once it's reviewed — an open day hasn't missed its minimum yet.
		if d.MinimumTotal > 0 && (d.Date != today || d.ReviewDone) {
			hit = append(hit, math.Min(1, float64(d.MinimumDone)/float64(d.MinimumTotal)))
		}
		if d.ReviewDone {
			reviews++
		}
		if hasEnergy(d) {
			energyDays = append(energyDays, d)
		}
	}
	var minimumHitRate *float64
	if len(hit) > 0 {
		minimumHitRate = ptr(roundTo(avg(hit), 3))
	}

	// ── wellbeing ──
	var avgEnergy *float64
	if len(energyDays) > 0 {
		vals := make([]float64, 0, len(energyDays))
		for _, d := range energyDays {
			vals = append(vals, *d.Energy)
		}
		avgEnergy = ptr(roundTo(avg(vals), 2))
	}
	var reviewed []Day
	for _, d := range in.Days {
		if hasEnergy(d) {
			reviewed = append(reviewed, d)
		}
	}
	sort.SliceStable(reviewed, func(i, j int) bool { return reviewed[i].Date > reviewed[j].Date })
	lowStreak := 0
	for _, d := range reviewed {
		if *d.Energy <= 2 {
			lowStreak++
		} else {
			break
		}
	}
	lateLogs := 0
	for _, l := range in.Logs {
		if inWindow(l.Date) && (l.Hour >= 23 || l.Hour < 4) {
			lateLogs++
		}
	}

	// ── cashflow ──
	var expenses []Transaction
	totalExpense := 0.0
	byDay := map[string]float64{}
	for _, t := range in.Transactions {
		if t.Type == "expense" && inWindow(t.Date) {
			expenses = append(expenses, t)
			totalExpense += t.Amount
			byDay[t.Date] += t.Amount
		}
	}
	spendDays, overBudget, over100k := 0, 0, 0
	for _, v := range byDay {
		if v > 0 {
			spendDays++
		}
		if in.DailyBudget > 0 && v > in.DailyBudget {
			overBudget++
		}
		if v > 100000 {
			over100k++
		}
	}

	leakTotal := 0.0
	leakCount := 0
	leakByCat := map[string]float64{}
	for _, t := range expenses {
		if t.Want {
			leakTotal += t.Amount
			leakCount++
			leakByCat[t.Category] += t.Amount
		}
	}
	cats := make([]string, 0, len(leakByCat))
	for c := range leakByCat {
		cats = append(cats, c)
	}
	sort.Strings(cats)
	var topLeak *string
	bestV := 0.0
	for _, c := range cats { // ascending, strict ">" keeps the alphabetically first on ties
		if topLeak == nil || leakByCat[c] > bestV {
			topLeak = ptr(c)
			bestV = leakByCat[c]
		}
	}

	var low, good []float64
	for _, d := range energyDays {
		if *d.Energy <= 2 {
			low = append(low, byDay[d.Date])
		} else {
			good = append(good, byDay[d.Date])
		}
	}
	var ratio *float64
	if len(low) > 0 && len(good) > 0 {
		if g := avg(good); g > 0 {
			ratio = ptr(roundTo(avg(low)/g, 2))
		}
	}

	assets, riskValue := 0.0, 0.0
	for _, a := range in.Accounts {
		if a.Debt {
			continue
		}
		v := math.Max(0, a.Value)
		assets += v
		if a.Risk {
			riskValue += v
		}
	}
	riskInflow := 0.0
	for _, t := range in.Transactions {
		if t.Type == "transfer" && t.ToRisk && inWindow(t.Date) {
			riskInflow += t.Amount
		}
	}

	// ── knowledge ──
	stale := func(last string, days int) bool {
		if last == "" {
			return true
		}
		d, ok := daysBetween(last, today)
		return ok && d >= days
	}
	staleTopics := 0
	conf := make([]float64, 0, len(in.Topics))
	for _, t := range in.Topics {
		conf = append(conf, t.Confidence)
		if isLearning(t) && stale(t.LastStudied, StaleTopicDays) {
			staleTopics++
		}
	}
	var avgConfidence *float64
	if len(conf) > 0 {
		avgConfidence = ptr(roundTo(avg(conf), 1))
	}
	abandoned := []string{}
	for _, c := range in.Courses {
		if c.Status == "active" && c.DoneUnits < c.TotalUnits && stale(c.LastProgress, StaleCourseDays) {
			abandoned = append(abandoned, c.Name)
		}
	}
	sort.Strings(abandoned)
	staleTracks := []string{}
	for _, t := range in.Tracks {
		if t.Status == "active" && stale(t.LastActivity, StaleTrackDays) {
			staleTracks = append(staleTracks, t.Name)
		}
	}
	sort.Strings(staleTracks)

	leakShare, riskShare := 0.0, 0.0
	if totalExpense > 0 {
		leakShare = roundTo(leakTotal/totalExpense, 3)
	}
	if assets > 0 {
		riskShare = roundTo(riskValue/assets, 3)
	}

	return Metrics{
		WindowDays:          n,
		ActiveDays:          len(active),
		Consistency:         roundTo(float64(len(active))/float64(n), 3),
		MinimumHitRate:      minimumHitRate,
		MinimumDays:         len(hit),
		Reviews:             reviews,
		ReviewRate:          roundTo(float64(reviews)/float64(n), 3),
		AvgEnergy:           avgEnergy,
		LowEnergyStreak:     lowStreak,
		LateLogs:            lateLogs,
		TotalExpense:        totalExpense,
		AvgDailySpend:       jsRound(totalExpense / float64(n)),
		SpendDays:           spendDays,
		DaysOverBudget:      overBudget,
		DaysOver100k:        over100k,
		LeakTotal:           leakTotal,
		LeakCount:           leakCount,
		LeakShare:           leakShare,
		TopLeakCategory:     topLeak,
		LowEnergySpendRatio: ratio,
		Assets:              assets,
		RiskValue:           riskValue,
		RiskShare:           riskShare,
		RiskInflow:          riskInflow,
		Topics:              len(in.Topics),
		AvgConfidence:       avgConfidence,
		StaleTopics:         staleTopics,
		AbandonedCourses:    abandoned,
		StaleTracks:         staleTracks,
	}
}

// ComputeScores turns metrics into 0–100 pillar scores.
func ComputeScores(m Metrics, in Input) Scores {
	var s Scores
	if m.ActiveDays > 0 || m.MinimumDays > 0 || m.Reviews > 0 {
		var v float64
		if m.MinimumHitRate == nil {
			v = 0.75*m.Consistency + 0.25*m.ReviewRate
		} else {
			v = 0.5*m.Consistency + 0.35*(*m.MinimumHitRate) + 0.15*m.ReviewRate
		}
		s.Activity = ptr(clampInt(int(jsRound(100*v)), 0, 100))
	}

	if m.Topics > 0 && m.AvgConfidence != nil {
		learning := 0
		for _, t := range in.Topics {
			if isLearning(t) {
				learning++
			}
		}
		staleRatio := 0.0
		if learning > 0 {
			staleRatio = float64(m.StaleTopics) / float64(learning)
		}
		k := int(jsRound(0.7*(*m.AvgConfidence)+30*(1-staleRatio))) - 10*len(m.AbandonedCourses)
		s.Knowledge = ptr(clampInt(k, 0, 100))
	}

	if m.TotalExpense > 0 || m.Assets > 0 {
		penalty := 0.0
		if in.DailyBudget > 0 && m.SpendDays > 0 {
			penalty += 35 * (float64(m.DaysOverBudget) / float64(m.SpendDays))
		}
		penalty += 30 * m.LeakShare
		limit := in.MaxRiskPct / 100
		if limit > 0 && m.RiskShare > limit {
			penalty += math.Min(25, (25*(m.RiskShare-limit))/limit)
			if m.RiskInflow > 0 {
				penalty += 10
			}
		}
		s.Cashflow = ptr(clampInt(int(jsRound(100-penalty)), 0, 100))
	}

	if m.AvgEnergy != nil {
		v := ((*m.AvgEnergy-1)/4)*100 - 10*math.Max(0, float64(m.LowEnergyStreak-1)) - 3*float64(m.LateLogs)
		s.Wellbeing = ptr(clampInt(int(jsRound(v)), 0, 100))
	}

	var parts []float64
	for _, p := range []*int{s.Activity, s.Knowledge, s.Cashflow, s.Wellbeing} {
		if p != nil {
			parts = append(parts, float64(*p))
		}
	}
	if len(parts) > 0 {
		s.Overall = ptr(int(jsRound(avg(parts))))
	}
	return s
}

func joinNames(xs []string) string {
	if len(xs) > 3 {
		xs = xs[:3]
	}
	return strings.Join(xs, ", ")
}

// ComputeFlags raises red flags in a fixed order.
func ComputeFlags(m Metrics, in Input) []Flag {
	flags := []Flag{}
	n := m.WindowDays
	limit := in.MaxRiskPct / 100
	add := func(id, severity, pillar string, params map[string]any) {
		flags = append(flags, Flag{ID: id, Severity: severity, Pillar: pillar, Params: params})
	}
	sev := func(critical bool) string {
		if critical {
			return "critical"
		}
		return "warn"
	}

	if m.LowEnergyStreak >= 2 {
		add("burnout_risk", sev(m.LowEnergyStreak >= 3), "wellbeing", map[string]any{"n": m.LowEnergyStreak})
	}
	if m.LateLogs >= 3 {
		add("late_nights", "warn", "wellbeing", map[string]any{"n": m.LateLogs, "d": n})
	}
	if m.MinimumDays >= 3 && m.MinimumHitRate != nil && *m.MinimumHitRate < 0.5 {
		add("minimum_slipping", sev(*m.MinimumHitRate < 0.25), "activity", map[string]any{"pct": int(jsRound(*m.MinimumHitRate * 100)), "d": n})
	}
	if n >= 7 && m.ActiveDays > 0 && m.ReviewRate < 0.3 {
		add("no_reviews", "warn", "activity", map[string]any{"n": m.Reviews, "d": n})
	}
	if len(m.StaleTracks) > 0 {
		add("stale_tracks", "info", "activity", map[string]any{"names": joinNames(m.StaleTracks), "days": StaleTrackDays})
	}
	if m.TotalExpense > 0 && m.LeakShare >= 0.25 {
		category := ""
		if m.TopLeakCategory != nil {
			category = *m.TopLeakCategory
		}
		add("spending_leak", sev(m.LeakShare >= 0.4), "cashflow", map[string]any{"pct": int(jsRound(m.LeakShare * 100)), "amount": m.LeakTotal, "category": category})
	}
	if in.DailyBudget > 0 && m.SpendDays >= 3 && float64(m.DaysOverBudget)/float64(m.SpendDays) >= 0.5 {
		add("over_budget", "warn", "cashflow", map[string]any{"n": m.DaysOverBudget, "d": m.SpendDays})
	}
	if m.LowEnergySpendRatio != nil && *m.LowEnergySpendRatio >= 1.3 {
		add("impulse_low_energy", "warn", "cashflow", map[string]any{"ratio": *m.LowEnergySpendRatio})
	}
	if limit > 0 && m.RiskShare > limit {
		add("high_risk_allocation", sev(m.RiskShare > 2*limit), "cashflow", map[string]any{"pct": int(jsRound(m.RiskShare * 100)), "limit": in.MaxRiskPct})
	}
	if limit > 0 && m.RiskInflow > 0 && m.RiskShare > limit {
		add("risk_inflow", "warn", "cashflow", map[string]any{"amount": m.RiskInflow, "d": n})
	}
	if len(m.AbandonedCourses) > 0 {
		add("abandoned_course", "warn", "knowledge", map[string]any{"names": joinNames(m.AbandonedCourses), "days": StaleCourseDays})
	}
	if m.StaleTopics >= 3 {
		add("stale_topics", "info", "knowledge", map[string]any{"n": m.StaleTopics, "days": StaleTopicDays})
	}
	return flags
}

// Compute runs the full audit.
func Compute(in Input) Result {
	m := ComputeMetrics(in)
	return Result{Version: 1, Metrics: m, Scores: ComputeScores(m, in), Flags: ComputeFlags(m, in)}
}

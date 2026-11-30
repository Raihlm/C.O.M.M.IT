// Package audit is REFRACT's audit engine: it aggregates a user's recent activity,
// knowledge and cashflow data into metrics, pillar scores (0–100) and red flags.
//
// It mirrors src/lib/audit/engine.ts exactly (same thresholds, rounding and flag
// order); testdata/{input,expected}.json pins both implementations together.
package audit

// Day is one calendar day: the evening review plus bare-minimum counts.
type Day struct {
	Date         string   `json:"date"`
	Energy       *float64 `json:"energy,omitempty"`
	ReviewDone   bool     `json:"reviewDone"`
	MinimumTotal int      `json:"minimumTotal"`
	MinimumDone  int      `json:"minimumDone"`
}

// Log is an activity log entry; Hour is the local hour it was written.
type Log struct {
	Date    string  `json:"date"`
	Hour    int     `json:"hour"`
	Minutes float64 `json:"minutes,omitempty"`
	TrackID string  `json:"trackId,omitempty"`
}

// Transaction is a money movement in IDR.
type Transaction struct {
	Date     string  `json:"date"`
	Type     string  `json:"type"` // expense | income | transfer
	Amount   float64 `json:"amount"`
	Category string  `json:"category"`
	Want     bool    `json:"want"`   // discretionary spend (leak candidate)
	ToRisk   bool    `json:"toRisk"` // transfer into a crypto/investment account
}

// Account is a balance; debts are negative.
type Account struct {
	Risk  bool    `json:"risk"`
	Debt  bool    `json:"debt"`
	Value float64 `json:"value"`
}

// Topic is a knowledge node.
type Topic struct {
	Confidence  float64 `json:"confidence"`
	Status      string  `json:"status"` // todo | learning | review | mastered
	LastStudied string  `json:"lastStudied,omitempty"`
}

// Course is a paid course the user should finish.
type Course struct {
	Name         string `json:"name"`
	Status       string `json:"status"` // active | paused | done
	DoneUnits    int    `json:"doneUnits"`
	TotalUnits   int    `json:"totalUnits"`
	LastProgress string `json:"lastProgress,omitempty"`
}

// Track is a long-running project (work, thesis, …).
type Track struct {
	Name         string `json:"name"`
	Status       string `json:"status"`
	LastActivity string `json:"lastActivity,omitempty"`
}

// Input is the request body for /api/audit and /api/metrics.
type Input struct {
	Today        string        `json:"today"`
	WindowDays   int           `json:"windowDays"`
	DailyBudget  float64       `json:"dailyBudget"`
	MaxRiskPct   float64       `json:"maxRiskPct"`
	Days         []Day         `json:"days"`
	Logs         []Log         `json:"logs"`
	DoneDates    []string      `json:"doneDates"`
	Transactions []Transaction `json:"transactions"`
	Accounts     []Account     `json:"accounts"`
	Topics       []Topic       `json:"topics"`
	Courses      []Course      `json:"courses"`
	Tracks       []Track       `json:"tracks"`
}

// Metrics are the raw aggregates behind the scores.
type Metrics struct {
	WindowDays          int      `json:"windowDays"`
	ActiveDays          int      `json:"activeDays"`
	Consistency         float64  `json:"consistency"`
	MinimumHitRate      *float64 `json:"minimumHitRate"`
	MinimumDays         int      `json:"minimumDays"`
	Reviews             int      `json:"reviews"`
	ReviewRate          float64  `json:"reviewRate"`
	AvgEnergy           *float64 `json:"avgEnergy"`
	LowEnergyStreak     int      `json:"lowEnergyStreak"`
	LateLogs            int      `json:"lateLogs"`
	TotalExpense        float64  `json:"totalExpense"`
	AvgDailySpend       float64  `json:"avgDailySpend"`
	SpendDays           int      `json:"spendDays"`
	DaysOverBudget      int      `json:"daysOverBudget"`
	DaysOver100k        int      `json:"daysOver100k"`
	LeakTotal           float64  `json:"leakTotal"`
	LeakCount           int      `json:"leakCount"`
	LeakShare           float64  `json:"leakShare"`
	TopLeakCategory     *string  `json:"topLeakCategory"`
	LowEnergySpendRatio *float64 `json:"lowEnergySpendRatio"`
	Assets              float64  `json:"assets"`
	RiskValue           float64  `json:"riskValue"`
	RiskShare           float64  `json:"riskShare"`
	RiskInflow          float64  `json:"riskInflow"`
	Topics              int      `json:"topics"`
	AvgConfidence       *float64 `json:"avgConfidence"`
	StaleTopics         int      `json:"staleTopics"`
	AbandonedCourses    []string `json:"abandonedCourses"`
	StaleTracks         []string `json:"staleTracks"`
}

// Scores are 0–100 per pillar; nil means "not enough data".
type Scores struct {
	Overall   *int `json:"overall"`
	Activity  *int `json:"activity"`
	Knowledge *int `json:"knowledge"`
	Cashflow  *int `json:"cashflow"`
	Wellbeing *int `json:"wellbeing"`
}

// Flag is a red flag; Params feed the client's localized message templates.
type Flag struct {
	ID       string         `json:"id"`
	Severity string         `json:"severity"` // info | warn | critical
	Pillar   string         `json:"pillar"`   // activity | knowledge | cashflow | wellbeing
	Params   map[string]any `json:"params"`
}

// Result is the /api/audit response.
type Result struct {
	Version int     `json:"version"`
	Metrics Metrics `json:"metrics"`
	Scores  Scores  `json:"scores"`
	Flags   []Flag  `json:"flags"`
}

// Staleness thresholds in days (shared with the TypeScript engine).
const (
	StaleTrackDays  = 7
	StaleTopicDays  = 14
	StaleCourseDays = 14
)

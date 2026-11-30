/* Collection names (relative to users/{uid}). The ENG.MD spec names — activity_logs,
 * daily_reviews, knowledge_nodes, finance_ledger, ai_chats — are kept as per-user
 * sub-collections so a single security rule isolates every user's data. */
export const COL = {
  meta: "meta",
  tracks: "tracks",
  logs: "activity_logs",
  tasks: "tasks",
  days: "daily_reviews",
  topics: "knowledge_nodes",
  courses: "courses",
  studySessions: "study_sessions",
  caseStudies: "case_studies",
  accounts: "accounts",
  transactions: "finance_ledger",
  goals: "goals",
  chats: "ai_chats",
} as const;

export const messagesPath = (chatId: string) => `${COL.chats}/${chatId}/messages`;

# ROLE & OBJECTIVE
Act as a Principal Full-Stack Architect, Creative Frontend Developer (WebGL/3D Motion), and AI Systems Engineer. Build **"REFRACT"** (formerly Commit)—a modern, traceable **Personal Life Operating System & AI Auditor** web application designed to eliminate lack of clarity, track cross-domain knowledge, manage cashflow/crypto-trading discipline, and prevent user burnout.

# TECH STACK & ARCHITECTURE
1. **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Lenis (buttery-smooth scrolling), and React Three Fiber / Three.js (or lightweight interactive SVG/Canvas 3D shaders) for landing page motion.
2. **Backend:** Next.js API Routes + **Go (Golang) Serverless Functions** (`/api/audit.go`, `/api/metrics.go`) deployed natively on Vercel Free Tier for high-performance data aggregation and audit scoring.
3. **Database & Auth (Free Tier):** Firebase Auth (Google OAuth + Email/Username login) & Cloud Firestore (collections: `users`, `activity_logs`, `daily_reviews`, `knowledge_nodes`, `finance_ledger`, `ai_chats`).
4. **AI Integration & MCP-Style Tool Calling:**
   - Dual-provider toggle: **Local LLM (`qwen3.5:7b` via Ollama endpoint)** and **Cloud LLM (`gemini-3.1-flash-lite` API)**.
   - Implement **MCP-like structured function/tool calling** so the AI Agent can read/write directly to Firestore collections (e.g., `fetchRecentLogs()`, `createTodoTask()`, `auditCashflow()`, `updateKnowledgeNode()`, `flagBurnoutRisk()`).
5. **Localization & Theme:** Full support for **Dark Mode / Light Mode** and **Bilingual Toggle (`ID` Bahasa Indonesia / `EN` English)**.

# MANDATORY AGENT GENERATION RULES
During development, you MUST continuously create and maintain two markdown files in the root repository:
1. `AUDIT-AGENT-ACTIVITY.MD`: Log every architectural decision, file created/modified, database schema update, and verification step you perform.
2. `CONVERSATION-HISTORY.MD`: Summarize every prompt session, user requirement change, and next milestone for strict project traceability.

# UI/UX & LANDING PAGE DESIGN SPECIFICATION
1. **Default Landing Page (Single-Page Scrollytelling + Integrated Auth):**
   - **Aesthetic & Motion:** Combine the calm, rounded framed-canvas smoothness of *Bloom* with a dark/light adaptive **3D Interactive Laser-Bounce & Orbital Core** aesthetic.
   - **Hero & 3D Interactive Concept:** A 3D isometric monolith grid where a glowing amber/violet laser beam bounces from block to block (*Activity* $\rightarrow$ *Knowledge* $\rightarrow$ *Cashflow* $\rightarrow$ *Audit Insight*) synchronized with scroll progress, plus an interactive orbital hub showing connected life pillars.
   - **Simplicity First:** Despite rich 3D visuals on the landing page, the inner dashboard must be ultra-intuitive, clean, and zero-friction for daily use.
   - **Bottom Section — Integrated Auth:** At the very bottom of the landing page, embed a sleek, unified **Login / Register Card** supporting **Continue with Google (Gmail)** and **Username/Email + Password**.

# CORE APPLICATION MODULES (POST-LOGIN DASHBOARD)

## Module 1: Traceable Activity Log & "Bare Minimum" Engine
- **Pre-Task Setup:** Users log an activity with:
  1. *Simple Context/Background* (Why am I doing this? e.g., Thesis Chapter 3, Work API Refactor, VintecLearning Cybersecurity module).
  2. *Target Outcome* (What does done look like?).
  3. *Bare Minimum / Definition of Done* (The strict non-negotiable threshold to prevent perfectionism paralysis).
- **Post-Task Reflection:** What was actually executed, blockers encountered, unique events, and improvements.
- **Mandatory End-of-Day Reality vs. Planning Review:** A guided daily closing ritual comparing *Planned vs. Reality*, tracking internal energy levels (to detect *autopilot/burnout* mode), and auto-generating tomorrow's prioritized To-Do list (including guilt-free rewards like coffee/gym/Mobile Legends only after hitting bare minimums).

## Module 2: Generic & Technical Knowledge Auditor
- Designed for **real-world problem-based mastery** (not generic algorithm grinding) across any domain:
  - **Tech Tracks:** Fullstack Engineering, System Design, AI/ML (e.g., Transformer architecture & practical deployment), Cybersecurity (syncing progress with external courses like VintecLearning).
  - **General Tracks:** Finance/Accounting, Economics, History, Math, Physics, Biology, Health/Sports.
- **Features:** Skill tree / node tracker where each topic has a *Confidence Score (1-100)*, *Real-World Case Study Log* (what real problem did I solve with this?), and an **AI Knowledge Audit** that quizzes or challenges the user with practical scenarios to expose blind spots.

## Module 3: Cashflow, Discipline & 5B Target Ledger
- Built to build disciplined money management habits from small capital toward a long-term **5 Billion IDR (5M) target**:
  - **Daily Leak Detector:** Highlights micro-spending leaks (e.g., >100k IDR/day on coffee/50k meals) vs intentional needs.
  - **Portfolio & Capital Tracker:** Tracks liquid cash (e.g., 7M IDR) separately from high-risk/investment allocations (e.g., Binance: 3M IDR split into 1M BTC + 2M USDT) with strict risk-management rules and FOMO warnings.
  - **Cross-Pillar Audit:** Correlates high impulse spending with low-energy/autopilot days.

## Module 4: AI Coach & Auditor ("The Sharp Bro-Mentor")
- **System Prompt / Persona:** Program the AI to speak like a sharp, honest, casual-technical Indonesian/English mentor (*gue-lu* / *bro* tone when in ID mode). It understands the user is ambitious, perfectionist, a risk-taker, hates boring theory, and needs external structure when internal energy hits zero.
- **Capabilities:**
  - Proactively critiques uncompleted plans, leaks in daily spending, or abandoned courses.
  - Generates concrete, real-world coding/security/finance tasks.
  - Enforces rest when consecutive logs show low energy / autopilot patterns.

# EXECUTION STEPS
Start by initializing the Next.js + TypeScript + Tailwind + Go API folder structure, setting up Firebase config templates, creating `AUDIT-AGENT-ACTIVITY.MD` and `CONVERSATION-HISTORY.MD`, and building the Landing Page (with 3D laser-bounce canvas + bottom Auth) first.

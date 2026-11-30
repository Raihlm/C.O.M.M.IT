# REFRACT

**Personal Life Operating System & AI Auditor.** Catat apa yang dikerjakan, review plan vs kenyataan tiap malam, audit pengetahuan & arus kas, dan ngobrol dengan AI coach ("The Sharp Bro-Mentor") yang bisa membaca serta menulis datamu sendiri.

Spesifikasi lengkap ada di [ENG.MD](ENG.MD). Jejak kerja agent ada di [AUDIT-AGENT-ACTIVITY.MD](AUDIT-AGENT-ACTIVITY.MD) dan [CONVERSATION-HISTORY.MD](CONVERSATION-HISTORY.MD).

## Stack

| Lapisan | Teknologi |
| --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript |
| Styling & motion | Tailwind CSS 4, Motion (Framer Motion), Lenis, React Three Fiber + postprocessing |
| Backend | Route handler Next.js (`/llm/gemini`) + fungsi serverless Go (`/api/audit`, `/api/metrics`) |
| Auth & DB | Firebase Auth (Google + username/email) & Cloud Firestore — atau **mode lokal** (localStorage) |
| AI | Gemini `gemini-3.1-flash-lite` (lewat server) atau Qwen di Ollama (langsung dari browser), dengan tool calling gaya MCP |

## Menjalankan di lokal

Butuh Node.js 20+.

```bash
npm install
npm run dev          # http://localhost:3000
```

Tanpa konfigurasi apa pun aplikasi berjalan dalam **mode lokal**: akun (username + password, di-hash SHA-256 dengan salt) dan semua data disimpan di localStorage browser itu saja. Cocok untuk mencoba; login Google butuh Firebase.

Perintah lain: `npm run build`, `npm run start`, `npm run lint`, `npx tsc --noEmit`.

## Firebase (Auth + Firestore)

1. Buat project di [Firebase Console](https://console.firebase.google.com/).
2. **Authentication → Sign-in method**: aktifkan **Google** dan **Email/Password**. Login username memakai email sintetis `{username}@users.refract.invalid`, jadi Email/Password wajib aktif.
3. **Firestore Database**: buat database (mode production).
4. **Project settings → Your apps → Web app**: salin config ke `.env.local` (template: [.env.example](.env.example)).
5. Deploy rules (file [firestore.rules](firestore.rules) dan [firebase.json](firebase.json) sudah ada):
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules --project <project-id>
   ```
6. Setelah deploy ke Vercel, tambahkan domainnya di **Authentication → Settings → Authorized domains**.

### Struktur data

Semua data user ada di bawah `users/{uid}/…` (rules hanya mengizinkan pemiliknya). Nama collection ada di [src/lib/data/collections.ts](src/lib/data/collections.ts):

| Collection | Isi |
| --- | --- |
| `meta/profile` | profil, preferensi, budget harian, batas aset high-risk, memori AI |
| `activity_logs` | log aktivitas (konteks, target, target minimal, hasil, hambatan, energi) |
| `daily_reviews` | review malam per tanggal (plan vs kenyataan, energi & mood, menang/hambatan, jatah reward) |
| `tasks` | to-do per hari, termasuk penanda target minimal / carried / dropped |
| `tracks` | jalur kerja (Kerjaan, Skripsi, Cybersecurity, …) |
| `knowledge_nodes` | node skill tree dengan confidence 0–100 dan parent |
| `courses`, `study_sessions`, `case_studies` | kursus eksternal, sesi belajar, log case dunia nyata |
| `accounts`, `finance_ledger`, `goals` | rekening/aset/utang, transaksi, target (mis. 5 M) |
| `ai_chats/{id}/messages` | percakapan dengan AI coach |

## AI

**Gemini (cloud).** Isi `GEMINI_API_KEY` di `.env.local` (kunci hanya dipakai di server). Browser memanggil `/llm/gemini`; kalau Firebase aktif, route ini memverifikasi Firebase ID token dulu. Model default bisa diganti di **Pengaturan → AI**.

**Ollama (lokal).** Browser memanggil Ollama langsung (default `http://localhost:11434`).

```bash
ollama pull <model-qwen>      # tag sesuai yang tersedia, cek dengan: ollama list
```

Lalu pilih model dan engine di **Pengaturan → AI** (ada tombol *Tes koneksi*).

- Error `llama-server binary not found` berarti instalasi Ollama rusak: install ulang / update Ollama.
- Kalau aplikasi dibuka dari domain sungguhan (bukan localhost), jalankan Ollama dengan `OLLAMA_ORIGINS=https://domain-kamu.vercel.app` agar CORS lolos. Browser mungkin juga meminta izin akses jaringan lokal.

**Tools gaya MCP.** Agent memanggil tool yang membaca/menulis data user, antara lain `getOverview`, `fetchRecentLogs`, `createTodoTasks`, `auditCashflow`, `updateKnowledgeNode`, `flagBurnoutRisk`, `runAudit`, `saveDayReview` ([src/lib/ai/tools.ts](src/lib/ai/tools.ts)). Tool dijalankan di browser dengan sesi user, jadi tunduk pada rules Firestore yang sama.

## Mesin audit (Go + fallback TypeScript)

Skor 0–100 per pilar (Aktivitas, Knowledge, Arus kas, Energi) dan flag (burnout, target minimal melorot, kebocoran belanja, alokasi high-risk/FOMO, kursus terbengkalai, dst.) dihitung oleh:

- [internal/audit](internal/audit) — implementasi Go, dipakai fungsi Vercel [api/audit.go](api/audit.go) dan [api/metrics.go](api/metrics.go).
- [src/lib/audit/engine.ts](src/lib/audit/engine.ts) — implementasi TypeScript dengan aturan yang sama, dipakai otomatis kalau `/api/audit` tidak tersedia (mis. saat `next dev`). UI menampilkan chip *Mesin Go* / *Mesin lokal*.

Kesetaraan keduanya dijaga oleh fixture bersama: [internal/audit/testdata/expected.json](internal/audit/testdata/expected.json) dihasilkan mesin TypeScript dari `input.json`, lalu dicek oleh test Go.

```bash
go test ./internal/audit/...

# Menjalankan fungsi Go saat development:
go run ./tools/devserver                                   # http://localhost:8787
AUDIT_DEV_URL=http://localhost:8787 npm run dev            # bash
$env:AUDIT_DEV_URL="http://localhost:8787"; npm run dev    # PowerShell
```

Kalau aturan audit diubah, ubah **kedua** implementasi dan buat ulang `expected.json` dari mesin TypeScript.

## Deploy ke Vercel

1. Import repo ke Vercel (framework: Next.js).
2. Isi environment variables: semua `NEXT_PUBLIC_FIREBASE_*`, `GEMINI_API_KEY`, opsional `GEMINI_MODEL`.
3. File `api/*.go` otomatis jadi fungsi Go ([runtime Go Vercel](https://vercel.com/docs/functions/runtimes/go) masih berstatus Beta); `go.mod` ada di root.
4. Folder `/api` sengaja hanya untuk Go. Proxy Gemini milik Next.js ada di `/llm/gemini`, karena ada laporan route API Next.js tidak jalan kalau berbagi `/api` dengan fungsi Go ([thread komunitas Vercel](https://community.vercel.com/t/next-js-api-routes-do-not-work-when-go-function-is-present/8131)).
5. Kalau fungsi Go gagal di-deploy, aplikasi tetap berjalan dengan mesin audit TypeScript.

## Struktur folder

```
api/                    fungsi serverless Go (Vercel)
internal/audit/         mesin audit Go + test paritas
tools/devserver/        server lokal untuk fungsi Go
src/app/                landing (/), halaman app di (app)/, proxy Gemini di llm/gemini
src/components/landing/ hero 3D laser-bounce (R3F), section, kartu auth
src/components/features/ dashboard (Orbit Hub), today, progress, knowledge, finance, coach, settings
src/lib/ai/             agent loop, provider (Gemini/Ollama), tools, persona
src/lib/audit/          mesin audit TS, perakit input, runner (Go → fallback lokal)
src/lib/data/           DataStore: Firestore atau localStorage, nama collection
src/lib/domain/         logika domain (finance, knowledge, progress, data awal)
src/lib/i18n/           kamus EN / ID
```

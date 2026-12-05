# AUDIT AGENT ACTIVITY

Log setiap keputusan arsitektur, file yang dibuat/diubah, perubahan skema database, dan langkah verifikasi yang dilakukan agent (wajib menurut `ENG.MD` → *Mandatory Agent Generation Rules*).

---

## 2026-11-29 — Sesi 1: analisis requirement & membangun dari nol (C.O.M.M.IT)

### Analisis
- Membaca `REQUIREMENT.MD` (latar belakang, deskripsi project, desain, generation rules).
- Isi folder saat itu hanya `REQUIREMENT.MD` (riwayat git berisi project Vite + React lama) → project dimulai dari nol sesuai permintaan user.
- Membuat `AUDIT-AGENT-ACTIVITY.MD` dan `CONVERSATION-HISTORY.MD` sesuai generation rules.
- Mengajukan klarifikasi; user memilih dashboard **Orbit Hub 3D** dan aksen **Molten Orange** (tanpa pink, netral).

### Keputusan arsitektur
- **Next.js 16.4 (App Router, Turbopack)** dengan `cacheComponents` + `partialPrefetching`. Halaman app memakai `export const instant = false` (tanpa ini dev server melempar error *dropped segment / instant navigation*).
- **Tailwind CSS 4**: token warna di `@theme inline`, dark/light lewat `@custom-variant dark`, base style di `@layer base`. Aksen `--accent #ff6a1a` di atas netral hangat; font Geist, Geist Mono, Instrument Serif.
- **Data layer `DataStore`** dengan dua implementasi: `FirestoreStore` (`users/{uid}/…`, cache persisten multi-tab) dan `LocalStore` (localStorage). Tanpa env Firebase, app otomatis berjalan di **mode lokal**. `LiveQuery` berbasis `useSyncExternalStore` dengan cache ber-refcount.
- **Auth adapter**: Firebase (Google popup; username → email sintetis) dan lokal (password SHA-256 + salt).
- **AI**: agent loop netral-provider (maks. 6 langkah), tool dieksekusi di client. Gemini lewat route server (stream NDJSON, verifikasi Firebase ID token dengan `jose` JWKS, `thoughtSignature` dipertahankan); Ollama dipanggil langsung dari browser (`think:false` retry, `num_ctx 8192`, `<think>` dibuang).
- **i18n** kamus bertipe EN/ID (`id: Dict` memaksa kunci lengkap); tema & bahasa diterapkan oleh script inline sebelum paint.
- **Dashboard Orbit Hub 3D**: kubus CSS 3D di tengah, pilar mengorbit, ringkasan detail per pilar di panel samping.
- **Dataviz**: palet tervalidasi, satu angka utama per view, meter, ranked bars, kolom over-budget diberi aksen, tooltip + tampilan tabel.

### File utama yang dibuat
- `src/app/` — landing `page.tsx`, `layout.tsx`, `globals.css`, grup `(app)/` (dashboard, today, progress, knowledge, finance, coach, settings), route Gemini.
- `src/components/` — `landing/*` (hero 3D, section, kartu auth), `orbit/orbit-hub.tsx`, `brand/*`, `features/*` (dashboard, today + review wizard, progress + heatmap, knowledge, finance + chart, coach + markdown, settings), `providers/*`, `ui/*`.
- `src/lib/` — `types.ts`, `utils.ts`, `prefs.ts`, `hooks.ts`, `use-form.ts`, `use-domain.ts`, `data/*`, `auth/*`, `firebase/client.ts`, `domain/*` (finance, knowledge, progress, starter), `ai/*` (agent, providers, tools, persona, use-ai), `i18n/*`.

### Verifikasi
- Alur penuh di mode lokal (Edge headless via playwright-core): register, setup awal, semua halaman, review wizard, transaksi dengan parsing "25rb", chart + tooltip + tabel, light mode, mobile 390px tanpa overflow horizontal.
- Agent loop end-to-end dengan mock Ollama: tool call membuat task, markdown dirender, `<think>` dibuang.
- `next build` lulus; smoke test build produksi.

### Bug yang ditemukan & diperbaiki
- Floating nav hilang → scroll via `useSyncExternalStore` dan dipindah keluar dari stacking context hero.
- Teks kubus tercermin → label di layer terpisah dengan `backface-visibility: hidden`.
- Coach memakai Gemini walau Ollama dipilih (state dibuat sebelum profil termuat) → pola *override* (`override ?? thread ?? profile`); pola sama dipakai untuk input budget.
- Review "pindahkan task" merusak kejujuran plan-vs-reality → task asli ditandai `carried`/`dropped`, salinannya dibuat untuk besok.
- Outline fokus textarea & `--shadow-card` yang mereferensikan dirinya sendiri → base style ke `@layer base`, token diganti `--card-shadow`.
- Overflow horizontal di mobile → `grid-cols-1` / `min-w-0` di grid & kartu.
- Glow kubus bergeser → keyframes hanya `scale`; Turbopack menyajikan CSS basi → dev server di-restart.
- Error ESLint react-hooks (`Date.now()` saat render, mutasi nilai `useMemo` di `useFrame`) → dipindah ke ref, "now" deterministik di akhir hari.

---

## 2026-11-29 → 2026-11-30 — Sesi 2: migrasi ke spesifikasi `ENG.MD` (REFRACT)

### Keputusan arsitektur
1. **Rebrand C.O.M.M.IT → REFRACT**: copy EN/ID, logo prisma (sinar masuk, keluar amber + violet), metadata, nama package `refract`, prefix storage `refract:`, domain email sintetis `users.refract.invalid`, key `refract-theme`/`refract-locale`.
2. **Nama collection Firestore sesuai spec** lewat satu sumber `src/lib/data/collections.ts` (`COL`): `activity_logs`, `daily_reviews`, `knowledge_nodes`, `finance_ledger`, `ai_chats` (+ subcollection `messages`), ditambah `meta`, `tasks`, `tracks`, `courses`, `study_sessions`, `case_studies`, `accounts`, `goals`. Semua string literal di komponen/lib diganti `COL.*`. Collection `users` dari spec diwujudkan sebagai root `users/{uid}/…`.
3. **Fungsi serverless Go** untuk Vercel:
   - `api/audit.go` & `api/metrics.go` (`package handler`) → logika di `internal/audit` (`types.go`, `engine.go`, `http.go`).
   - `http.go`: hanya POST (405 selain itu), body maks. 1 MiB, validasi `today` (400), `windowDays` maks. 90, respons JSON `no-store`.
   - `tools/devserver/main.go` (port 8787) + rewrite `/api/*` → `AUDIT_DEV_URL` di `next.config.ts` saat development.
   - `go.mod` (`module refract`, `go 1.24`).
4. **Mesin audit TypeScript** (`src/lib/audit/*`) dengan aturan identik sebagai referensi + fallback: `engine.ts` (metrics → scores → flags), `input.ts` (merakit input dari store; window 14 hari, histori 60 hari; *want* = kopi/hiburan/belanja; akun risiko = crypto/investasi), `run.ts` (coba `/api/audit` dengan timeout 4 detik; 404/405 → pakai mesin lokal selama sesi; cache 8 hasil), `use-audit.ts` (hook + format flag ber-i18n).
   - Paritas dijaga fixture `internal/audit/testdata/{input,expected}.json`; `expected.json` dihasilkan mesin TS. Go memakai pembulatan gaya JS (`jsRound`) dan urutan flag tetap.
5. **Route Gemini dipindah** `src/app/api/ai/gemini` → `src/app/llm/gemini`, supaya `/api` khusus fungsi Go (ada laporan route API Next.js tidak jalan bila berbagi `/api` dengan fungsi Go di Vercel).
6. **Tool AI gaya MCP diganti nama sesuai spec** (17 tool): `getOverview`, `listTasks`, `createTodoTasks`, `updateTask`, `fetchRecentLogs`, `createLog`, `listTracks`, `updateTrack`, `getFinanceSummary`, `auditCashflow`, `addTransaction`, `listKnowledge`, `updateKnowledgeNode`, `saveDayReview`, `flagBurnoutRisk`, `runAudit`, `remember`.
7. **Persona "The Sharp Bro-Mentor"** (gue/lu) jadi default, dengan aturan burnout (paksa istirahat), kebocoran belanja, dan FOMO di system prompt. Persona: `bro`, `coach`, `mentor`, `analyst` — satu daftar `PERSONAS` di `src/lib/types.ts`.
8. **Landing scrollytelling**: Lenis (`ReactLenis root`, anchors, menghormati reduced-motion); hero 340vh sticky dengan kota monolit isometrik (InstancedMesh), 4 pilar (Aktivitas → Knowledge → Arus kas → Insight audit), laser amber→violet (shader GLSL) yang memantul mengikuti scroll, keyframe kamera, caption + story rail, blok bisa diklik untuk menyala. Label pilar adalah elemen DOM yang diproyeksikan manual (menggantikan drei `Html` yang memicu error *"Attempted to synchronously unmount a root"*).
9. **Modul sesuai spec**:
   - Dashboard: node Audit di orbit, banner burnout, panel *Insight audit* (skor keseluruhan, meter per pilar, sinyal mentah, daftar flag, tombol "Bahas dengan Bro-Mentor").
   - Knowledge Auditor: skill tree (parent/child, tanpa siklus), **Confidence Score 0–100** dengan band, keyakinan per domain, kartu AI knowledge audit, log case dunia nyata yang tertaut ke node.
   - Cashflow: **Daily Leak Detector**, **pembagian modal likuid vs high-risk** terhadap batas user + peringatan FOMO + aturan risiko, intent *need/want* per transaksi, insight lintas pilar (belanja saat energi rendah).
   - Settings: batas aset high-risk (`maxRiskPct`).

### Perubahan skema data
- `Topic`: `confidence` (0–100) menggantikan `level` (tetap dibaca sebagai fallback), `parentId` untuk skill tree.
- `Course.lastProgressAt`, `CaseStudy.topicId`, `Transaction.intent` (`need` | `want`), `Task.carried` / `Task.dropped`.
- `Profile.maxRiskPct` (default 20), `persona` default `bro`; profil lama dengan persona yang sudah tidak ada dinormalkan ke `bro` saat dibaca.
- `firestore.rules`: hanya pemilik yang boleh baca/tulis `users/{uid}/**`; `firebase.json` menunjuk ke rules tersebut.

### File dibuat
`api/audit.go`, `api/metrics.go`, `internal/audit/{types,engine,http,engine_test}.go`, `internal/audit/testdata/{input,expected}.json`, `tools/devserver/main.go`, `go.mod`, `firebase.json`, `firestore.rules`, `.env.example`, `src/lib/audit/{types,engine,input,run,use-audit}.ts`, `src/lib/data/collections.ts`, `src/components/features/finance/finance-cards.tsx`, `src/components/landing/smooth-scroll.tsx`, `README.md`.

### File diubah (utama)
`next.config.ts`, `package.json`, `src/app/{layout,page}.tsx`, `src/app/globals.css` (token `--violet`), `src/components/brand/{logo,cube}.tsx`, `src/components/orbit/orbit-hub.tsx`, `src/components/landing/{hero,hero-scene,landing-nav,sections}.tsx`, `src/components/features/dashboard/dashboard-view.tsx`, `src/components/features/knowledge/{knowledge-view,knowledge-editors,study-editor}.tsx`, `src/components/features/finance/{finance-view,tx-editor}.tsx`, `src/components/features/{today,progress,coach,settings}/*`, `src/components/providers/data-provider.tsx`, `src/lib/ai/*`, `src/lib/auth/adapters.ts`, `src/lib/data/{defaults,local-store}.ts`, `src/lib/domain/{knowledge,starter}.ts`, `src/lib/i18n/{en,id}.ts`, `src/lib/{prefs,types,use-domain}.ts`.

### Dependensi
- Ditambah: `lenis`.
- Dihapus: `@react-three/drei` (tidak dipakai lagi setelah label DOM).

### Verifikasi
- `npx tsc --noEmit` ✅ · `npx eslint src` ✅ · `npx next build` ✅ (12 halaman statis + route dinamis `/llm/gemini`).
- Mesin audit TS vs fixture: **paritas OK**; nilai dicek manual (overall 29; activity 47; knowledge 24; cashflow 40; wellbeing 6; 11 flag).
- Aturan baru "hari ini belum di-review tidak dihitung gagal": dicek di TS (terbuka → 1 hari, 100%; sudah review → 2 hari, 50%) dan ditambahkan test Go `TestOpenTodayIsNotAMiss` dengan angka yang sama.
- **Go belum dikompilasi/dijalankan di mesin ini**: unduhan toolchain Go ditolak oleh sistem izin environment agent. `go test ./internal/audit/...` harus dijalankan user (lihat README).
- Screenshot UI (Edge headless): hero landing di beberapa posisi scroll (desktop 1440 & mobile 390, tanpa overflow horizontal), dashboard + panel audit, skill tree, kartu kebocoran & pembagian modal, coach, settings.
- Agent coach end-to-end dengan mock Ollama: `getOverview` → `flagBurnoutRisk` (risk `high`, streak energi rendah 3) → `createTodoTasks` (2 task untuk besok, `source: ai`) → jawaban markdown persona Bro-Mentor.
- 404 `/api/audit` saat `next dev` memang diharapkan (fungsi Go tidak ada di dev) → app memakai mesin lokal, chip "Mesin lokal".

### Bug yang ditemukan & diperbaiki saat verifikasi
- **Halaman Settings crash** (`Cannot read properties of undefined (reading 'name')`): daftar persona masih memuat id lama `bestie`, tersembunyi oleh cast `as Persona[]` → satu konstanta `PERSONAS` + normalisasi persona lama di profil.
- Target minimal hari ini terhitung 0% sejak pagi → hari ini baru dihitung setelah review (TS + Go).
- Header domain skill tree muncul dua kali (Cybersecurity) → root dikelompokkan per domain (urutan sama dengan `domainStats`), header dibandingkan dengan root sebelumnya; konektor anak jadi siku.
- Warna pembagian modal bentrok dengan chart alokasi aset (oranye = high-risk vs oranye = rekening utama) → diganti satu gauge ambang (isi = porsi high-risk, garis = batas user).
- Pill orbit aktif transparan sehingga garis orbit menembus label → latar opak.
- Garis horizon keras di hero: three.js mengurutkan mesh opak berdasarkan material sebelum kedalaman, jadi tanah menimpa langit sampai tepi jauhnya → langit `renderOrder={1}` + memudar ke warna fog (linear) di horizon.
- Label pilar terpotong di tepi layar mobile → posisi dijepit di dalam frame.
- Panel audit kosong di bawah → ditambah baris "sinyal" (angka mentah di balik skor) + fade untuk daftar flag yang panjang.

### Keterbatasan yang diketahui
- Fungsi Go belum pernah dikompilasi di sini (lihat atas).
- Ollama di mesin user error `llama-server binary not found` → perlu install ulang Ollama (di luar kode project).
- Mode cloud butuh `.env.local` (Firebase + `GEMINI_API_KEY`) dan deploy rules Firestore.

---

## 2026-12-05 — Sesi 3: backend full TypeScript (Go dihapus)

### Keputusan arsitektur
- Atas permintaan user, **seluruh backend Go dihapus**; backend sekarang hanya route handler Next.js (TypeScript), jalan sebagai serverless function biasa di Vercel. Ini juga menghilangkan ketergantungan pada runtime Go Vercel (Beta) dan konflik `/api` Next.js vs Go.
- `/api/audit` (hasil lengkap) dan `/api/metrics` (metrics saja) memakai mesin yang sama dengan fallback browser (`src/lib/audit/engine.ts`) → satu sumber aturan, tidak perlu lagi fixture paritas.
- Validasi request dipindah dari `internal/audit/http.go` ke `src/lib/audit/http.ts`: hanya POST (Next.js otomatis 405 untuk method lain), body maks. 1 MiB (413), `today` wajib tanggal valid `YYYY-MM-DD` (400), `windowDays` dijepit 0–90, array yang hilang dinormalkan jadi `[]`, header `Cache-Control: no-store`.
- Runner (`src/lib/audit/run.ts`): selalu coba server dulu (timeout 4 detik), fallback ke browser kalau gagal. Label engine `go` → `server` ("Mesin server" / "Server engine").
- Proxy Gemini kembali ke `/api/ai/gemini` (alasan memindahkannya ke `/llm` sudah tidak ada).

### File
- Dibuat: `src/lib/audit/http.ts`, `src/app/api/audit/route.ts`, `src/app/api/metrics/route.ts`.
- Dipindah: `src/app/llm/gemini/route.ts` → `src/app/api/ai/gemini/route.ts`.
- Dihapus: `api/audit.go`, `api/metrics.go`, `internal/audit/**` (engine, http, types, test, testdata), `tools/devserver/main.go`, `go.mod`.
- Diubah: `src/lib/audit/{run,engine,types,use-audit}.ts` (komentar + label engine), `src/lib/ai/{providers,tools}.ts`, `src/components/features/dashboard/dashboard-view.tsx`, `src/lib/i18n/{en,id}.ts`, `next.config.ts` (rewrite `AUDIT_DEV_URL` dihapus), `README.md`.

### Verifikasi
- `npx tsc --noEmit` ✅ · `npx eslint src next.config.ts` ✅ · `npx next build` ✅ (route: `/api/ai/gemini`, `/api/audit`, `/api/metrics` dinamis + 10 halaman statis).
- Smoke test `curl` di dev server: `POST /api/audit` 200 (hasil lengkap), `POST /api/metrics` 200, tanggal invalid → 400, `GET /api/audit` → 405, `POST /api/ai/gemini` tanpa key → 503.
- Dashboard (Edge headless): panel audit menampilkan chip **"Mesin server"**, hanya 3 request audit (tidak ada request storm).
- Insiden dev: setelah `next build` + menghapus `.next/dev/types` di antara sesi, dev server lama memicu **loop full-reload** (31 reload / 6 detik, `ERR_INSUFFICIENT_RESOURCES`). Penyebabnya cache dev basi, bukan kode: hapus `.next` + restart dev → 1 load normal.

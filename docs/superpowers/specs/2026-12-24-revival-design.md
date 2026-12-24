# AI Rehberim revival: design

Date: 2026-12-24. Status: approved 2026-12-25, with Ali's test definitions and git decision added.

## Why

This is a BLM9000 graduation project, and the approved proposal (`21011907_20011916.pdf`) is the whole scope. The jury wants to see that we can build such a system, not a product ready for the public. The old code covers only part of the proposal, and most of the services it relied on are gone.

## Goals

1. A student can ask about programs, scores, campuses and dorms in Turkish and get an answer that shows where it came from.
2. Every mechanism named in the proposal really runs and can be shown: MCP, RAG, agent-to-agent communication, tool calling, web search, automatic routing.
3. The personal preference list still works, using 2026 data.
4. The three tests in the proposal can be run, and produce a report with real numbers.
5. Two commands start everything on one laptop.

## Non-goals

- Public hosting, RunPod, Vercel, Docker.
- Tokens, plans, payment, school requests, Google login, emailed codes.
- Special-talent (özel yetenek) programs, except to say they are not covered.

## What would make this a failure

- An invented score or rank. If the data has no row, the answer says so.
- A protocol that exists only in name, such as an "MCP" that is just a function call.
- Reporting a test result that was not measured, or hiding the sample size.

## Approaches considered

- **A. New small Python backend, keep the website. Chosen by Ali.** Closest to the proposal and easy to explain and test. Cost: the backend is rewritten.
- **B. Repair `last_final3_runpod.py`.** Keeps the code, but four missing parts would go into a 7,900-line file that calls dead services when it starts.
- **C. Everything in Next.js.** One app, but the list logic is rewritten and the Python agent tools are lost.

## Decided by Ali

- Approach A.
- Accounts, chats and lists are stored in a local SQLite database.
- Tokens, plan page, payment and school request are removed.
- The old backend versions, `.history`, old screenshots and `proje_aciklama.pdf` are removed (done).

## System

```
Browser ── Next.js (:3000) ── /api/* ──> FastAPI (:8000)
                                          ├─ accounts, chats, lists ──> app.db
                                          ├─ list builder ────────────> yok.db
                                          └─ router agent
                                               │  A2A over HTTP
                              ┌────────────────┼────────────────┐
                         YÖK agent       Campus agent        Web agent
                              │ MCP            │ RAG             │ search API
                           yok.db      campus + dorm index    internet
```

All of it is one FastAPI process. The MCP server and the three agents are mounted at their own addresses (`/mcp`, `/agents/yok`, `/agents/campus`, `/agents/web`) and are called over HTTP with the official SDKs. The protocols are therefore real, but only one backend has to be started.

### Data

- `yok.db`: a one-time copy of the `2024_`, `2025_` and `2026_YOK_ATLAS_VERILERI` tables, `YOK_ATLAS_KOSULLARI` and `meslek_bolum` from Ali's other Supabase project. A script reads them with the anon key and never writes. No other table there is read, especially `users` and the institution tables.
- Import turns ranks (`31.961`) and scores (`380,51375`) into numbers and keeps the original text. Programs with no rank stay empty, never zero.
- 2026 is the default year. 2024 and 2025 are used for trends.
- Campus and dorm text comes from the existing `uni_bilgi.json` and `yurt_bilgileri.json`.
- The large 2024 atlas files stay in the website for the university browser.

### Agents

- **Router.** Chooses one or more agents, or answers greetings directly. It sends each agent its part of the question, runs them in parallel, and writes the final answer. It returns the answer, the sources and the route it took.
- **YÖK agent.** Uses MCP tools only: search programs, get one program, compare years, list departments for a career. The model never writes SQL.
- **Campus agent (RAG).** Embeds the campus and dorm text once, stores the vectors locally, and answers from the closest passages. Qdrant is no longer needed.
- **Web agent.** Used when the local data cannot answer, such as transport, city life or recent news. Its answers always include links.

If one agent fails, the others still answer and the reply says which source was unavailable.

### Preference list

Computed in code, not by the model. The existing formula is kept, for a student rank `s`:

- `Gerçekçi Tercih`: `s` to `s × 2.5/(1+s/20000)`, at most 25 rows
- `Güvenli Tercih`: from there to `s × 3.5/(1+s/30000)`, at most 30 rows

**The old formula is wrong for ranks above 30,000, and the old code does not correct it.** The first multiplier falls below 1 there, so the realistic band is empty and the "safe" band starts at programs that need a better rank than the student has. From 75,000 on, every "safe" row is out of reach: rank 100,000 gets programs ranked 41,668 to 80,769.

The new version sets a minimum width: realistic reaches at least `1.15 × s` and safe at least `1.40 × s`. Rank 100,000 then gets 100,000 to 115,000 and 115,001 to 140,000. Ranks up to about 23,000 get the same bands as before. The two minimums are our choice, not an official rule.

Career goals use `meslek_bolum` first, and the model only when nothing matches.

### Website

- `ChatDatabase` keeps its method names but calls our API instead of Supabase, so most screens change little.
- Sign-in becomes a local email and password, stored hashed, with a session cookie.
- Each answer shows small source labels (YÖK Atlas, Kampüs/Yurt, Web) and an expandable "how this was answered" view with the route.
- Removed: plan and payment pages, emailed-code pages, the Supabase packages, screenshot demo mode.
- Packages are updated within their current major versions first. Next.js 16 comes last and is dropped if it causes trouble.
- The landing page is corrected from four list categories to two.

## Tests from the proposal

Defined by Ali on 2026-12-25.

**1. Database accuracy. Target: 4,500 of 5,000 (90%).**
- 5,000 programs are picked at random from the YÖK Atlas data and kept in a fixed CSV file.
- The system is asked about them in batches and must answer in a fixed form: `Üniversite - Bölüm - Sıralama`.
- A plain SQL lookup compares each answer with the real rank.
- The 2026 table has 18,251 programs with a rank, so there are enough. University and department alone identify only about half of them, so each question also gives faculty, fee type, language and teaching type.

**2. Web accuracy. Target: 170 of 200 (85%).**
- 10 universities, 20 questions each, about dorms, campus, curriculum, fees, teaching staff and similar topics.
- The facts are collected from the internet first and stored with their links.
- Each answer records which tools were used and, for web search, the links.
- The model ends its answer with a keyword line, and code compares that keyword with the stored fact.

**3. Speed. Target: 80% at 10 users.**
- `speed = average time of a single request / time until all N simultaneous requests finish`
- Ali's example: 3 s for one user, 3.3 s for 5 users (91%) and 3.5 s for 10 users (86%). With a 3 s single request, 10 users must finish within 3.75 s.
- Requests run in parallel and must not wait for each other.

Runs can be stopped and resumed, and the number of questions is a setting. Every report states the sample size, date and model. A small run is reported as a small run.

Ordinary automated tests cover data import, MCP tools, the list formula and accounts.

## Builder's calls, open to correction

- ACP has merged into A2A, so the A2A SDK is used (approved by Ali). The report should explain this in one paragraph.
- Main model: Gemini Flash-Lite, which answered in 0.6 seconds in a quick check. The model name is a setting.
- One new git repository at the project root holds both parts, with a fresh history. Claude commits; Ali creates the GitHub repository and pushes (decided by Ali). `.env` files and the proposal PDF, which contains phone numbers, are ignored.
- `last_final3_runpod.py`, its Dockerfile, `uniler_tamami.db` and the old notes stay until the new backend replaces them, then go.

## Risks

- **Gemini limits.** The key hit a quota error on Google's built-in search. It may also be too limited for 5,000 questions, so billing or another key may be needed for the full run.
- **Web search** needs a provider key. Tavily is suggested because it is simple and returns text ready for a model.
- **Old campus and dorm text** has no date and may be outdated. Answers name it as the source.

## Order of work

1. Backend skeleton, data import, MCP server
2. YÖK agent, router and A2A, working from the command line
3. Campus agent and web agent
4. Accounts, chats and the preference list
5. Website connected, extras removed, packages updated
6. Tests, new screenshots, README and `CLAUDE.md`

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

AI Rehberim: a Turkish assistant that turns a YKS exam ranking into a university preference list and answers questions about universities. It is a graduation project shown on one laptop, not a public service. UI text, prompts and evaluation reports are in Turkish; code, comments and commits are in English.

- `egitimbackend/`: FastAPI answer service (Python 3.12, uv).
- `egitimfrontend/`: website (Next.js 16 App Router, React 19, Tailwind 4).
- `docs/superpowers/specs/2026-12-24-revival-design.md`: design, and Ali's exact definitions of the three measurements.

`21011907_20011916.pdf` is the approved proposal and defines the scope: MCP, RAG, ACP (now A2A), tool calling, multi-agent routing, web search, and accuracy and speed tests. It is git-ignored because it contains phone numbers.

Commit locally only. Ali creates the GitHub repository and pushes.

## Commands

Backend (in `egitimbackend/`):

```bash
uv run uvicorn app.main:app                          # http://127.0.0.1:8000, no auto-reload
uv run pytest                                        # 3 processes, no network
uv run pytest -n 0 tests/test_router.py -k campus    # one file or test
uv run pytest -n 0 -m live                           # calls real services
uv run python -m app.cli "soru"                      # ask the running backend
uv run python -m app.yok.importer                    # rebuild data/yok.db
uv run python -m app.campus.index                    # rebuild data/campus.npz
uv run python -m evals.web_accuracy run --parallel 3
```

Frontend (in `egitimfrontend/`): `npm run dev`, `npm run build`, `npm run lint`, `npx tsc --noEmit`. Do not run `tsc` and `build` at the same time: the build rewrites `.next/types`. There are no frontend tests, so check changes in a browser.

On another port, the backend needs `BASE_URL` (it calls its own agents over HTTP) and the website needs `BACKEND_URL`, at build time too. On Windows set `PYTHONUTF8=1` for scripts that print Turkish.

## Request flow

1. The browser only calls the website. `next.config.ts` rewrites `/api/*` to the backend, so the session cookie needs no CORS.
2. `POST /api/chat` (`app/chat_routes.py`) takes a `mode`:

| mode | Handled by |
|---|---|
| `create_list` | `lists/builder.py`, from the saved preferences; the query is ignored |
| `add_department` | `lists/builder.py`; the query is a JSON string of criteria |
| `chat_about_list` | one model call with the saved list in the prompt |
| `normal_chat` | `agents/router.py`, with the last 3 question-answer pairs |

`POST /api/ask` is the same router without an account. The CLI and the measurements use it.

3. The router model returns a `Plan`. Agents run in parallel over real HTTP A2A at `/agents/yok|campus|web`; the YÖK agent calls its tools over real HTTP MCP at `/mcp`. Keep both real, because the proposal requires the protocols.
4. A campus question with no local answer goes to the web agent once. If one agent fails, the others still answer and the reply names the missing source.

## Backend rules that are easy to break

- **Numbers come from `yok.db`, never from the model.** The model picks MCP tools and their arguments; it does not write SQL.
- A **lower** rank number is better. A program without a rank has null, never zero.
- University names are recognised in code (`app/universities.py`). Compare Turkish text with `fold()` from `app/text.py`: plain `lower()` breaks `İ` and `I`.
- List bands are computed in `lists/bands.py`. The minimum widths (15% and 40%) are deliberate, because the original formula returned unreachable programs for ranks above 30,000.
- Code selects the programs of a list; the model only orders them (`lists/order.py`, `POST /api/recommendations/sort`). A student is placed in the first program they qualify for, so the order means what they want most. An order made by hand (`custom_order`) wins over `preference_order`.
- The model is Gemini 3.8 Flash with low thinking (`config.py`); it does not support "minimal". Flash-Lite was cheaper but recommended programs a student could not reach.
- The MCP app is mounted at `/` and must stay the last mount in `main.py`.
- Local campus texts are undated. The router prompt sends numbers that change (prices, capacity, hours) to the web agent.
- Web pages are quoted as untrusted text, and links the model invents are removed.
- The YÖK Supabase project belongs to another application. Read only the tables listed in `importer.py`, and never write.
- The measurements need a paid Gemini key: the free tier allows 15 requests a minute and 500 a day, and one question needs two or more.
- Pass `verify=TLS` from `app/http.py` to every HTTP client. Without it each client loads the certificates again, which stops all other requests for about 30 ms.
- A name that is not in the data must give "not found", never a similar university or department. `similar()` in `app/text.py` is only for suggestions.
- Lists leave out reserved quotas (KKTC Uyruklu, M.T.O.K., ministry) unless the student picks that exact name.

## Frontend

- `chat/page.tsx` (about 3,400 lines) holds the whole workspace: sessions, chat, the preference form and the add-department form.
- `utils/chatDatabase.ts` is the data layer; it calls the backend through `utils/api.ts`.
- Compare Turkish text with `utils/turkish.ts`.
- The university guide (`UniversitySidebar`, `DepartmentViewer`) gets its data from `utils/universityGuide.ts`: universities and 2026 programs from `/api/universities`, and older statistics (gender, cities, high schools) from `public/data/all_json_files/`, matched by ÖSYM code. Those statistics are shown without a year, as Ali asked. The folder is about 860 MB, so leave it out of broad searches.

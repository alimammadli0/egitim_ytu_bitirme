# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

AI Rehberim (airehberim.com): a Turkish-language assistant that turns a YKS exam ranking into a university preference list and answers questions about universities. UI text, prompts, database columns and most backend comments are in Turkish.

One git repository (started 2026-12-25 with a fresh history) holds two parts:

- `egitimfrontend/`: the product. Next.js 15 App Router, React 19, Tailwind 4.
- `egitimbackend/`: the answer API. A single-file Python RunPod serverless worker, being replaced.

`21011907_20011916.pdf` is the approved graduation project proposal and defines the scope: MCP, RAG, ACP, tool calling, multi-agent routing, web search, and accuracy/speed tests.

**A rewrite is planned.** Read `docs/superpowers/specs/2026-12-24-revival-design.md` and `docs/superpowers/plans/2026-12-25-revival.md` first. The sections below describe the old code, whose external services (Supabase, OpenAI, Qdrant) no longer work.

Commit locally only. Ali creates the GitHub repository and pushes. The proposal PDF is git-ignored because it contains phone numbers.

## Commands

Frontend (run in `egitimfrontend/`):

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # also runs lint and type check; ESLint errors fail the build
npm run lint
npx tsc --noEmit   # type check only
```

Backend (run in `egitimbackend/`):

```bash
pip install -r requirements.txt    # the Dockerfile installs CPU torch first
python last_final3_runpod.py --test_input '{"input": {"user_id": "<supabase user uuid>", "query": "İTÜ bilgisayar mühendisliği sıralaması", "choice": "4"}}'
python last_final3_runpod.py --rp_serve_api    # local HTTP server
docker build -f DockerFile .       # note the non-standard file name casing
```

There are no automated tests in either project.

## Request flow

The browser calls everything directly; there are no Next.js API routes or server-side code.

1. `chat/page.tsx` → `ChatService` (`utils/chatService.ts`) writes the question to Supabase as a Q&A pair.
2. `ChatAPI` (`utils/chat.ts`) POSTs `{input: {user_id, query, choice}}` to the RunPod `runsync` endpoint.
3. `handler()` at the bottom of `last_final3_runpod.py` dispatches on `choice` and returns `{statusCode, body}`, where `body` is a JSON **string** containing `response`. The frontend parses `data.output.body`.
4. The answer is saved on the Q&A pair, then the chat page decrements the user's token count.

`ChatMode` in `chat.ts` and `choice` in `handler()` must stay in sync:

| choice | ChatMode | Backend function | Data used |
|---|---|---|---|
| `"1"` | `create_list` | `create_preference_list` | Preferences loaded from Supabase by `user_id`; the query text is ignored |
| `"2"` | `add_department` | `enhanced_sql_search_with_list` | `query` is a JSON string of criteria (shape: `supabase_search_criteria.json`) |
| `"3"` | `chat_about_list` | `chat_preference_list` | Saved list placed in a Gemini prompt; no tools |
| `"4"` | `normal_chat` | `normal_chat` → `ask_agent_question` | LangGraph ReAct agent with SQL and Qdrant tools |

## Backend

`last_final3_runpod.py` is the deployed file (the one the Dockerfile copies). `last_final3.py` is an interactive console version of the same logic with diverged code; `lastdb_alternative_*` and the `.zip` are older generations. A fix in one file does not reach the others.

- **Importing or running the module has side effects.** At module level it connects to Supabase, loads the SPLADE model, reads entities from SQLite, and calls OpenAI and Qdrant. If a Qdrant collection has a different embedding size or cannot be inspected, startup **deletes and rebuilds it** (`university_entities_hybrid`, `university_rag_enhanced2`). Changing the embedding model triggers this against whatever `QDRANT_URL` points to.
- **SQLite is the source of truth for scores and ranks.** `uniler_tamami.db` has one table, `"Türkiyedeki Bütün Üniversiteler"` (about 20,000 rows, 2024 data), with Turkish column names that need double quotes. Qdrant is a derived index for finding names and programs; numbers in answers should come from SQL.
- `Sıralama` and `Taban Puanı` are TEXT. Ranks use dots as thousand separators (`23.272`) and can be `Dolmadı` (not filled), so strip dots and cast before comparing.
- A **lower** rank number is better. List building uses two bands computed in code, not by the LLM: `Gerçekçi Tercih` from `s` to `s × 2.5/(1+s/20000)`, then `Güvenli Tercih` up to `s × 3.5/(1+s/30000)`. The landing page mentions four categories, but the backend produces only these two.
- The agent's behavior lives mostly in the very long `SQL_PREFIX` prompt, together with the query rewriting in `adjust_sql_query` and `enhance_sql_query_with_entity_matching`. Check all three when agent SQL looks wrong.
- Models: OpenAI for the agent, career-to-department matching and embeddings; Gemini for choice 3.
- Conversation memory is `InMemorySaver`. For choice 4 it lasts only as long as the worker process; for choice 3 it is recreated on every call.

## Frontend

- **Demo mode:** when `NEXT_PUBLIC_SCREENSHOT_DEMO=1` in `.env.local`, `utils/screenshotDemo.ts` replaces both Supabase and the RunPod API with canned data. It is currently on, so set it to another value and restart the dev server before testing real behavior.
- `chat/page.tsx` (about 3,500 lines) contains the whole workspace: session list, chat, the step-by-step preference form and the add-department form. Its local `UIChatMode` (`choice`/`regular`/`preference`) is separate from the API `ChatMode`.
- `utils/supabase.ts` (`ChatDatabase`) holds most data access. Tables: `profiles` (including `token_count`), `chat_sessions`, `chat_qa_pairs`, `user_sessions`. Preferences and recommendations are JSON in `user_sessions`, accessed through the RPCs `get_user_session`, `upsert_user_preferences` and `update_user_recommendations`. The schema itself is not in this repo.
- Preferences are keyed by **user id**. `egitimbackend/SUPABASE_DATA_STRUCTURES.md` is useful for the JSON shape and the old-to-new format conversion, but its `user_preferences` table keyed by chat session is outdated.
- The university browser (`UniversitySidebar`, `DepartmentViewer`, `atlasDataManager.ts`) does not use the backend. It reads static files in `public/data/`: `atlas-index.json` maps each university to one of 33 files in `all_json_files/` (about 860 MB, tracked in git), loaded on demand. Avoid broad searches through that folder. The README's instructions about `cleaned_atlas.json` are outdated.
- Payment is simulated: `payment/page.tsx` picks an outcome from the card number, and `payment/success` adds tokens from URL parameters on the client. There is no payment provider.

"""Ask the running backend from a terminal: uv run python -m app.cli "soru" """
import sys

import httpx

from app.config import settings


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) != 2:
        raise SystemExit('Usage: uv run python -m app.cli "soru"')
    try:
        response = httpx.post(f"{settings.base_url}/api/ask", json={"question": sys.argv[1]}, timeout=120)
    except httpx.ConnectError:
        raise SystemExit("The backend is not running. Start it with: uv run uvicorn app.main:app") from None
    data = response.json()
    if response.is_error:
        raise SystemExit(str(data.get("detail", data)))
    print(data["text"], "\n")
    for source in data["sources"]:
        print("Kaynak:", source["title"], source["url"] or "")
    for step in data["steps"]:
        print(f"Adım: {step['agent']} | {step['seconds']} sn | araçlar: {', '.join(step['tools']) or '-'}"
              f"{'' if step['ok'] else ' | BAŞARISIZ'}")


if __name__ == "__main__":
    main()

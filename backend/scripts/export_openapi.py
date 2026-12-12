"""Export the FastAPI OpenAPI document for the frontend type generator."""

import json
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
sys.path.insert(0, str(BACKEND_ROOT))

# Exporting the schema never touches auth, so local/CI runs do not need a .env.
os.environ.setdefault("JWT_SECRET", "openapi-export-placeholder-secret-123456")

from app.main import app  # noqa: E402


def main() -> None:
    output = (
        Path(sys.argv[1]) if len(sys.argv) > 1 else REPO_ROOT / "frontend" / "openapi.json"
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    document = json.dumps(app.openapi(), indent=2, ensure_ascii=False)
    output.write_text(document + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()

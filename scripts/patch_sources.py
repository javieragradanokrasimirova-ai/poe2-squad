"""Resolve the read-only patch-notes project independently of the working directory."""
import json
import os
from pathlib import Path


def patch_sources(root):
    info = json.loads((root / "knowledge/patch-1.0-sources.json").read_text(encoding="utf-8"))
    location = os.environ.get("POE2_NOTES_ROOT") or info["localRoot"]
    return info, (root / location).resolve()

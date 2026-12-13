"""Share what the player marks, and recent market quotes, between their own PCs.

One JSON file in a private GitHub repository, so neither PC has to be on for the
other. No character data, account name or log line is ever written there.
"""
import base64
import json
import os
import shutil
import subprocess
import time
from pathlib import Path

OWNER = "javieragradanokrasimirova-ai"
DOCUMENT = f"repos/{OWNER}/poe2-squad-estado/contents/estado.json"
EVERY = 5 * 60


def gh_path():
    fallback = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "GitHub CLI/gh.exe"
    found = shutil.which("gh") or (str(fallback) if fallback.is_file() else None)
    if not found:
        raise FileNotFoundError("gh")
    return found


def run_gh(args, stdin=None, token=None):
    env = {**os.environ, "GH_TOKEN": token} if token else None
    return subprocess.run([gh_path(), *args], input=stdin, capture_output=True, text=True, encoding="utf-8",
                          timeout=30, env=env, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def gh_request(method, body=None):
    """Return (document, sha). Uses the owner's token even if another account is active."""
    login = run_gh(["auth", "token", "--user", OWNER])
    if login.returncode:
        raise PermissionError("gh")
    args = ["api", "--method", method, DOCUMENT]
    if body is not None:
        args += ["--input", "-"]
    result = run_gh(args, None if body is None else json.dumps(body), login.stdout.strip())
    if result.returncode:
        if method == "GET" and "HTTP 404" in result.stderr:
            return {}, None
        raise OSError("github")
    if method != "GET":
        return None, None
    answer = json.loads(result.stdout)
    return json.loads(base64.b64decode(answer["content"])), answer["sha"]


def sync_once(panel, request=gh_request):
    """Pull, merge into the panel, and push back only when this PC knows something newer."""
    remote, sha = request("GET")
    panel.merge_shared(remote)
    local = panel.shared()
    merged = {
        "version": 1,
        "settings": newest(remote.get("settings"), local["settings"], "at"),
        "quotes": newest(remote.get("quotes"), local["quotes"], "observedAt"),
    }
    # Drop quotes nobody has refreshed for two days.
    limit = time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(time.time() - 48 * 3600))
    merged["quotes"] = {k: v for k, v in merged["quotes"].items() if v["observedAt"] >= limit}
    if merged == remote:
        return False
    content = base64.b64encode(json.dumps(merged, sort_keys=True, separators=(",", ":")).encode()).decode()
    request("PUT", {"message": "estado del panel", "content": content, **({"sha": sha} if sha else {})})
    return True


def newest(theirs, ours, stamp):
    result = dict(theirs) if isinstance(theirs, dict) else {}
    for key, value in ours.items():
        if key not in result or value[stamp] >= result[key][stamp]:
            result[key] = value
    return result


def follow_shared(panel, stop, interval=EVERY):
    while not stop.is_set():
        try:
            sync_once(panel)
            panel.note_sync(None)
        except Exception as exc:
            panel.note_sync("Falta iniciar sesión en GitHub" if isinstance(exc, (PermissionError, FileNotFoundError))
                            else "Sin conexión con GitHub")
        # A change made in the page travels at once; otherwise every few minutes.
        panel.changed.wait(interval)
        panel.changed.clear()
        stop.wait(2)

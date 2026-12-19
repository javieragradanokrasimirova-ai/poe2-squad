"""PoE2 Squad. Private, same-origin panel. Only level and area events from Client.txt."""
import argparse
import json
import mimetypes
import os
import re
import sys
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from local_character import MAX_CODE
from local_panel import MAX_SETTINGS, Panel

PORT = 47811
LEAGUE_START = "2026/12/11 20:00:00"
DEFAULT_LOGS = (
    r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt",
    r"C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\logs\Client.txt",
    r"C:\Program Files\Steam\steamapps\common\Path of Exile 2\logs\Client.txt",
    r"C:\Program Files\Grinding Gear Games\Path of Exile 2\logs\Client.txt",
)
STAMP = r"^(\d{4}/\d\d/\d\d \d\d:\d\d:\d\d) \d+ [0-9a-f]+ "
LEVEL_LINE = re.compile(
    STAMP + r"\[INFO Client \d+\] : (\S+) \((?:Bruja|Liche|Liche abisal|Witch|Lich|Abyssal Lich)\) "
    r"(?:es ahora nivel|is now level) (\d+)\s*$"
)
AREA_LINE = re.compile(STAMP + r'\[DEBUG Client \d+\] Generating level (\d+) area "((?:G[1-6]_|G_Endgame|Map)[A-Za-z0-9_]*)" with seed')


def local_dir():
    return Path(os.environ["LOCALAPPDATA"]) / "poe2-squad"


def log_paths():
    paths = [Path(p) for p in DEFAULT_LOGS]
    if os.name == "nt":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as key:
                steam = Path(winreg.QueryValueEx(key, "SteamPath")[0])
            locations = (steam / "steamapps/libraryfolders.vdf").read_text(encoding="utf-8")
            for path in re.findall(r'"path"\s+"([^"]+)"', locations):
                paths.append(Path(path) / "steamapps/common/Path of Exile 2/logs/Client.txt")
        except OSError:
            pass
    return list(dict.fromkeys(paths))


def game_time(stamp):
    return datetime.strptime(stamp, "%Y/%m/%d %H:%M:%S").astimezone().isoformat()


class State:
    def __init__(self, since):
        self.since = since
        self.name = None
        self.level = self.at = self.area = None
        self.available = False
        self.lock = threading.Lock()

    def select(self, name):
        self.name = name.casefold() if name else None

    def feed(self, line):
        match = LEVEL_LINE.match(line)
        if match and match[1] >= self.since and match[2].casefold() == self.name:
            level = int(match[3])
            if 1 <= level <= 100:
                with self.lock:
                    if not self.level or self.level <= level:
                        self.level, self.at = level, game_time(match[1])
            return
        match = AREA_LINE.match(line)
        if match and match[1] >= self.since:
            with self.lock:
                self.area = {"code": match[3], "level": int(match[2]), "at": game_time(match[1])}

    def snapshot(self):
        with self.lock:
            return {"available": self.available, "level": self.level, "at": self.at, "area": self.area}


def tail_start(path, since):
    size = path.stat().st_size
    window = 4 * 1024 * 1024
    stamp = re.compile(rb"\n(\d{4}/\d\d/\d\d \d\d:\d\d:\d\d) ")
    with path.open("rb") as handle:
        while window < size:
            handle.seek(size - window)
            first = stamp.search(handle.read(64 * 1024))
            if first and first[1].decode() < since:
                return size - window
            window *= 2
    return 0


def follow(paths, state, stop, interval=2.0):
    # Re-detect if Steam creates the file after the panel or rotates it.
    identity, position, pending = None, 0, b""
    while not stop.is_set():
        try:
            current = max((path for path in paths if path.is_file()), key=lambda path: path.stat().st_mtime, default=None)
            if current is None:
                raise FileNotFoundError()
            info = current.stat()
            if identity != (current, info.st_ino) or info.st_size < position:
                position, pending = tail_start(current, state.since), b""
                identity = current, info.st_ino
            if info.st_size > position:
                with current.open("rb") as handle:
                    handle.seek(position)
                    while chunk := handle.read(512 * 1024):
                        lines = (pending + chunk).split(b"\n")
                        pending = lines.pop()[:1024]
                        for raw in lines:
                            if b"Generating level " in raw or b"es ahora nivel " in raw or b"is now level " in raw:
                                state.feed(raw.decode("utf-8", "replace").rstrip("\r"))
                    position = handle.tell()
            state.available = True
        except (OSError, ValueError):
            state.available = False
        stop.wait(interval)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False

    def handle_error(self, request, client_address):
        pass  # A tab can close in the middle of a response. Never log client data.


def make_handler(panel):
    from local_tablets import TabletDesk
    tablets = TabletDesk(panel)
    # Enumerate built assets once. There is no filesystem path derived from the URL.
    allowed = {".html", ".js", ".css", ".svg", ".png", ".webp", ".woff2", ".json"}
    files = {"/" + p.relative_to(panel.dist).as_posix(): p for p in panel.dist.rglob("*")
             if p.is_file() and p.suffix in allowed and p.resolve().is_relative_to(panel.dist.resolve())}
    files["/"] = files["/index.html"]

    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            super().setup()
            self.connection.settimeout(8)

        def reply(self, status, body=b"", content_type="text/plain"):
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Cross-Origin-Resource-Policy", "same-origin")
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; connect-src 'self'; frame-ancestors 'none'; "
                             "base-uri 'none'; object-src 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'; "
                             "img-src 'self' data: https://assets.poe.ninja https://cdn.poe2db.tw")
            self.end_headers()
            self.wfile.write(body)

        def permitted(self, private=False):
            host = f"127.0.0.1:{self.server.server_port}"
            if self.headers.get_all("Host") != [host]:
                return False
            if self.headers.get_all("Origin", []) not in ([], ["http://" + host]):
                return False
            if private:
                # A cross-origin script cannot add the header without preflight.
                # No OPTIONS, no CORS, no cross-site embeds or navigating to JSON.
                return (self.headers.get("X-Panel-Local") == "1"
                        and self.headers.get("Sec-Fetch-Site", "same-origin") == "same-origin")
            return True

        def do_OPTIONS(self):
            self.reply(403)

        def send_json(self, data):
            self.reply(200, json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode(),
                       "application/json; charset=utf-8")

        def do_GET(self):
            path = self.path.partition("?")[0]
            if not self.permitted(path == "/estado"):
                return self.reply(403)
            if path == "/estado":
                return self.send_json(panel.snapshot())
            if path == "/data/dashboard.json":
                return self.send_json(panel.dashboard())
            file = files.get(path)
            if not file:
                return self.reply(404)
            try:
                body = file.read_bytes()
            except OSError:
                return self.reply(404)
            if file == files["/"]:
                body = body.replace(b"<head>", b'<head><meta name="panel-local" content="1">', 1)
            kind = {".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2",
                    ".webp": "image/webp", ".svg": "image/svg+xml"}.get(file.suffix)
            self.reply(200, body, kind or mimetypes.guess_type(file.name)[0] or "application/octet-stream")

        def do_POST(self):
            if not self.permitted(True) or not self.headers.get("Origin"):
                return self.reply(403)
            accepted = {"/importar": ("text/plain", MAX_CODE), "/ajustes": ("application/json", MAX_SETTINGS)}
            accepted["/tablillas"] = ("application/json", 1024)
            if self.path not in accepted:
                return self.reply(404)
            content_type, limit = accepted[self.path]
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= limit or self.headers.get_content_type() != content_type:
                    # Closing with unread data resets the connection before the answer arrives.
                    self.rfile.read(min(max(length, 0), 2 * limit))
                    return self.reply(400)
                body = self.rfile.read(length)
                if self.path == "/tablillas":
                    return self.send_json(tablets.request(json.loads(body)))
                if self.path == "/importar":
                    panel.import_code(body.decode("ascii"))
                else:
                    change = json.loads(body)
                    panel.set_setting(change["key"], change["value"])
            except Exception:
                return self.reply(400)
            self.reply(204)

        def log_message(self, *args):
            pass

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--log", type=Path)
    parser.add_argument("--desde", default=LEAGUE_START)
    parser.add_argument("--puerto", type=int, default=PORT)
    args = parser.parse_args()
    directory = local_dir()
    stop = threading.Event()
    state = State(args.desde)
    panel = Panel(directory, state, stop)
    try:
        server = Server(("127.0.0.1", args.puerto), make_handler(panel))
    except OSError:
        return 1
    marker = directory / f"parar-{args.puerto}"
    marker.unlink(missing_ok=True)
    paths = [args.log] if args.log else log_paths()
    threading.Thread(target=follow, args=(paths, state, stop), daemon=True).start()
    panel.start()
    # Imported here: both modules import this one.
    from local_sync import follow_shared
    from local_update import follow_updates
    if args.puerto == PORT:
        threading.Thread(target=follow_shared, args=(panel, stop), daemon=True).start()
        threading.Thread(target=follow_updates, args=(stop,), daemon=True).start()
    server.timeout = .5
    with server:
        try:
            while not marker.exists():
                server.handle_request()
        except KeyboardInterrupt:
            pass
        finally:
            stop.set()
            marker.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())

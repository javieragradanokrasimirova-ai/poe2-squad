"""Tell the web which level and zone your character is in, reading the game's own log.

Only two kinds of lines are used: the system message "Nombre (Bruja) es ahora nivel N"
and the technical line "Generating level N area CODE". Everything else (chat included)
is discarded as it is read. The data is served on 127.0.0.1 only: nothing leaves this PC.

    python scripts/level_server.py                 # leave it open while you play
    python scripts/level_server.py --log <ruta>    # if the game lives somewhere else
"""

import argparse
import json
import re
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 47811
LEAGUE_START = "2026/12/11 20:00:00"  # local time (CET), same format as the log
ALLOWED_ORIGINS = {
    "https://javieragradanokrasimirova-ai.github.io",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
}
DEFAULT_LOGS = (
    r"C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt",
    r"C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\logs\Client.txt",
    r"C:\Program Files\Steam\steamapps\common\Path of Exile 2\logs\Client.txt",
)
STAMP = r"^(\d{4}/\d\d/\d\d \d\d:\d\d:\d\d) \d+ [0-9a-f]+ "
# Story zones (G1_..G6_) and maps only: hideouts are visited when buying and say nothing.
# Anchored to "[INFO Client n] : " so a chat message cannot imitate the system line.
LEVEL_LINE = re.compile(
    STAMP + r"\[INFO Client \d+\] : (\S+) \((Bruja|Liche|Liche abisal|Witch|Lich|Abyssal Lich)\) "
    r"(?:es ahora nivel|is now level) (\d+)\s*$"
)
AREA_LINE = re.compile(STAMP + r'\[DEBUG Client \d+\] Generating level (\d+) area "((?:G[1-6]_|G_Endgame|Map)[A-Za-z0-9_]*)" with seed')


class State:
    def __init__(self, since):
        self.since = since
        self.characters = {}
        self.area = None
        self.lock = threading.Lock()

    def feed(self, line, announce=False):
        match = LEVEL_LINE.match(line)
        if match and match[1] >= self.since:
            at, name, cls, level = match[1], match[2], match[3], int(match[4])
            with self.lock:
                self.characters[name] = {"name": name, "class": cls, "level": level, "at": at}
            if announce:
                print(f"  {name}: nivel {level}", flush=True)
            return
        match = AREA_LINE.match(line)
        if match and match[1] >= self.since:
            with self.lock:
                changed = not self.area or self.area["code"] != match[3]
                self.area = {"code": match[3], "level": int(match[2]), "at": match[1]}
            if announce and changed:
                print(f"  zona {match[3]} (nivel {match[2]})", flush=True)

    def snapshot(self):
        with self.lock:
            characters = sorted(self.characters.values(), key=lambda c: c["at"], reverse=True)
            return {"app": "poe2-squad-detector", "since": self.since, "characters": characters, "area": self.area}


def tail_start(path, since):
    """Byte offset from which every line newer than `since` is included."""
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


def follow(path, state, interval=2.0):
    position = tail_start(path, state.since)
    pending = b""
    announce = False
    while True:
        try:
            size = path.stat().st_size
            if size < position:  # the game rotated or cleared the log
                position, pending = 0, b""
            if size > position:
                with path.open("rb") as handle:
                    handle.seek(position)
                    while chunk := handle.read(1024 * 1024):
                        lines = (pending + chunk).split(b"\n")
                        pending = lines.pop()
                        for raw in lines:
                            state.feed(raw.decode("utf-8", "replace").rstrip("\r"), announce)
                    position = handle.tell()
        except OSError as error:
            print(f"No se puede leer el registro: {error}", flush=True)
        announce = True
        time.sleep(interval)


def make_handler(state, port):
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(BaseHTTPRequestHandler):
        def _headers(self, status):
            self.send_response(status)
            origin = self.headers.get("Origin")
            if origin in ALLOWED_ORIGINS:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Private-Network", "true")
                self.send_header("Vary", "Origin")
            self.send_header("Cache-Control", "no-store")

        def do_OPTIONS(self):
            self._headers(204)
            self.send_header("Access-Control-Allow-Methods", "GET")
            self.end_headers()

        def do_GET(self):
            origin = self.headers.get("Origin")
            if self.headers.get("Host") not in hosts or (origin and origin not in ALLOWED_ORIGINS):
                self._headers(403)
                self.end_headers()
                return
            if self.path.split("?")[0] != "/estado":
                self._headers(404)
                self.end_headers()
                return
            body = json.dumps(state.snapshot(), ensure_ascii=False).encode("utf-8")
            self._headers(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    return Handler


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--log", help="Ruta de Client.txt")
    parser.add_argument("--desde", default=LEAGUE_START, help="Ignorar líneas anteriores (AAAA/MM/DD HH:MM:SS)")
    parser.add_argument("--puerto", type=int, default=PORT)
    args = parser.parse_args()

    candidates = [args.log] if args.log else DEFAULT_LOGS
    path = next((Path(p) for p in candidates if Path(p).is_file()), None)
    if path is None:
        print("No encuentro Client.txt. Indícalo con --log <ruta>.")
        return 1

    state = State(args.desde)
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.puerto), make_handler(state, args.puerto))
    except OSError:
        print(f"El puerto {args.puerto} está ocupado: seguramente el detector ya está abierto.")
        return 1
    threading.Thread(target=follow, args=(path, state), daemon=True).start()
    print("Detector de nivel en marcha. Déjalo abierto mientras juegas y pulsa «Conectar con el juego» en la web.")
    print("Solo lee tus subidas de nivel y la zona en la que entras; nada sale de este PC. Ctrl+C para cerrar.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

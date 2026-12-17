"""Keep the installed panel equal to the published code, without anyone touching it.

Works on its own clone under %LOCALAPPDATA%, never on a working folder. A new
version is installed only if it builds and its tests pass; otherwise the old one stays.
"""
import hashlib
import shutil
import subprocess
import sys
import time
from pathlib import Path

from level_server import local_dir

URL = "https://github.com/javieragradanokrasimirova-ai/poe2-squad.git"
# What the panel is made of. The 20-minute price commits touch none of it.
PATHS = ("scripts", "web/src", "web/public", "web/index.html", "web/package.json", "web/package-lock.json",
         "web/vite.config.ts", "reports/starter-1.0-verdict.json", "reports/liche-etapas.json")
IGNORED = ("web/public/data/dashboard.json",)
EVERY = 30 * 60
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def python():
    return str(Path(sys.executable).with_name("python.exe"))


def run(args, cwd, log, timeout=900):
    result = subprocess.run(args, cwd=cwd, capture_output=True, timeout=timeout, creationflags=NO_WINDOW)
    if result.returncode:
        log.write_bytes((result.stdout + result.stderr)[-6000:])
        raise RuntimeError(f"Falló: {' '.join(map(str, args[:3]))}")
    return result.stdout


def fingerprint(listing):
    lines = [line for line in listing.decode("utf-8", "replace").splitlines()
             if line.partition("\t")[2] not in IGNORED]
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()


def update(directory):
    source, log = directory / "fuente", directory / "actualizacion.log"
    git = shutil.which("git") or "git"
    if not (source / ".git").is_dir():
        run([git, "clone", "--depth", "1", "-c", "core.autocrlf=false", URL, str(source)], directory, log)
    else:
        run([git, "fetch", "--depth", "1", "origin", "main"], source, log)
        run([git, "reset", "--hard", "FETCH_HEAD"], source, log)
    version = fingerprint(run([git, "ls-tree", "-r", "HEAD", "--", *PATHS], source, log))
    installed = directory / "version.txt"
    if installed.is_file() and installed.read_text() == version:
        return False
    run(["cmd", "/c", "npm", "--prefix", "web", "ci"], source, log)
    run([python(), "-B", "-c", "import panel_windows; panel_windows.build()"], source / "scripts", log)
    run([python(), "-B", "scripts/test_local_panel.py"], source, log)
    run([python(), "-B", "scripts/panel_windows.py", "activar", "--compilado"], source, log)
    installed.write_text(version)
    log.write_text(time.strftime("Actualizado %d/%m %H:%M\n"), encoding="utf-8")
    return True


def main():
    directory = local_dir()
    directory.mkdir(parents=True, exist_ok=True)
    lock = directory / "actualizando"
    if lock.exists() and time.time() - lock.stat().st_mtime < 30 * 60:
        return 0
    lock.touch()
    try:
        print("Actualizado." if update(directory) else "Ya estaba al día.")
    except (RuntimeError, OSError, subprocess.SubprocessError) as exc:
        if not isinstance(exc, RuntimeError):
            # The background process has no stdout. Keep machine paths and arguments private.
            detail = time.strftime("%d/%m %H:%M") + " " + type(exc).__name__
            if isinstance(exc, subprocess.TimeoutExpired):
                detail += f" ({exc.timeout} s)"
            (directory / "actualizacion.log").write_text(detail + "\n", encoding="utf-8")
        print(type(exc).__name__)
        return 1
    finally:
        lock.unlink(missing_ok=True)
    return 0


def follow_updates(stop, interval=EVERY):
    """Start the updater apart from this process: installing restarts the panel."""
    stop.wait(60)
    while not stop.is_set():
        try:
            subprocess.Popen([sys.executable, "-E", "-s", "-B", str(Path(__file__).resolve())],
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             creationflags=NO_WINDOW | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0))
        except OSError:
            pass
        stop.wait(interval)


if __name__ == "__main__":
    sys.exit(main())

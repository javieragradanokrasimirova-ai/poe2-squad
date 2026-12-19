"""Install/disable PoE2 Squad for this Windows user only. Never edit the game's files."""
import argparse
import json
import shutil
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import ProxyHandler, Request, build_opener

from collect_market import ROOT
from level_server import PORT, local_dir

RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
VALUE = "PoE2 Squad"
URL = f"http://127.0.0.1:{PORT}/"
MODULES = ("level_server", "local_panel", "local_character", "local_plan", "local_trade", "local_sync",
           "local_update", "collect_market", "market_signals", "stage_searches", "local_tablets")
READER = Path("scripts/lector/bin/Release/net8.0-windows")
PYTHONW = Path(sys.executable).with_name("pythonw.exe")


def running():
    request = Request(URL + "estado", headers={"X-Panel-Local": "1"})
    try:
        with build_opener(ProxyHandler({})).open(request, timeout=1) as response:
            return json.load(response).get("app") == "poe2-squad"
    except (OSError, ValueError):
        return False


def stop():
    if not running():
        return
    marker = local_dir() / f"parar-{PORT}"
    marker.touch()
    for _ in range(60):
        time.sleep(.15)
        if not marker.exists() and not running():
            return
    raise RuntimeError("No se pudo detener el panel local.")


def register(args):
    import winreg
    with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as key:
        if args:
            winreg.SetValueEx(key, VALUE, 0, winreg.REG_SZ, subprocess.list2cmdline(args))
        else:
            try:
                winreg.DeleteValue(key, VALUE)
            except FileNotFoundError:
                pass


def build():
    if not (ROOT / "web/node_modules/.bin/vite.cmd").exists():
        subprocess.run(["npm.cmd", "--prefix", "web", "ci"], cwd=ROOT, check=True)
    subprocess.run(["npm.cmd", "--prefix", "web", "run", "build"], cwd=ROOT, check=True)
    subprocess.run(["dotnet", "build", "scripts/lector/Lector.csproj", "-c", "Release", "--verbosity", "quiet"],
                   cwd=ROOT, check=True)


def install():
    # Keep a working release independent of Git, Vite rebuilds, and the work folder.
    directory = local_dir().resolve()
    app = (directory / "app").resolve()
    if app.parent != directory or not PYTHONW.is_file():
        raise RuntimeError("No se encuentra Python para Windows o la ruta de instalación no es válida.")
    dist = ROOT / "web/dist"
    reader = ROOT / READER
    if not (dist / "index.html").is_file() or not (reader / "Lector.exe").is_file():
        raise RuntimeError("Falta compilar el panel.")
    stop()
    for module in MODULES:
        target = app / "scripts" / (module + ".py")
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "scripts" / target.name, target)
    shutil.copytree(dist, app / "web/dist", dirs_exist_ok=True)
    shutil.copytree(reader, app / READER, dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.xml", "*.pdb"))
    command = [str(PYTHONW), "-E", "-s", "-B", str(app / "scripts/level_server.py")]
    process = subprocess.Popen(command, cwd=app, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
    for _ in range(60):
        time.sleep(.2)
        if process.poll() is not None:
            break
        if running():
            register(command)
            return
    raise RuntimeError(f"No se pudo iniciar el panel. Comprueba el puerto {PORT}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("activar", "apagar", "abrir"))
    parser.add_argument("--compilado", action="store_true", help="Usar la compilación ya probada")
    parser.add_argument("--abrir", action="store_true")
    parser.add_argument("--siempre", action="store_true",
                        help="PC siempre encendido: actualiza precios aunque no haya pestaña abierta")
    args = parser.parse_args()
    if args.action == "apagar":
        register(None)
        stop()
        print("Panel detenido. Inicio automático desactivado para este usuario.")
        return
    if args.siempre:
        local_dir().mkdir(parents=True, exist_ok=True)
        (local_dir() / "siempre-activo").touch()
    if args.action == "activar":
        if not args.compilado:
            build()
        install()
        print("Panel en marcha. Se iniciará con tu sesión de Windows.")
    if not running():
        raise RuntimeError("Abre activar-panel.cmd para instalar o volver a activar el panel.")
    print(URL)
    if args.abrir or args.action == "abrir":
        webbrowser.open(URL)


if __name__ == "__main__":
    main()


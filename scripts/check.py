"""Same offline checks for a local checkout and the deployment workflow."""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    npm = shutil.which("npm")
    if not npm or not (ROOT / "web/node_modules").is_dir():
        raise SystemExit("Instala Node.js 22 y ejecuta npm --prefix web ci en la raíz.")
    for command in (
        [sys.executable, "-B", "-m", "unittest", "discover", "-s", "scripts"],
        [npm, "--prefix", "web", "test"],
        [npm, "--prefix", "web", "run", "build"],
    ):
        print(">", *command, flush=True)
        result = subprocess.run(command, cwd=ROOT)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Run the stages of the PoE2 Squad Capa 0 pipeline."""

import argparse
import subprocess
import sys
from time import perf_counter

from collect_market import ROOT, utf8_console

STEPS = (
    ("collect_market.py", "Mercado"),
    ("price_watch.py", "Seguimiento de precios y avisos"),
    ("analyze_arbitrage.py", "Arbitraje y tendencia"),
    ("collect_community.py", "Comunidad"),
    ("trade2_links.py", "Búsquedas Trade2"),
    ("validate_poe2_only.py", "Auditoría Cero-PoE1"),
    ("build_dashboard_data.py", "Datos del dashboard"),
)


def main():
    utf8_console()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--league", help="Nombre de una liga de PoE2")
    args = parser.parse_args()
    if args.league is not None and not args.league.strip():
        parser.error("--league requiere un nombre")

    started = perf_counter()
    for index, (script, label) in enumerate(STEPS, start=1):
        print(f"[{index}/{len(STEPS)}] {label}", flush=True)
        step_start = perf_counter()
        command = [sys.executable, "-B", str(ROOT / "scripts" / script)]
        if index == 1 and args.league:
            command.extend(("--league", args.league))
        result = subprocess.run(command, cwd=ROOT, check=False)
        elapsed = perf_counter() - step_start
        if result.returncode:
            print(f"  Error {result.returncode} ({elapsed:.2f} s).", file=sys.stderr, flush=True)
            return 1
        print(f"  OK ({elapsed:.2f} s).", flush=True)
    print(f"Capa 0 completa ({perf_counter() - started:.2f} s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

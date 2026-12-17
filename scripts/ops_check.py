"""Contexto compacto y diagnóstico de solo lectura para quien trabaje en PoE2 Squad.

    python scripts/ops_check.py                    # contexto + diagnóstico (texto)
    python scripts/ops_check.py --solo contexto    # solo el arranque breve
    python scripts/ops_check.py --solo diagnostico # solo las comprobaciones
    python scripts/ops_check.py --json             # lo mismo en JSON
    python scripts/ops_check.py --investigaciones  # añade el índice de work/research (solo nombres)
    python scripts/ops_check.py --panel            # añade si 127.0.0.1:47811 acepta conexión

Garantías: no escribe ningún archivo, no usa la red (con --panel solo abre y cierra un
socket local), no lee %LOCALAPPDATA% ni el registro del juego, y de work/research solo
enumera nombres locales sin abrir informes. Sin dependencias externas.
Sale con 1 si alguna comprobación da FALLO; los AVISO no cambian el código de salida.
"""

import argparse
import json
import re
import socket
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

from validate_poe2_only import audit
from patch_sources import patch_sources

ROOT = Path(__file__).resolve().parents[1]
OK, AVISO, FALLO = "OK", "AVISO", "FALLO"

# Antigüedad máxima (minutos). El Worker lanza el workflow cada 20 min; el radar va cada 3 h.
MARKET_WARN, MARKET_FAIL = 60, 180
RADAR_WARN = 4 * 60

# Nombres de work/research que nunca se abren (datos personales o de patrimonio).
PRIVATE_NAME = re.compile(r"personaje|patrimonio|relevo|perfil|alijo|stash|inventario|cuenta|registro|client\.txt|\.log$",
                          re.IGNORECASE)

ALERT_FIELDS = ("id", "urgency", "category", "title", "why", "action", "items", "tradeUrl", "createdAt", "expiresAt")
KEBAB = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
TRADE_PREFIX = "https://www.pathofexile.com/trade2/search/poe2/"

INDEX = (
    ("AGENTS.md", "reglas (única fuente de reglas)"),
    ("knowledge/liche.md", "decisiones del Liche y su fuente"),
    ("knowledge/monje.md", "decisiones del Monje"),
    ("knowledge/trabajo-con-agentes.md", "evidencia y ejemplos para T3"),
    ("knowledge/mercado.md", "método y trampas de mercado"),
    ("knowledge/trade2.md", "filtros trade2"),
    ("knowledge/poe2-rules.md", "reglas 1.0"),
    ("knowledge/poe1-blacklist.json", "lista negra Cero-PoE1"),
    ("knowledge/patch-1.0-sources.json", "capítulos de las notas 1.0"),
    ("reports/starter-1.0-verdict.json", "guía del Liche (web)"),
    ("reports/liche-etapas.json", "etapas y compras del Liche"),
    ("web/src/monk.ts", "campaña del Monje"),
    ("web/src/monkEndgame.ts", "Palma y mapas del Monje"),
    ("scripts/check.py", "pruebas locales y compilación, iguales a CI"),
    ("data/alerts.json", "avisos"),
    ("reports/community-radar-launch.json", "radar (barrido cada 3 h)"),
)


def check(name, status, detail):
    return {"check": name, "status": status, "detail": detail}


def read_json(path):
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def parse_time(value):
    """Aware datetime or None. A value without zone counts as invalid, as in build_dashboard_data."""
    if not isinstance(value, str):
        return None
    try:
        at = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return at if at.tzinfo else None


def age_minutes(at, now):
    return (now - at).total_seconds() / 60


def human(minutes):
    if minutes < 90:
        return f"{minutes:.0f} min"
    return f"{minutes / 60:.1f} h"


def line_count(path):
    try:
        with path.open(encoding="utf-8", errors="replace") as file:
            return sum(1 for _ in file)
    except OSError:
        return None


def git(root, *args):
    try:
        result = subprocess.run(["git", "--no-optional-locks", *args], cwd=root, capture_output=True, text=True,
                                encoding="utf-8", timeout=20, check=False)
    except (OSError, subprocess.SubprocessError):
        return None
    return result.stdout.rstrip("\r\n") if result.returncode == 0 else None


# ---------------------------------------------------------------- comprobaciones

def check_freshness(root, now):
    out = []
    path = root / "data" / "market_latest.json"
    if not path.is_file():
        return [check("mercado", FALLO, "falta data/market_latest.json")]
    market = read_json(path)
    at = parse_time(market.get("generatedAt"))
    if at is None:
        out.append(check("mercado", FALLO, "generatedAt ilegible en data/market_latest.json"))
    else:
        minutes = age_minutes(at, now)
        status = FALLO if minutes > MARKET_FAIL else AVISO if minutes > MARKET_WARN else OK
        out.append(check("mercado", status, f"datos de hace {human(minutes)} (copia local; haz git pull si dudas)"))
    if market.get("league") != market.get("targetLaunchLeague") or market.get("isPreLaunchFallback"):
        out.append(check("liga", AVISO, f"datos de {market.get('league')!r}, se esperaba {market.get('targetLaunchLeague')!r}"))
    failing = []
    for source, info in (market.get("sources") or {}).items():
        failing += [f"{source}:{name}={state}" for name, state in (info.get("endpoints") or {}).items() if state != "ok"]
    community = root / "data" / "community_latest.json"
    if community.is_file():
        for row in read_json(community).get("sourcesStatus") or []:
            if row.get("status") != "ok":
                failing.append(f"{row.get('source')}={row.get('status')}")
    out.append(check("fuentes", AVISO if failing else OK,
                     ("fallan en silencio: " + ", ".join(failing[:8]) + (" …" if len(failing) > 8 else ""))
                     if failing else "todas las fuentes respondieron"))
    return out


def check_radar(root, now):
    path = root / "reports" / "community-radar-launch.json"
    if not path.is_file():
        return [check("radar", AVISO, "falta reports/community-radar-launch.json")]
    at = parse_time(read_json(path).get("generatedAt"))
    if at is None:
        return [check("radar", FALLO, "generatedAt ilegible en el radar")]
    minutes = age_minutes(at, now)
    status = AVISO if minutes > RADAR_WARN else OK
    detail = f"último informe publicado hace {human(minutes)}"
    if status != OK:
        detail += " (puede no haber novedades, comprueba el estado de la tarea en T3)"
    return [check("radar", status, detail)]


def check_alerts(root, now):
    path = root / "data" / "alerts.json"
    if not path.is_file():
        return [check("avisos", AVISO, "falta data/alerts.json")]
    alerts = read_json(path).get("alerts") or []
    problems, hidden, expired, seen = [], [], [], set()
    for index, alert in enumerate(alerts):
        name = alert.get("id") or f"#{index}"
        missing = [field for field in ALERT_FIELDS if field not in alert]
        if missing:
            problems.append(f"{name}: faltan {', '.join(missing)}")
        if not KEBAB.match(str(alert.get("id", ""))):
            problems.append(f"{name}: id no es kebab-case")
        if name in seen:
            problems.append(f"{name}: id repetido")
        seen.add(name)
        if alert.get("urgency") not in ("alta", "media", "baja"):
            problems.append(f"{name}: urgency {alert.get('urgency')!r}")
        expires = parse_time(alert.get("expiresAt"))
        if expires is None:
            hidden.append(name)
        elif expires <= now:
            expired.append(name)
        if "createdAt" in alert and parse_time(alert.get("createdAt")) is None:
            problems.append(f"{name}: createdAt sin zona o ilegible")
        items = alert.get("items")
        if items is not None and not (isinstance(items, list)
                                      and all(isinstance(i, dict) and {"es", "en"} <= set(i) for i in items)):
            problems.append(f"{name}: items debe ser [{{es, en}}]")
        url = alert.get("tradeUrl")
        if url is not None:
            rest = url[len(TRADE_PREFIX):] if isinstance(url, str) and url.startswith(TRADE_PREFIX) else None
            if rest is None or "/" in rest.split("?", 1)[0]:
                problems.append(f"{name}: tradeUrl no sigue …/trade2/search/poe2/<liga>?q=<JSON>")
    out = [check("avisos", FALLO if problems else OK,
                 "; ".join(problems[:6]) if problems else f"{len(alerts)} avisos con el formato de AGENTS.md")]
    if hidden:
        out.append(check("avisos-ocultos", FALLO,
                         "expiresAt sin zona o ilegible: la web los descarta sin decir nada: " + ", ".join(hidden)))
    if expired:
        out.append(check("avisos-caducados", AVISO,
                         f"{len(expired)} caducados siguen en el archivo (borrar al pasar): " + ", ".join(expired[:6])))
    active = len(alerts) - len(expired) - len(hidden)
    radar_active = sum(1 for a in alerts if str(a.get("id", "")).startswith("radar-")
                       and (parse_time(a.get("expiresAt")) or now) > now)
    if alerts and radar_active == 0:
        out.append(check("avisos-radar", AVISO, f"ningún aviso radar- vigente ({active} vigentes en total)"))
    return out


def check_zero_poe1(root):
    blacklist = root / "knowledge" / "poe1-blacklist.json"
    if not blacklist.is_file():
        return [check("cero-poe1", FALLO, "falta knowledge/poe1-blacklist.json")]
    result = audit(root, read_json(blacklist))
    hits = [f"{v['file']}:{v['line']} {v['termId']}" for v in result["violations"]]
    out = [check("cero-poe1", FALLO if hits else OK,
                 ", ".join(hits[:6]) if hits else f"{len(result['filesScanned'])} archivos revisados")]
    previous = root / "data" / "poe2_audit.json"
    if previous.is_file() and read_json(previous).get("passed") is False:
        out.append(check("cero-poe1-registro", FALLO, "la última auditoría guardada falló"))
    return out


def referenced_paths(text):
    found = set(re.findall(r"`((?:scripts|reports|knowledge|data|web|infra)/[^`\s*<>?]+)`", text))
    return {p.rstrip(".,:;)") for p in found}


def check_rules(root):
    out = []
    agents = root / "AGENTS.md"
    if not agents.is_file():
        return [check("reglas", FALLO, "falta AGENTS.md")]
    text = agents.read_text(encoding="utf-8")
    nav = root / "web" / "src" / "nav.ts"
    routes = re.findall(r'\{\s*key:\s*"([^"]+)",\s*name:\s*"([^"]+)"', nav.read_text(encoding="utf-8")) if nav.is_file() else []
    readme = root / "README.md"
    stale = []
    for doc in (agents, readme):
        if doc.is_file():
            body = doc.read_text(encoding="utf-8").casefold()
            absent = [name for _, name in routes if name.casefold() not in body]
            if absent and len(routes) > 1:
                stale.append(f"{doc.name} no menciona la build {', '.join(absent)} que sí tiene la web")
    out.append(check("reglas-vigentes", AVISO if stale else OK, "; ".join(stale) if stale else "AGENTS.md y README.md nombran todas las builds de la web"))
    if "monje" in [key for key, _ in routes] and not (root / "knowledge" / "monje.md").is_file():
        out.append(check("memoria-monje", AVISO,
                         "hay guía de Monje en la web pero no knowledge/monje.md: sus decisiones solo viven en work/ (sin versionar)"))
    docs = [agents, root / "README.md", *sorted((root / "knowledge").glob("*.md"))]
    missing = sorted({f"{doc.name}→{p}" for doc in docs if doc.is_file()
                      for p in referenced_paths(doc.read_text(encoding="utf-8"))
                      if not (root / p).exists()})
    out.append(check("rutas-citadas", AVISO if missing else OK,
                     ("rutas que ya no existen: " + ", ".join(missing[:8])) if missing else "todas las rutas citadas existen"))
    portable = sorted({doc.name for doc in docs[1:] if doc.is_file() and "work/research/" in doc.read_text(encoding="utf-8")})
    if portable:
        out.append(check("fuentes-no-portables", AVISO,
                         f"{', '.join(portable)} remiten a work/research/, que no está en el repo ni en el otro PC"))
    workflow = root / ".github" / "workflows" / "update-and-deploy.yml"
    if workflow.is_file():
        flow = workflow.read_text(encoding="utf-8")
        if re.search(r"^\s*- run: python -B scripts/check\.py\s*$", flow, re.M) and (root / "scripts/check.py").is_file():
            return out
        untested = [p.name for p in (root / "scripts").glob("test_*.py") if p.name not in flow]
        package = root / "web" / "package.json"
        if package.is_file() and '"test"' in package.read_text(encoding="utf-8") and "run test" not in flow and "npm test" not in flow and "npm --prefix web test" not in flow:
            untested.append("npm --prefix web test")
        if untested:
            out.append(check("pruebas-en-ci", AVISO, f"el workflow publica sin ejecutar {', '.join(untested)}"))
    return out


def check_git(root):
    status = git(root, "status", "--porcelain", "--", "reports", "data", "knowledge", "AGENTS.md")
    if status is None:
        return [check("git", AVISO, "git no disponible: no se pudo mirar el árbol de trabajo")]
    changed = [line[3:] for line in status.splitlines() if line.strip()]
    if not changed:
        return [check("git", OK, "sin cambios locales en reports/, data/, knowledge/ ni AGENTS.md")]
    return [check("git", AVISO, f"{len(changed)} cambios sin commit (¿falta validar y regenerar?): " + ", ".join(changed[:5]))]


def check_panel(port=47811):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1):
            return [check("panel", OK, f"127.0.0.1:{port} acepta conexión (no se leyó nada)")]
    except OSError:
        return [check("panel", AVISO, f"127.0.0.1:{port} no responde en este PC (normal si el panel vive en el otro)")]


def diagnose(root=ROOT, now=None, panel=False):
    now = now or datetime.now(UTC)
    results = []
    for step in (lambda: check_freshness(root, now), lambda: check_radar(root, now), lambda: check_alerts(root, now),
                 lambda: check_zero_poe1(root), lambda: check_rules(root), lambda: check_git(root)):
        try:
            results += step()
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
            results.append(check("interno", FALLO, f"{type(error).__name__}: {error}"))
    if panel:
        results += check_panel()
    return results


# ---------------------------------------------------------------- contexto

def plain(text):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    return text.replace("**", "").strip()


def decisions(root):
    out = []
    liche = root / "knowledge" / "liche.md"
    if liche.is_file():
        text = liche.read_text(encoding="utf-8")
        out += [f"Liche · {h}" for h in re.findall(r"^## (.+)$", text, re.M)
                if not h.startswith(("Informes", "Confirmado", "Descartado", "Por comprobar", "Decisiones"))]
        table = text.split("## Decisiones", 1)[1].split("\n## ", 1)[0] if "## Decisiones" in text else ""
        out += [f"Liche · decisión: {plain(row)}" for row in re.findall(r"^\| ([^|]+?) \|", table, re.M)
                if row not in ("Decisión", "---") and not set(row) <= {"-", " "}]
    monje = root / "knowledge" / "monje.md"
    if monje.is_file():
        out += [f"Monje · {h}" for h in re.findall(r"^## (.+)$", monje.read_text(encoding="utf-8"), re.M)]
    mercado = root / "knowledge" / "mercado.md"
    if mercado.is_file():
        note = re.search(r"^Notas del ([^(.]+)", mercado.read_text(encoding="utf-8"), re.M)
        if note:
            out.append(f"Mercado · notas del {note.group(1).strip()}")
    return out


def sources(root):
    out = []
    meta = root / "knowledge" / "patch-1.0-sources.json"
    if meta.is_file():
        info, local = patch_sources(root)
        available = (local / "public/data/patch-notes.json").is_file() and (local / "public/ai").is_dir()
        chapters = sum(str(c.get("id", "")).isdigit() for c in info.get("chapters", []))
        out.append(f"Notas 1.0: {'locales disponibles' if available else 'sin copia local, usar'} "
                   f"{info.get('publicLiveUrl')} ({chapters} capítulos)")
    tree = root / "scripts" / "build_tree_data.py"
    if tree.is_file():
        ref = re.search(r'^EXPORT_REF\s*=\s*"([^"]+)"', tree.read_text(encoding="utf-8"), re.M)
        if ref:
            out.append(f"Árbol GGG fijado en {ref.group(1)} (EXPORT_REF)")
    out.append("Orden de autoridad: notas 1.0 > árbol GGG > PoE2DB > ladder > guías (AGENTS.md §2)")
    return out


def research_index(root):
    folder = root / "work" / "research"
    if not folder.is_dir():
        return []
    rows = []
    for path in sorted(folder.iterdir()):
        if PRIVATE_NAME.search(path.name) or path.name.startswith(("_", ".")):
            continue
        if path.is_file() and path.suffix == ".md":
            rows.append(path.name)
        elif path.is_dir():
            rows.append(f"{path.name}/")
    return rows


def context(root=ROOT, now=None, research=False):
    now = now or datetime.now(UTC)
    index = []
    for relative, what in INDEX:
        path = root / relative
        index.append(f"{relative} ({line_count(path)} l.): {what}" if path.is_file() else f"{relative}: FALTA ({what})")
    nav = root / "web" / "src" / "nav.ts"
    builds = re.findall(r'\{\s*key:\s*"[^"]+",\s*name:\s*"([^"]+)",\s*build:\s*"([^"]+)"',
                        nav.read_text(encoding="utf-8")) if nav.is_file() else []
    alerts_path = root / "data" / "alerts.json"
    try:
        alerts = read_json(alerts_path).get("alerts", []) if alerts_path.is_file() else []
    except (OSError, ValueError, AttributeError):
        alerts = []
    live = [a for a in alerts if (parse_time(a.get("expiresAt")) or now) > now]
    by = {u: sum(1 for a in live if a.get("urgency") == u) for u in ("alta", "media", "baja")}
    data = {
        "generadoEn": now.isoformat(timespec="minutes"),
        "builds": [f"{name}: {build}" for name, build in builds] or ["Liche"],
        "indice": index,
        "fuentes": sources(root),
        "decisiones": decisions(root),
        "avisosVigentes": f"{len(live)} (alta {by['alta']}, media {by['media']}, baja {by['baja']})",
        "trasEditar": [
            "reports/ o data/: python scripts/validate_poe2_only.py; python scripts/build_dashboard_data.py",
            "guía: python scripts/build_tooltips.py · etapas: python scripts/stage_searches.py --validar",
            "web: npm --prefix web run build · panel: python scripts/test_local_panel.py",
        ],
    }
    if research:
        data["investigaciones"] = research_index(root)
    return data


# ---------------------------------------------------------------- salida

def render(ctx, results):
    lines = []
    if ctx:
        lines.append(f"# Arranque PoE2 Squad · {ctx['generadoEn']}")
        lines.append("Builds: " + " | ".join(ctx["builds"]))
        for title, key in (("Índice", "indice"), ("Fuentes", "fuentes"), ("Decidido", "decisiones"),
                           ("Tras editar", "trasEditar"), ("Investigaciones ya hechas", "investigaciones")):
            if ctx.get(key):
                lines.append(f"## {title}")
                lines += [f"- {row}" for row in ctx[key]]
        lines.append(f"Avisos vigentes: {ctx['avisosVigentes']}")
    if results is not None:
        lines.append("## Diagnóstico")
        order = {FALLO: 0, AVISO: 1, OK: 2}
        lines += [f"- [{r['status']}] {r['check']}: {r['detail']}" for r in sorted(results, key=lambda r: order[r["status"]])]
    return "\n".join(lines)


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--solo", choices=("contexto", "diagnostico"))
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--investigaciones", action="store_true")
    parser.add_argument("--panel", action="store_true")
    parser.add_argument("--root", type=Path, default=ROOT, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    root = args.root.resolve()
    ctx = None if args.solo == "diagnostico" else context(root, research=args.investigaciones)
    results = None if args.solo == "contexto" else diagnose(root, panel=args.panel)
    if args.json:
        print(json.dumps({"contexto": ctx, "diagnostico": results}, ensure_ascii=False, indent=1))
    else:
        print(render(ctx, results))
    return 1 if results and any(r["status"] == FALLO for r in results) else 0


if __name__ == "__main__":
    raise SystemExit(main())

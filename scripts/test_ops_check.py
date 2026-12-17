"""Pruebas de ops_check.py con un repositorio sintético: sin red, sin datos reales ni personales."""
import contextlib
import hashlib
import io
import json
import tempfile
import unittest
import unittest.mock
from datetime import UTC, datetime, timedelta
from pathlib import Path

import ops_check

NOW = datetime(2026, 12, 17, 20, 0, tzinfo=UTC)
BLACKLIST = {
    "excludedPathsFromScan": ["knowledge/poe1-blacklist.json", "knowledge/poe2-rules.md"],
    "forbiddenTerms": [{"id": "sextant", "pattern": "\\bsextants?\\b", "reason": "PoE1"}],
}


def iso(delta_minutes, naive=False):
    at = NOW - timedelta(minutes=delta_minutes)
    return at.replace(tzinfo=None).isoformat() if naive else at.isoformat()


def alert(name, **extra):
    base = {"id": name, "urgency": "media", "category": "mercado", "title": "t", "why": "w", "action": "a",
            "items": [{"es": "Orbe divino", "en": "Divine Orb"}], "tradeUrl": None,
            "createdAt": iso(30), "expiresAt": iso(-600)}
    return {**base, **extra}


class Repo:
    """Minimal fake checkout with the files ops_check reads."""

    def __init__(self, root):
        self.root = root
        self.write("AGENTS.md", "# Reglas\nRutas: Monje y Liche. Lee `knowledge/liche.md`.\n")
        self.write("README.md", "# PoE2 Squad\nGuía del Monje y del Liche.\n")
        self.write("knowledge/liche.md", "# Liche\n## Mapas · 13 de diciembre\ntexto\n## Decisiones\n"
                                         "| Decisión | Por qué |\n| --- | --- |\n| **Báculo** en [mapas](https://x) | a |\n")
        self.write("knowledge/monje.md", "# Monje\n## Palma desde 41 · 17 de diciembre\n")
        self.write("knowledge/mercado.md", "# Mercado\nNotas del 15-dic-2026 (liga).\n")
        self.write("knowledge/poe2-rules.md", "Prohibido: sextant.\n")
        self.write("knowledge/poe1-blacklist.json", json.dumps(BLACKLIST))
        self.write("knowledge/patch-1.0-sources.json", json.dumps(
            {"localRoot": str(root / "no-existe"), "publicLiveUrl": "https://example.invalid/llms.txt", "chapters": [{}]}))
        self.write("scripts/build_tree_data.py", 'EXPORT_REF = "abc1234"\n')
        self.write("scripts/validate_poe2_only.py", 'SCAN_PATTERNS = ("reports/*.md", "reports/*.json", "data/*.json", '
                                                    '"knowledge/liche.md", "knowledge/trade2.md")\n')
        self.write("web/src/nav.ts", 'export const ROUTES = [\n  { key: "monje", name: "Monje", build: "Ballesta", home: "m" },\n'
                                     '  { key: "liche", name: "Liche", build: "Drenar", home: "hoy" },\n];\n')
        self.write(".github/workflows/update-and-deploy.yml", "run: python scripts/run_pipeline.py\n")
        self.market(10)
        self.write("data/community_latest.json", json.dumps({"sourcesStatus": [{"source": "feed", "status": "ok"}]}))
        self.write("reports/community-radar-launch.json", json.dumps({"generatedAt": iso(60)}))
        self.alerts([alert("radar-uno"), alert("build-dos", urgency="baja")])

    def write(self, relative, text):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def market(self, minutes, failing=False):
        endpoints = {"Leagues": "ok", "Currency": "HTTPError 500" if failing else "ok"}
        self.write("data/market_latest.json", json.dumps({
            "generatedAt": iso(minutes), "league": "L", "targetLaunchLeague": "L", "isPreLaunchFallback": False,
            "sources": {"poe2scout": {"endpoints": endpoints}}}))

    def alerts(self, rows):
        self.write("data/alerts.json", json.dumps({"alerts": rows}))


def statuses(results):
    return {r["check"]: r["status"] for r in results}


class OpsCheckTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.repo = Repo(Path(self.tmp.name))

    def tearDown(self):
        self.tmp.cleanup()

    def diagnose(self):
        return ops_check.diagnose(self.repo.root, now=NOW)

    def test_clean_repo_has_no_failures(self):
        result = statuses(self.diagnose())
        self.assertNotIn(ops_check.FALLO, result.values(), result)
        for name in ("mercado", "fuentes", "radar", "avisos", "cero-poe1", "reglas-vigentes", "rutas-citadas"):
            self.assertEqual(ops_check.OK, result[name], name)

    def test_stale_market_fails_but_silent_radar_only_warns(self):
        self.repo.market(ops_check.MARKET_FAIL + 1)
        self.repo.write("reports/community-radar-launch.json", json.dumps({"generatedAt": iso(ops_check.RADAR_WARN + 1)}))
        result = statuses(self.diagnose())
        self.assertEqual(ops_check.FALLO, result["mercado"])
        self.assertEqual(ops_check.AVISO, result["radar"])
        self.repo.market(ops_check.MARKET_WARN + 1)
        self.assertEqual(ops_check.AVISO, statuses(self.diagnose())["mercado"])

    def test_failing_source_is_reported(self):
        self.repo.market(5, failing=True)
        found = next(r for r in self.diagnose() if r["check"] == "fuentes")
        self.assertEqual(ops_check.AVISO, found["status"])
        self.assertIn("Currency=HTTPError 500", found["detail"])

    def test_alerts_that_would_vanish_or_break_rules(self):
        self.repo.alerts([
            alert("sin-zona", expiresAt="2026-12-20T10:00:00"),
            alert("ruta-mala", tradeUrl="https://www.pathofexile.com/trade2/search/poe2/L/abc123"),
            alert("Mal_Id"),
            alert("doble"), alert("doble"),
            alert("radar-viejo", expiresAt=iso(5)),
        ])
        results = self.diagnose()
        result = statuses(results)
        detail = next(r["detail"] for r in results if r["check"] == "avisos")
        self.assertEqual(ops_check.FALLO, result["avisos-ocultos"])
        self.assertEqual(ops_check.FALLO, result["avisos"])
        self.assertIn("ruta-mala: tradeUrl", detail)
        self.assertIn("Mal_Id: id no es kebab-case", detail)
        self.assertIn("doble: id repetido", detail)
        self.assertEqual(ops_check.AVISO, result["avisos-caducados"])
        self.assertEqual(ops_check.AVISO, result["avisos-radar"])

    def test_good_trade_url_passes(self):
        url = "https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast?q=%7B%7D"
        self.repo.alerts([alert("radar-a", tradeUrl=url)])
        self.assertEqual(ops_check.OK, statuses(self.diagnose())["avisos"])

    def test_public_guide_and_reports_share_validator(self):
        self.repo.write("web/src/monk.ts", "// compra un sextant\n")
        result = statuses(self.diagnose())
        self.assertEqual(ops_check.FALLO, result["cero-poe1"])
        self.repo.write("web/src/monk.ts", "")
        self.repo.write("reports/guia.md", "Usa Sextants.\n")
        self.assertEqual(ops_check.FALLO, statuses(self.diagnose())["cero-poe1"])

    def test_failed_audit(self):
        self.repo.write("data/poe2_audit.json", json.dumps({"passed": False}))
        result = statuses(self.diagnose())
        self.assertEqual(ops_check.FALLO, result["cero-poe1-registro"])

    def test_stale_rules_missing_memory_and_paths(self):
        self.repo.write("README.md", "# PoE2 Squad\nSolo el Liche. Ver `scripts/borrado.py`.\n")
        (self.repo.root / "knowledge/monje.md").unlink()
        self.repo.write("knowledge/trade2.md", "Detalle en `work/research/05.md`.\n")
        results = self.diagnose()
        result = statuses(results)
        self.assertEqual(ops_check.AVISO, result["reglas-vigentes"])
        self.assertEqual(ops_check.AVISO, result["memoria-monje"])
        self.assertEqual(ops_check.AVISO, result["rutas-citadas"])
        self.assertIn("scripts/borrado.py", next(r["detail"] for r in results if r["check"] == "rutas-citadas"))
        self.assertEqual(ops_check.AVISO, result["fuentes-no-portables"])

    def test_missing_ci_tests(self):
        self.repo.write("scripts/test_dashboard.py", "")
        self.repo.write("web/package.json", '{"scripts": {"test": "node --test"}}')
        found = next(r for r in self.diagnose() if r["check"] == "pruebas-en-ci")
        self.assertIn("test_dashboard.py", found["detail"])
        self.assertIn("npm --prefix web test", found["detail"])

    def test_context_is_compact_and_reads_decisions(self):
        ctx = ops_check.context(self.repo.root, now=NOW)
        self.assertEqual(["Monje: Ballesta", "Liche: Drenar"], ctx["builds"])
        self.assertIn("Liche · Mapas · 13 de diciembre", ctx["decisiones"])
        self.assertIn("Liche · decisión: Báculo en mapas", ctx["decisiones"])
        self.assertIn("Monje · Palma desde 41 · 17 de diciembre", ctx["decisiones"])
        self.assertIn("Árbol GGG fijado en abc1234 (EXPORT_REF)", ctx["fuentes"])
        self.assertEqual("2 (alta 0, media 1, baja 1)", ctx["avisosVigentes"])
        self.assertNotIn("investigaciones", ctx)
        self.assertLess(len(ops_check.render(ctx, None)), 4000)

    def test_research_index_skips_private_names_without_opening(self):
        self.repo.write("work/research/01-mecanicas.md", "# Mecánicas 1.0\n")
        self.repo.write("work/research/personaje.md", "# SECRETO cuenta\n")
        self.repo.write("work/research/patrimonio-2026.md", "# SECRETO divinos\n")
        opened = []
        original = Path.open

        def spy(path, *args, **kwargs):
            opened.append(path.name)
            return original(path, *args, **kwargs)

        with unittest.mock.patch.object(Path, "open", spy):
            rows = ops_check.context(self.repo.root, now=NOW, research=True)["investigaciones"]
        self.assertEqual(["01-mecanicas.md"], rows)
        self.assertNotIn("01-mecanicas.md", opened)
        self.assertNotIn("personaje.md", opened)
        self.assertNotIn("patrimonio-2026.md", opened)

    def test_cli_writes_nothing_and_sets_exit_code(self):
        def snapshot():
            return {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in self.repo.root.rglob("*") if p.is_file()}

        before = snapshot()
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = ops_check.main(["--root", str(self.repo.root), "--json"])
        self.assertEqual(before, snapshot())
        payload = json.loads(out.getvalue())
        self.assertIn("contexto", payload)
        self.assertEqual(1 if any(r["status"] == ops_check.FALLO for r in payload["diagnostico"]) else 0, code)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(0, ops_check.main(["--root", str(self.repo.root), "--solo", "contexto"]))

    def test_broken_json_is_reported_not_raised(self):
        self.repo.write("data/alerts.json", "{roto")
        result = statuses(self.diagnose())
        self.assertEqual(ops_check.FALLO, result["interno"])
        self.assertIn("mercado", result)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(1, ops_check.main(["--root", str(self.repo.root)]))


if __name__ == "__main__":
    unittest.main()

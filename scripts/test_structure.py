"""Portable public documentation and one source of truth for project paths."""
import os
import re
import unittest
from unittest.mock import patch

from collect_market import ROOT, BLACKLIST, read_json
from patch_sources import patch_sources
from validate_poe2_only import audit


class StructureTests(unittest.TestCase):
    def test_local_documentation_links_resolve_in_the_repository(self):
        for doc in (ROOT / "README.md", *sorted((ROOT / "knowledge").glob("*.md"))):
            for link in re.findall(r"\]\(([^)#\s]+)(?:#[^)]*)?\)", doc.read_text(encoding="utf-8")):
                if link.startswith(("https://", "http://", "mailto:")):
                    continue
                target = (doc.parent / link).resolve()
                with self.subTest(document=doc.name, link=link):
                    self.assertTrue(target.is_relative_to(ROOT) and target.exists())

    def test_public_text_has_no_local_user_paths(self):
        private_path = re.compile(r"(?:[a-z]:[/\\]+users[/\\]+|(?<![a-z0-9:])/(?:home|Users)/[^/\s]+/)", re.I)
        patterns = ("AGENTS.md", "README.md", "knowledge/*.*", "reports/*.*", "data/*.json",
                    "web/src/**/*.ts*", "web/public/data/*.json")
        for pattern in patterns:
            for path in ROOT.glob(pattern):
                if path.is_file() and private_path.search(path.read_text(encoding="utf-8")):
                    self.fail(f"Ruta de usuario en {path.relative_to(ROOT)}")

    def test_patch_notes_are_portable(self):
        with patch.dict(os.environ, {"POE2_NOTES_ROOT": ""}):
            info, local = patch_sources(ROOT)
            self.assertEqual(local, ROOT.parent / "personal/poe2-patch-notes")
            self.assertTrue(info["publicLiveUrl"].startswith("https://"))
        with patch.dict(os.environ, {"POE2_NOTES_ROOT": str(ROOT / "other")}):
            self.assertEqual(patch_sources(ROOT)[1], ROOT / "other")

    def test_public_guide_is_audited_without_writing_snapshots(self):
        result = audit(ROOT, read_json(BLACKLIST))
        self.assertTrue(result["passed"], [v["file"] for v in result["violations"]])
        for file in ("web/src/components/monk/MonkEndgame.tsx", "web/src/components/lich/LichGuide.tsx",
                     "web/src/components/trade/TradeView.tsx", "web/src/components/shared/MarketUI.tsx"):
            self.assertIn(file, result["filesScanned"])


if __name__ == "__main__":
    unittest.main()

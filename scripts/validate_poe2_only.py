"""Audit generated reports and data against the repository's PoE2 rules."""

import sys

from collect_market import BLACKLIST, DATA, ROOT, forbidden_patterns, read_json, timestamp, utf8_console, write_json

SCAN_PATTERNS = ("reports/*.md", "reports/*.json", "data/*.json", "knowledge/*.md",
                 "README.md", "web/index.html", "web/src/**/*.ts", "web/src/**/*.tsx")


def audit(root, blacklist):
    excluded = {path.replace("\\", "/").casefold() for path in blacklist["excludedPathsFromScan"]}
    forbidden = forbidden_patterns(blacklist)
    paths = {path for pattern in SCAN_PATTERNS for path in root.glob(pattern) if path.is_file()}
    files_scanned = []
    violations = []
    for path in sorted(paths):
        relative = path.relative_to(root).as_posix()
        if relative.casefold() in excluded:
            continue
        files_scanned.append(relative)
        with path.open(encoding="utf-8") as file:
            for line_number, line in enumerate(file, start=1):
                for term, pattern in forbidden:
                    for match in pattern.finditer(line):
                        violations.append({
                            "file": relative,
                            "line": line_number,
                            "termId": term["id"],
                            "match": match.group(),
                            "reason": term["reason"],
                        })
    return {
        "generatedAt": timestamp(),
        "passed": not violations,
        "filesScanned": files_scanned,
        "violations": violations,
    }


def main():
    utf8_console()
    result = audit(ROOT, read_json(BLACKLIST))
    write_json(DATA / "poe2_audit.json", result)
    print(f"Auditoría Cero-PoE1: {'aprobada' if result['passed'] else 'fallida'} "
          f"({len(result['filesScanned'])} archivos, {len(result['violations'])} infracciones).")
    for violation in result["violations"]:
        print(f"  {violation['file']}:{violation['line']} — {violation['match']}", file=sys.stderr)
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

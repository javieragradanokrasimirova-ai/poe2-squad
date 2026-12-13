// Read the personal Path of Building export or the numeric columns of the
// visible ladder. No network requests, page internals, cookies or clipboard.
(() => {
  const page = document.body?.innerText || "";
  if (/Just a moment|Verify you are human|Checking your browser|Access denied/i.test(document.title))
    return { error: "access" };
  if (location.pathname.includes("/character/")) {
    const field = document.querySelector("input[readonly], textarea[readonly]");
    if (!field?.value || !page.includes("IMPORT CODE FOR PATH OF BUILDING")) return null;
    const lines = page.split("\n").map(line => line.trim());
    const [account, character] = location.pathname.split("/").slice(-2).map(decodeURIComponent);
    const matches = text => lines.some(line => line.toLowerCase() === text.toLowerCase());
    if (!matches(account.replace(/-(\d+)$/, "#$1")) || !matches(character)
        || !matches("Conquerors of Wraeclast League")) return { error: "identity" };
    const level = page.match(/\bLevel (\d+) (?:Lich|Witch)\b/);
    const last = lines.indexOf("LAST FETCHED");
    const age = last < 0 ? "" : lines[last + 1] || "";
    const elapsed = age.match(/^(a|an|\d+) (second|minute|hour|day|week|month)s? ago$/i);
    const seconds = { second:1, minute:60, hour:3600, day:86400, week:604800, month:2592000 };
    const ageSeconds = elapsed ? (Number(elapsed[1]) || 1) * seconds[elapsed[2].toLowerCase()]
      : /just now|a few seconds ago/i.test(age) ? 0 : null;
    if (!level || field.value.length > 200000) return { error: "format" };
    return { code: field.value, level: Number(level[1]), ageSeconds };
  }
  const found = page.match(/Found ([\d,]+) characters?\./);
  if (!found) return null;
  const total = Number(found[1].replace(/,/g, ""));
  if (!total) return { total, rows: [] };
  const table = document.querySelector("table");
  if (!table || table.rows.length < 2) return null;
  const headers = [...table.rows[0].cells].map(c => c.innerText.trim().split("\n")[0]);
  const indexes = ["Level", "ES", "EHP", "DPS"].map(name => headers.indexOf(name));
  if (indexes.some(index => index < 1)) return { error: "format" };
  const parse = cell => {
    const match = cell?.innerText.trim().replace(/,/g, "").match(/^(\d+(?:\.\d+)?)([kmb]?)$/i);
    return match ? Math.round(Number(match[1]) * ({ k:1e3, m:1e6, b:1e9 }[match[2].toLowerCase()] || 1)) : null;
  };
  const rows = [...table.rows].slice(1, 101).map(row => indexes.map(i => parse(row.cells[i])));
  return { total, rows };
})()

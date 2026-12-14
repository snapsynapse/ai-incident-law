import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { prepare } from "../scripts/prepare-q3-graph.mjs";
import { projectFilingDates } from "../scripts/lib/q3-filing-dates.mjs";
import { checkTemporal } from "../scripts/check-of-temporal.mjs";

const root = new URL("../", import.meta.url);
const expected = new Map([
  ["aiel-2022-011-court-of-claims-proceeding", "2015-09-09"],
  ["aiel-2023-002-proceeding", "2022-02-22"],
  ["aiel-2024-017-proceeding", "2024-01-18"],
  ["aiel-2024-017-federal-removal-proceeding", "2024-03-04"],
  ["aiel-2026-020-proceeding", "2026-05-28"]
]);
const cutoff = "2026-09-30";

test("dated export removes only unsupported filing claims across aggregates, API, routes and MCP", t => {
  const temp = mkdtempSync(path.join(tmpdir(), "ail-filing-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const base = path.join(temp, "withdrawal"), out = path.join(temp, "dates");
  const first = prepare(base);
  const report = prepare(out, { filingDates: true });
  assert.deepEqual(report.counts, first.counts);
  assert.equal(first.filing_dates, undefined);
  assert.equal(report.filing_dates.unknown.length, 68);
  assert.deepEqual(new Map(report.filing_dates.supported.map(r => [r.id, r.date])), expected);
  const read = (dir, name) => readFileSync(path.join(dir, "api/v1/of", name + ".json"));
  const prior = JSON.parse(read(base, "proceedings")).proceedings;
  const rows = JSON.parse(read(out, "proceedings")).proceedings;
  assert.equal(rows.length, 73);
  for (const kind of ["index", "authorities", "allegations", "parties", "determinations", "tombstones"]) {
    assert.deepEqual(read(out, kind), read(base, kind), kind);
  }
  const determinations = JSON.parse(read(out, "determinations")).determinations;
  assert.deepEqual(checkTemporal({ proceedings: rows, determinations }, { referenceDate: cutoff }).violations, []);
  const calls = [];
  for (const [i, row] of rows.entries()) {
    const original = { ...prior[i] };
    if (expected.has(row.id)) {
      assert.equal(row.filed_date, expected.get(row.id));
      assert.equal(row.filing_date_source, row.filed_date);
    } else {
      assert.ok(report.filing_dates.unknown.includes(row.id));
      delete original.filed_date;
      delete original.filing_date_source;
    }
    assert.deepEqual(row, original);
    const api = read(out, "records/" + row.id);
    assert.deepEqual(JSON.parse(api), row);
    assert.deepEqual(api, readFileSync(path.join(out, new URL(row["@id"]).pathname)));
    calls.push(JSON.stringify({ jsonrpc: "2.0", id: i + 1, method: "tools/call",
      params: { name: "get_obligation_first_record", arguments: { kind: "proceedings", id: row.id } } }));
  }
  const neusom = determinations.find(d => d.id === "aiel-2024-008-determination");
  assert.equal(neusom.issued_date, "2024-03-08");
  assert.ok(report.filing_dates.unknown.includes("aiel-2024-008-proceeding"));
  assert.ok(report.filing_dates.unknown.includes("aiel-2022-011-proceeding"));
  assert.ok(!rows.some(p => p.ai_incident_law_record_id === "AIEL-2026-019"));

  mkdirSync(path.join(out, "scripts"));
  const server = path.join(out, "scripts/mcp-server.js");
  copyFileSync(new URL("scripts/mcp-server.js", root), server);
  const replies = execFileSync(process.execPath, [server], {
    cwd: temp, input: calls.join("\n") + "\n", encoding: "utf8"
  }).trim().split("\n").map(line => JSON.parse(line));
  assert.equal(replies.length, rows.length);
  assert.equal(new Set(replies.map(r => r.id)).size, rows.length);
  for (const reply of replies) {
    assert.deepEqual(JSON.parse(reply.result.content[0].text).data, rows[reply.id - 1]);
  }
});

test("a different stage, altered record or stale evidence cannot supply a filing date", () => {
  const { proceedings: rows } = JSON.parse(readFileSync(new URL("api/v1/of/proceedings.json", root)));
  const mata = rows.find(p => p.id === "aiel-2023-002-proceeding");
  const changed = patch => rows.map(p => p === mata ? { ...p, ...patch } : p);
  for (const patch of [{ filed_date: "2023-06-22" }, { procedural_stage: "appeal" }, { heardBy: [] }]) {
    assert.throws(() => projectFilingDates(changed(patch), cutoff), /Changed proceeding/);
  }
  assert.throws(() => projectFilingDates(rows.filter(p => p !== mata), cutoff), /Missing reviewed/);
  assert.throws(() => projectFilingDates([...rows, mata], cutoff), /duplicate/);
  for (const [suffix, error] of [[".body", /Original evidence/], [".txt", /Extracted evidence/],
    ["q3-filing-dates.json", /evidence map/]]) {
    const read = file => file.endsWith(suffix) ? Buffer.from("[]") : readFileSync(new URL(file, root));
    assert.throws(() => projectFilingDates(rows, cutoff, read), error);
  }
});

import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { digest, hash, readRegular } from "./source-admission.mjs";
import { isValidIsoDate } from "../staleness-report.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
// Pin the source/act/stage decisions separately from the editable historical
// filing_date field. Any expansion requires review of the evidence map.
const planHash = "9ca618c4911aef289a516e2ec2d026ec0536f2df940e5cabfae34f18d8895bbb";

export function projectFilingDates(rows, cutoff, read = file => readRegular(root, file)) {
  const plan = JSON.parse(read("ops/q3-filing-dates.json"));
  assert.equal(digest(plan), planHash, "Filing evidence map changed");
  assert.equal(cutoff, "2026-09-30");
  const pending = new Map(plan.map(item => [item.id, item]));
  assert.equal(pending.size, plan.length);
  const seen = new Set();
  const supported = [];
  const unknown = [];
  const proceedings = rows.map(row => {
    const { id, filed_date, filing_date_source } = row;
    assert.ok(!seen.has(id) && row["@type"] === "of:Proceeding" &&
      row["@id"] === "https://aiincidentlaw.org/proceeding/" + id + ".json", "Invalid or duplicate proceeding");
    seen.add(id);
    const entry = pending.get(id);
    if (!entry) {
      // Even a full day in the native field may refer to an order or a
      // different forum. Suppress the fallback and its source-string alias.
      unknown.push(id);
      const result = { ...row };
      delete result.filed_date;
      delete result.filing_date_source;
      return result;
    }
    assert.equal(digest(row), entry.proceeding_sha256, "Changed proceeding: " + id);
    assert.ok(isValidIsoDate(entry.date) && entry.date <= cutoff &&
      entry.date === filed_date && entry.date === filing_date_source, "Unsupported filing date: " + id);
    assert.equal(hash(read(entry.original)), entry.original_sha256, "Original evidence changed: " + id);
    const text = read(entry.text);
    assert.equal(hash(text), entry.text_sha256, "Extracted evidence changed: " + id);
    assert.equal(text.indexOf(entry.date_text), entry.byte_offset, "Filing locator changed: " + id);
    pending.delete(id);
    supported.push({ id, date: entry.date, event: entry.event, locator: entry.locator,
      url: entry.url, observed_at: entry.observed_at, original_sha256: entry.original_sha256 });
    return row;
  });
  assert.equal(pending.size, 0, "Missing reviewed proceeding");
  return { proceedings, report: { supported, unknown } };
}

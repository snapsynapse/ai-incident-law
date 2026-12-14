// Prepare an isolated review tree. Do not overwrite a release, the default
// projection, its fingerprints or evidence of the previous identities.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { projectFilingDates } from "./lib/q3-filing-dates.mjs";
import { historicalProjection, graphIndex, loadRetirementPlan } from "./build-obligation-first.mjs";
import { retireSwanson } from "./lib/swanson-retirement.mjs";
import { loadInputs, reviewEdition } from "./review-edition.mjs";

const site = "https://aiincidentlaw.org/";
const bytes = value => JSON.stringify(value, null, 2) + "\n";

export function prepare(destination, { filingDates = false } = {}) {
  const inputs = loadInputs();
  const review = reviewEdition(...inputs);
  const plan = loadRetirementPlan();
  assert.equal(review.edition_as_of, plan.edition_as_of);
  assert.equal(review.records.find(r => r.id === plan.record)?.disposition, "historical-only");
  const candidate = retireSwanson(historicalProjection(inputs[0], inputs[1]), plan);
  const index = graphIndex(candidate, inputs[0].generated_at);
  // Stage two must never change the graph used for the isolated OF withdrawal.
  let dates;
  if (filingDates) {
    dates = projectFilingDates(candidate.proceedings, review.edition_as_of);
    candidate.proceedings = dates.proceedings;
  }
  // Only write into a newly created directory, with paths validated above.
  mkdirSync(destination, { mode: 0o700 });
  function write(relative, value) {
    const file = path.join(destination, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes(value), { flag: "wx" });
  }
  const { counts } = index;
  for (const [kind, rows] of Object.entries(candidate)) {
    write("api/v1/of/" + index.files[kind], {
      "@context": index["@context"], generated: index.generated, [kind]: rows
    });
    for (const row of rows) {
      write("api/v1/of/records/" + row.id + ".json", row);
      write(row["@id"].slice(site.length), row);
    }
  }
  write("api/v1/of/index.json", index);
  const report = {
    status: "review-only", edition_as_of: review.edition_as_of,
    historical_snapshot: index.generated, counts, retirement: plan,
    ...(dates && { filing_dates: dates.report }),
    limits: dates
      ? "Filing-date preview after Swanson retirement. All other data remains historical. No admission or publication approval."
      : "Swanson graph change only. Source admission, relationship migration and final edition acceptance are separate."
  };
  write("review.json", report);
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const filingDates = args[0] === "--filing-dates";
  if (filingDates) args.shift();
  if (args.length !== 1 || args[0].startsWith("-")) throw new Error("Supply one new output directory for local review");
  console.log(JSON.stringify(prepare(args[0], { filingDates }), null, 2));
}

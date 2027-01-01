// Apply only to the current projection. Preserve the exact historical graph
// for Q3 retirement and filing-date replays.
const rulingDates = new Map([
  ["AIEL-2026-023", "2026-04-03"], // Farris appellate opinion
  ["AIEL-2026-031", "2026-04-09"], // Wise ECF 84
  ["AIEL-2026-045", "2026-01-16"], // Hodges and Rieske order
  ["AIEL-2026-054", "2026-05-05"], // Payne opinion
  ["AIEL-2026-057", "2026-02-12"]  // CVTEK decision
]);

const relief = {
  "AIEL-2026-031": {
    source: "https://govinfo.gov/content/pkg/USCOURTS-lawb-4_25-bk-51132/pdf/USCOURTS-lawb-4_25-bk-51132-0.pdf",
    source_locator: "ECF 84, pp. 6–7, discussion and operative order",
    notes: "The court ordered Kathleen Wilson to pay the clerk $2,750 within ten days. It barred new bankruptcy filings and participation in other bankruptcy cases in that court pending proof to chambers of six hours of in-person education on AI in legal practice, including an hour each of ethics and professionalism. The discussion also refers to payment and generative AI. The court struck ECF 63, 67 and 78 and canceled the April 15 hearing. No completion or payment is inferred."
  },
  "AIEL-2026-057": {
    source: "https://gao.gov/products/b-423943%2Cb-423943.2",
    source_locator: "B-423943 and B-423943.2, closing discussion of nonexistent citations",
    notes: "GAO denied the procurement protest, declined to impose sanctions for the nonexistent citations and warned that future filings could lead to sanctions after consideration of the circumstances. The warning is distinct from the protest result."
  }
};

export function distinguishRulings(graph) {
  for (const row of graph.proceedings) {
    const date = rulingDates.get(row.ai_incident_law_record_id);
    if (!date || row.projection_basis !== "legacy-record-inference") continue;
    if (row.filed_date !== date || row.filing_date_source !== date) {
      throw new Error("Review changed filing evidence for " + row.id);
    }
    delete row.filed_date;
    delete row.filing_date_source;
  }
  for (const row of graph.determinations) {
    if (row.projection_basis !== "legacy-filing-status-inference") continue;
    const finding = relief[row.ai_incident_law_record_id];
    if (finding) Object.assign(row.remedy, finding);
    const limit = "The disposition is inferred from the indexed status. It does not establish a finding on a distinct allegation.";
    row.notes = finding ? limit : limit + " " + row.notes;
  }
}

# Roadmap

## Frozen operation and bounded correction queue
Sam selected frozen and unarchived on November 18, retaining the existing website, package and MCP artifacts, publishing frozen/as-of limitations and keeping correction/source-challenge issues open. [INTENT](INTENT.md) owns this component decision; the [operating record](ops/lifecycle-decision-candidate-2026-11-18.md) preserves retained evidence and delivery boundaries.
Recurring source-link collection is removed (merged to main 2026-11-19 in PR #18); its manual route remains for separately selected bounded corrections. The steward chose manual-only age reporting on December 13. The CLI and workflow dispatch remain available. The freeze itself made no external settings, publication, archive or source retrieval change. Older discovery, schema, calibration and feature priorities are kept under "Dormant pre-freeze record (not work orders)" below as historical proposals.
### Deferred qualification-preservation proposals
- Calibration eval: deterministic served-payload fixtures for undetermined AI attribution, allegation versus finding, legacy-unreviewed admission status, category versus statutory applicability and considered-but-declined matters. Assert qualifiers, confidence caps, admission state and unresolved receipt limits structurally, with a failing negative control for every safeguard. No LLM judge, paid inference, new records, source work or admission changes. Keep separate from the canonical gate until it demonstrates a real catch. Tests cannot establish legal accuracy, completeness or downstream reasoning quality.
- Structured terminal dispositions: a proposed candidate field with closed states `open`, `terminal-not-admissible`, `promoted`, `superseded`; decision date, closed rule, operative reason and explicit `reopen_if`. Preserve Maxwell (AIEL-CAND-013), Contreras (015) and Mullins (017) as terminal under existing policy. Preserve each native reopening condition: Maxwell is closed on the competing non-AI-mechanism merits and has no next verification step; hallmarks language alone cannot reopen it. Contreras may reopen only if a later published decision or disciplinary proceeding in the same matter introduces AI attribution into the record. Mullins may reopen only if a later order in the same proceeding establishes an actual AI-attributable defect. Without that qualifying new evidence, do not re-triage; do not label source-blocked candidates terminal by inference. Serve state through MCP/filter tools and validate against contradictory included promotion. Every edited candidate requires admission evidence unless a reviewed explicit contract exemption for steward reasoning is selected. Neither an exemption nor schema/MCP expansion is approved by this proposal.
- The calibration considered/declined case depends on structured dispositions. Backfill only the three established terminal decisions if this work is later selected; align methodology, validator, MCP and admission tests. CAND-033/034 and GLOB-023/024 remain open on source gate 2. Do not invent decisions for stalled records.
- These proposals remain dormant under the selected frozen lifecycle. Their former measurement-strategy context is not authority to build scoring infrastructure; component qualification preservation does not depend on that portfolio choice.

## September 30, 2026 edition

The [steward decisions](INTENT.md#q3-edition-decisions) settle Moffatt, Matos and Swanson. Keep the published snapshot and v1 classifications separate. Verify the resulting search visibility, identifier continuity, counts and exclusions before release. Source changes still require the [admission contract](ops/SOURCE-ADMISSION.md). AIEL-CAND-031 was already promoted to AIEL-2026-069 on September 22.

### Record-age reporting

Run the [offline diagnostic](README.md#maintainer-workflow) on demand. The former Monday 13:47 UTC schedule measured age without checking sources or sending notices. A future maintainer choosing to resume weekly reporting can restore that trigger in `.github/workflows/staleness-report.yml`, update the two manual-only assertions in the workflow and staleness tests, and verify a manual run before enabling recurrence. Keep source collection separate. Check the default branch and provider run history before claiming a schedule change is live.

## Standing maintenance cautions

- Newly blocked hosts, observed 2026-09-22: the Minnesota opinion archive
  (`mn.gov/law-library-stat`) and `fcfcoa.gov.au` both sit behind a Radware Bot Manager
  CAPTCHA that answers HTTP 200 with a challenge page, and `dccourts.gov` refuses a plain
  `urllib` user agent after its redirect while serving normally to a browser agent. A guessed
  `api.sci.gov.in` judgment path returned HTTP 200 with a zero-byte body. The October 1
  [DC Courts transport check](ops/evidence/source-link-access-2026-10-01.md) recovered the
  byte-identical retained PDF with an identified compatibility agent; the checker now
  retries that host's HTTP 403 once and still rejects denied or invalid retry content.
- Retained FTC and DOJ source-access limits, CourtListener 403s, the Murphy media mirror and
  the 64-record historical review inventory (`ops/evidence/historical-review-inventory-2026-09-06.json`)
  remain open. Work at most five matters per session.
- Failure notification currently relies on native GitHub failure email, accepted only for
  the two EveryAILaw and AI Tool Watch canaries. NAS hosting was declined and a disposable
  database was deferred. Do not pick a host silently.
- Before any release, refresh npm, registry and tag state from
  `https://aiincidentlaw.org/design/publication-state.json` rather than from source
  documentation. As of 2026-11-19 the published version is 0.4.4.

## Current state

The repository currently serves a static, portable research site backed by a canonical JSON dataset and a generated browser bundle.

Current dataset buckets:

- `included`: records ready for public presentation in the main site
- `review`: candidates that need verification, source hardening, or scope decisions
- `global`: non-US or cross-jurisdiction candidates that need additional translation, sourcing, or normalization

## Decision rules

- Favor portability over stack complexity
- Favor source quality over record count
- Favor explicit scope boundaries over broad inclusion
- Favor reproducibility over convenience

## Dormant pre-freeze record (not work orders)

Nothing below is scheduled. It is retained as the pre-freeze planning record; selecting any item requires a new owner decision under INTENT.md.

### Pre-freeze priorities

#### 0. Deepen PAICE Legal Graph semantics

- Migrate representative matters from display-field inference to curated `legal_graph` projections
- Add typed claimants, respondents, and asserting parties where primary sources identify them
- Link pre-decision Allegations to concrete allegedly violated Obligations when the source supports the nexus
- Represent common-law duties and remedial Obligations recognized or imposed by adjudicative Determinations
- Add legal identifier crosswalks after the procedural projection is source-complete

#### 1. Tighten dataset inclusion discipline, done 2026-08-19

Three questions that had been resolved case by case each sweep are now settled rules in
INTENT.md, documented for contributors on the public methodology page, and enforced by
`npm run test:admission-policy`:

- Outcome valence: a matter is admitted on the established AI-attributable defect, not on
  the severity of the consequence. Rulings that decline to sanction or exclude are admissible.
- AI attribution: criterion 1 is satisfied when the primary source itself discusses AI in
  connection with the defect, bounded by requiring that discussion to be in the source and
  that no competing non-AI mechanism is established.
- Jurisdiction and language: `global` is review for non-US matters, a queue rather than a
  destination; jurisdiction is not a criterion and source language does not block admission.

Exclusion rules for adjacent controversy remain as they were in INTENT.md "Out of scope".

#### 2. Improve source rigor

- Prefer primary public records where they exist
- Add archived or stable source locations where practical
- Reduce dependency on secondary reporting for records that can be upgraded to primary-source status

##### Outstanding source gaps

Tracked here rather than in maintainer tooling so they survive without it. Verified 2026-09-09.

**Aggregator-primary backlog (0 records).** No included record cites an aggregator in
`public_record_link`. `npm run test:admission-policy` holds that empty baseline, so a new
aggregator-primary record fails the build.

On 2026-09-09, AIEL-2024-001 moved to the issuing tribunal's retained final-decision PDF.
On 2026-09-01, AIEL-2023-002 moved to its PDF-verified RECAP sanctions order,
AIEL-2024-003 moved to the authenticated GovInfo copy supplied by the Second Circuit,
and AIEL-2017-012 moved to the Arkansas Judiciary's official November 2017 appellate update.

The larger backlog this replaced is clear: no record in any bucket now cites the discovery
tracker as a source, in any field. A regression test keeps it that way.

**Blocked by access, not by effort.** Two are outside what automated retrieval can reach:

- A free **CanLII API key** would unblock AIEL-GLOB-015, AIEL-GLOB-017 and AIEL-GLOB-019,
  and future Canadian records without an accessible issuing-body copy. CanLII serves HTTP
  403 behind a CAPTCHA to all scripted access.
- **SAFLII** serves HTTP 403 on every path, so South African matters are browser-only. This
  alone holds AIEL-GLOB-018 and the M J Molawa candidate. There is no API alternative.

**Candidates held on sourcing alone**, each admissible in principle under the current
criteria: AIEL-CAND-026 (NYSCEF returns 403; New York trial level has no automated route),
AIEL-CAND-027 (New York Official Reports lag Westlaw by weeks — re-check the slip-opinion
index rather than treating it as permanently unsourced), AIEL-CAND-028 (courts.wa.gov),
AIEL-CAND-029 (PACER), AIEL-GLOB-018, AIEL-GLOB-019, AIEL-GLOB-020.

**Historical research gaps.** The December 13 decisions above govern Moffatt, Matos and Swanson. Earlier admission packets retain their original questions. Other recorded gaps include the following.

- AIEL-2024-015 (Parks v. McCormac): whether a Rule 41 dismissal was entered after the
  2024-09-05 settlement filing, and a primary source for the removal date. RECAP holds
  nothing after Dkt. 126 and the CourtListener docket page blocks scripted access.
- AIEL-2026-020 (CNN v. Perplexity): Perplexity's motion to dismiss Counts II-V (ECF 30,
  filed 2026-08-21) is fully briefed. In an October 23, 2026 letter (ECF 42), retained with
  a receipt, Perplexity's counsel reported filing its reply and requested oral argument. No
  ruling has been verified. Notes-only update candidate once a court order exists.

##### Known coverage gaps

Named by a quarterly cross-category probe on 2026-08-16 and not yet worked. None had an
admissible primary source at the time; all are worth a targeted pass:

- **Character.AI is absent from the corpus entirely**, despite the January 2026
  Google/Character.AI settlements. The most conspicuous gap.
- Florida AG v. OpenAI Global (FDUTPA, filed 2026-06-01); Winters v. OpenAI (SF Superior,
  ChatGPT Health); Gavalas v. Google (N.D. Cal., Gemini wrongful death); three Grok deepfake
  matters.
- **Brazil is unrepresented.** A TJSP appeal surfaced on 2026-08-19 with a fine and a bar
  referral, but its PDF is image-only and needs the OCR path in item 5 below.
- Under-represented categories: deepfake civil suits, generative-AI defamation past the
  Walters v. OpenAI posture, AV wrongful-death actions, AI companion harm, healthcare AI
  denial, AI content-moderation suits.

##### Historical curation cadence, dormant since 2026-11-18

The corpus is curated, not crawled. Court and agency filings lag public indexing by 7 to 21
days, so a sweep run immediately after the previous one mostly re-reads what it already saw.

- Next incident sweep: on or after **2026-09-02**, to catch matters filed 16 to 19 August
  that had not indexed when the last sweep ran.
- Next cross-category probe (non-hallucination categories): around **November 2026**. These
  categories reliably return leads rather than admissible records; budget them as such.

#### 3. Stabilize schema expectations

- Keep `included` records normalized for consistent rendering
- Preserve candidate-only fields for `review` and `global` without forcing premature normalization
- Document which fields are required for publication versus queue management

#### 4. Improve publication quality

- Methodology and scope boundaries: done. `docs/methodology.html` is the public note and
  `.github/ISSUE_TEMPLATE/record_correction.md` is the correction and submission route.
- Consider a record detail view if the current card layout becomes too compressed

#### 5. Benchmark OCR backends against legal-document evidence fields

Keep the portable extraction order as `pdftotext` for native text, followed by
`pdftoppm` and Tesseract for image-only pages. DeepSeek-OCR may supplement difficult
layout interpretation, but generative OCR must not independently establish a caption,
docket number, entry number, filing date, citation, quotation, or disposition.

Run an isolated bake-off before changing the default:

- Compare plain Tesseract, Tesseract with OCRmyPDF preprocessing, and PP-OCRv6
- Retain DeepSeek-OCR as a supplemental layout and text-recovery comparator
- Use representative fixtures covering clean scans, skew and rotation, low-resolution
  docket headers, tables and appendices, and mixed native-text/scanned PDFs
- Score exact-field recall for caption, docket, entry, filing date, citations, amounts,
  and disposition, plus character error rate, latency, memory, installation burden,
  offline operation, and cross-platform portability
- Keep expected case criteria out of model prompts so the test cannot leak the answer
  into OCR output
- Require a candidate to improve difficult-page fidelity without reducing header recall
  or weakening reproducibility before it can replace Tesseract
- Record the fixture manifest, ground truth, commands, model versions, raw outputs, and
  adoption decision in the repository

### Cross-component routing

- **2026-09-22, to EveryAILaw.** Two judicial AI-use instruments surfaced inside judgments
  admitted or queued by this corpus: India's draft Regulations for Use of Artificial
  Intelligence in Courts, 2026, referenced in AIEL-GLOB-023, and the Federal Circuit and
  Family Court of Australia's practice direction on AI use effective 2026-05-29, referenced
  in AIEL-GLOB-024. Routed as a lead note to that repository's local queue rather than as a
  data change: both bind courts and practitioners rather than private-sector AI developers
  or deployers, so whether EveryAILaw tracks judicial-administration instruments at all is a
  steward question there, and neither instrument's own text has been retrieved. No entry was
  written on EveryAILaw's behalf.

### Verified but unsourced, from the 2026-09-22 sweep

Four matters cleared gate 1 against their orders but have no citable original reachable by
automated retrieval. Each is drafted as a candidate rather than a record, carries no source
URL, and states its gap in `reason_for_review`; their receipts record mirror provenance under
the rule in `ops/SOURCE-ADMISSION.md`. Each is admissible on the merits; the block is
sourcing alone.

- **AIEL-GLOB-023 Gadiya v. Union of India**, 2026 INSC 947 (Supreme Court of India, 2026-09-02). The
  Court found in its own voice that a customs officer's Order-in-Original relied on
  authorities that "appear to be a hallucination of AI"; the order and the Rs 425.28 crore
  penalty were set aside and remanded to a different officer. Adjudicator-side, but the
  adjudicator is a quasi-judicial administrative officer rather than a judge. A guessed
  `api.sci.gov.in` path returned HTTP 200 with a zero-byte body, so the e-copy route is
  unresolved; the signed PDF carries a digital signature block that may expose one.
- **AIEL-GLOB-024 Dey v Minister for Immigration and Citizenship (No 2)**, [2026] FedCFamC2G 1799
  (2026-09-14). The practitioner admitted eleven hallucinated authorities, six in the
  judicial-review submissions and five in the costs submission. Costs of $6,700 against the
  applicant and $9,600 personally against the practitioner. The Court expressly declined to
  refer him to the regulator, having made no finding of unsatisfactory professional conduct
  and holding referral to be an administrative act any party could take independently. That
  **departs from** AIEL-GLOB-020 (Asif), where referral was held impossible because a lay
  litigant owes no professional duty, and is the reason this matter is worth admitting.
- **AIEL-CAND-033 Asiedu v. Eastlund** (Minn. Ct. App., 2026-09-08). Self-represented appellant admitted
  using AI as a research tool without verifying citations; $2,341.25 awarded as respondents'
  costs and fees under the district court's inherent authority, a fee-shift rather than a fine.
- **AIEL-CAND-034 State ex rel. Schnell v. Richardson** (Mo. Ct. App. E.D., No. ED114731, 2026-09-08).
  Counsel's show-cause response stated she used generative AI to research authorities and
  failed to verify them; $1,750 in fees payable to the opposing private parties. The judge
  named in the caption is the respondent by writ convention only and used no AI.

### Cross-repo mitigation queue

What this repository owes the PAICE legal graph is recorded in
`ops/CROSS-REPO-MITIGATION-2026-09-14.md`: the coverage limit on case-to-law links, making
source-review scope visible for selected records, candidate coordination with the private
EveryAILaw runner, and the three assigned evals. The durable specification lives in the
Foundation workspace; read it before implementing.

### External supply comparison

The 2026-09-22 Moonshots review asked each Legal Graph component whether external sources
already serve what it maintains. This repository's answer, from one bounded matter
(AIEL-2023-002 Mata v. Avianca) against the tracker, CourtListener/RECAP and GovInfo, is in
`ops/EXTERNAL-SUPPLY-COMPARISON-2026-10-11.md`. Candidate recommendation: narrow, do not
replace. Discovery stays with the tracker and document hosting with RECAP, as now; the
proceeding/allegation/determination layer, published refusals, admission state and receipts
remain this repository's contribution. All three terminal not-admissible candidates appear
in the tracker, which is the clearest evidence that substitution would reintroduce
overclaim. Open owner choices: adopt the recommendation, add a non-source crosswalk to
tracker rows and CourtListener docket ids, and sequence the structured-dispositions and
calibration-eval proposals ahead of any narrowing.

### Known projection gaps

- AIEL-2026-019 is a historical lead with five graph retirement notices. Its original
  receipt gap remains. AIEL-2026-020 has a retained complaint and receipt but no curated
  `proceedings` projection. Fixture F15-06 in `tests/fixtures/of-traversal-fixtures.json`
  uses that active allegation to test the inferred proceeding and retired determination.
  The subsequent ECF 42 letter falls outside the Q3 edition.
- As of 2026-09-22, only 3 of 62 Determination/Proceeding pairs were day-precise on both sides, so the temporal
  check mostly reported unknown. Curating `issued_date` on Determinations is the lever.

### Medium-term improvements

- Add archive or snapshot references for fragile sources. Partly done: reviewed changes
  retain source bytes under `data/admission/raw/`; unchanged legacy records do not.
- Changelog and release cadence: done (CHANGELOG.md, RELEASE_CHECKLIST.md).
- Issue templates for data corrections and source challenges: done.
- Methodology note describing inclusion and exclusion logic: done.
- Add a machine-readable JSON schema once field usage stabilizes further
- Consider whether `data.js` should remain committed long term or become a deploy artifact

### Not a priority right now

- Model-assisted matter-review triage. Proposed 2026-09-22 and deferred the same day behind
  the selected EveryAILaw, Siteline and PAICE pilots. Reopen only with evidence of a review
  bottleneck and a named reviewer. Exact-URL identity matching stays deterministic; any
  experiment runs in an isolated `experiments/` replay and must not touch `data/data.json`,
  generated projections or admission policy. Paid inference remains unapproved.
- Framework migration
- Complex build tooling
- Database backend
- Client-side persistence
- Search infrastructure beyond the current local bundle

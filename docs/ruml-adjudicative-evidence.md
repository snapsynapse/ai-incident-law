# Connecting adjudicative records to a RUML rulemap

Status: explanatory guidance, 2026-12-18. Synthetic example only. Nothing in this document is an AI Incident Law record, and no build or discovery routine reads it. The corpus is frozen (see `INTENT.md`, "Frozen operating state"). This page adds no record, source, receipt or date.

This page explains what evidence an AI Incident Law proceeding, allegation or determination needs before it can be connected to an obligation that a RUML rulemap represents. It builds on the Obligation-First (OF) [RUML quickstart](https://github.com/snapsynapse/obligation-first/blob/main/reference/ruml-quickstart.md), [crosswalk](https://github.com/snapsynapse/obligation-first/blob/main/reference/crosswalks/ruml.md) and [synthetic fixture](https://github.com/snapsynapse/obligation-first/tree/main/reference/fixtures/ruml-v1), which pin RUML 1.0.0 at upstream commit `d2ac818f6ed87c2bcf5b69430adf2efa8ba3c6a4`. That fixture's fictional Requirement says: when a request is eligible and its evidence is complete, Example Review Office must send an acknowledgement. Its rulemap evaluates only those two trigger conditions.

## Four different connections

These four connections are not interchangeable. Each needs its own evidence, and none implies the next.

| Connection | How it is expressed | What it needs | What it does not establish |
|---|---|---|---|
| General category association | Determination `anchors` an EveryAILaw ObligationCategory | An editorial judgment that the matter concerns the duty concept | That any specific duty applied, was breached, or was considered by the tribunal |
| Direct obligation anchor | Determination `anchors` a specific Obligation | Source text in which the tribunal interprets or applies that duty | That the duty is operative elsewhere, or that a rulemap encodes it correctly |
| Authoritative constraint | Determination `constrains`, `recognizes` or `imposes` an Obligation, Term, Instrument or Determination | Source text in which the tribunal limits, recognizes or creates legal effect | Anything about facts outside the issuing authority's competence |
| Computed condition result | A RUML result for the encoding referenced by the Obligation's `executableEncoding` | Pinned rulemap, inputs, mode and evaluator identity | Any legal act, finding, liability or applicability |

Every current AI Incident Law determination with `obligation_first_anchors` uses the first kind. Those links support topic discovery. They don't say that a statutory duty applied, and they don't connect a matter to any rulemap.

## Evidence needed before an adjudicative act reaches a rulemap

To connect a proceeding to an obligation a rulemap represents, all of the following must be sourced. A gap anywhere stops the connection at the last link that is supported.

1. **The authoritative act.** A Determination with its `issuedBy` Authority, issue date, source and locator. An adjudicative disposition needs a non-empty `decides`.
2. **Allegation versus finding.** The Allegation records what a party asserted. The Determination's disposition records what the tribunal decided. A confirmed, partial, rejected or dismissed disposition each says something different about the allegation, and an allegation alone never supports an anchor.
3. **The specific duty in the tribunal's own words.** The source must identify the duty and interpret, apply, recognize, impose or constrain it. A reviewer's view that a statute "obviously" applies is not evidence. Without that text, the connection stays at most a category association.
4. **A source-backed obligation record.** The Instrument, Term and Obligation carry their own issuer, source, lifecycle, operative and enforcement status. A ruling about a duty doesn't change those values unless the ruling itself constrains them.
5. **A bounded encoding link.** The Obligation's `executableEncoding` (`kind: other`, artifact URI and version) states which question the rulemap answers, for example trigger conditions only. Keep the OF identity separate from RUML file and node UUIDs.
6. **Inputs traceable to findings.** If anyone evaluates the rulemap against a matter, each input must trace to a dated finding or to evidence the tribunal accepted. Missing facts stay unknown (`undefined`), never false. When a computed result disagrees with the tribunal, the tribunal's act governs. The disagreement is a question about the encoding or the facts, not a correction to the determination.

## Synthetic positive example

Everything below is fictional. The IRIs use `example.org`, and `evidence_type` is `synthetic-fixture`. Fictional Requester A tells the fictional Example Review Tribunal that Example Review Office never acknowledged an eligible, complete request. The fictional decision text reads: "The request was eligible and complete. Section 1 required the Office to send an acknowledgement, and it did not."

```json
{
  "@context": "https://obligationfirst.org/v1/context.jsonld",
  "@type": "of:Allegation",
  "@id": "https://example.org/ruml-demo/allegation/no-acknowledgement",
  "text": "Requester A asserts that Example Review Office did not acknowledge an eligible, complete request.",
  "asserted_by_party": ["https://example.org/ruml-demo/party/requester-a"],
  "allegedly_violates": ["https://example.org/ruml-demo/obligation/acknowledge"],
  "source": "https://example.org/ruml-demo/decision#complaint",
  "evidence_type": "synthetic-fixture"
}
```
```json
{
  "@context": "https://obligationfirst.org/v1/context.jsonld",
  "@type": "of:Determination",
  "@id": "https://example.org/ruml-demo/determination/no-acknowledgement",
  "issuedBy": ["https://example.org/ruml-demo/authority/review-tribunal"],
  "issued_date": "2026-01-15",
  "decides": ["https://example.org/ruml-demo/allegation/no-acknowledgement"],
  "disposition": "confirmed",
  "anchors": ["https://example.org/ruml-demo/obligation/acknowledge"],
  "source": "https://example.org/ruml-demo/decision#findings",
  "source_locator": "Synthetic decision, findings paragraph",
  "evidence_type": "synthetic-fixture"
}
```
The direct anchor to the Requirement is supported here only because the fictional decision text names Section 1 and applies it. The rulemap plays no part in creating the Determination. A RUML evaluation of the tribunal's two findings (eligible, complete) would return root `true`, which matches the tribunal on the trigger question only. The rulemap doesn't evaluate whether an acknowledgement was sent. That finding comes from the tribunal alone.

Without the sentence naming Section 1, the same decision could support at most a category association, and only as an editorial judgment.

## Synthetic negative example: a true result with no Determination

Example Review Office's own compliance team runs the rulemap on an internal request with `eligible: true` and `evidence_complete: true`, in complete mode. The root result is `true`.

No OF Determination results. There is no authoritative act: no issuing Authority, no Allegation decided, no disposition and no source for a legal outcome. The result shows only that the encoded trigger conditions were satisfied for the supplied inputs. It doesn't show that the duty was owed under operative law (the fixture Requirement is a draft and inactive), performed or breached.

What may be kept is application evidence outside the OF graph: the rulemap version and hash, the inputs, the mode, the evaluator identity and version, and the result. The quickstart says this directly: never create a Determination from a computed result without evidence of an authoritative legal act. The same holds when a result is `false` or `undefined`. A false result isn't a finding of non-applicability, and an undefined result isn't a finding of anything.

## Real records

This page uses no real matter. Applying this guidance to a real AI Incident Law record would be a correction under the existing admission rules (`ops/SOURCE-ADMISSION.md`), with its own receipt, retained source and generated-artifact checks. For a real record, all qualifications must be preserved, including undetermined AI attribution. Category anchors must not be promoted to direct anchors without the tribunal's own text.

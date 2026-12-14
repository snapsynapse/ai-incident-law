---
title: "AI Incident Law INTENT"
version: "0.8.0"
last_updated: 2026-12-13
status: working-hypothesis
description: "Standards-level strategy for the AI Incident Law dataset and reference site. Subscribes to portfolio-level working hypotheses. Defines stewardship principles, record admission criteria, frozen operating state, and contribution norms."
tags: [intent, strategy, ai-incident-law, regulation, standards]
---

# AI Incident Law INTENT

Project status: Inactive (repostatus.org), as of 2026-12-10.

Strategy for the AI Incident Law dataset and the aiincidentlaw.org canonical home. Scoped to the curated incident corpus, the static reference site, and surrounding maintainer tooling. Subscribes to portfolio-level working hypotheses (see https://github.com/snapsynapse/paice-foundation/blob/main/INTENT.md).

## Frozen operating state
Decided by Sam on 2026-11-18: freeze this corpus and keep the repository unarchived. Retain the existing website, npm package and MCP artifacts. Keep correction and source-challenge issues open. Public surfaces state that the corpus is frozen, with dataset snapshot date 2026-09-22. Record dates do not establish present legal currentness or completeness. Post-freeze corrections may change record content without changing `generated_at` or record dates; see CHANGELOG.md.
Recurring source-link collection is removed (committed 2026-11-18, merged to main 2026-11-19 in PR #18). Manual source-link tooling remains available only for an explicitly selected bounded correction/access packet; its availability does not authorize source retrieval or replay failed routes. On December 13 the owner chose manual-only record-age reporting. Retain local reports and manual dispatch. Neither verifies a source.
Routine discovery, expansion, quarterly coverage/source sweeps, annual recalibration and older roadmap features are dormant. Narrow evidence-backed corrections may be proposed via an issue or PR under existing admission rules. Freeze does not accept sources, settle unresolved attribution or legal questions, renew human dates, delete evidence, or close pending qualifications. Package/site retention is not a release, publication, unpublication or archival action.
The [operating record](ops/lifecycle-decision-candidate-2026-11-18.md) preserves the November freeze and the options considered at that time.

## Purpose

AI Incident Law is the curated public-record corpus of legal and regulatory matters involving AI-related incidents. It complements EveryAILaw (which tracks AI-specific laws and the obligations they create) and PubLedge (which provides civic recordkeeping protocols and template libraries) within the Regulation vector of the PAICE Portfolio.

The three components serve distinct audiences in the same vector:

- EveryAILaw: compliance teams, GRC, CISOs, CAIOs, in-house legal — what laws apply and what obligations they create.
- AI Incident Law: litigators, regulators, journalists, researchers — what has actually gone wrong, where, and what enforcement or litigation followed.
- PubLedge: state and local jurisdictions, civic technologists — protocol and templates for transparent civic recordkeeping.

Position within portfolio: AI Incident Law is the case-and-enforcement evidence layer that makes EveryAILaw's obligations concrete and PubLedge's recordkeeping templates useful. It is the portfolio's answer to "show me what has actually happened."

## Stewardship principles

1. Public record only. Every included record resolves to a primary or stable secondary public source. No private filings, no leaked material, no anonymous tips.
2. Source quality over record count. A small corpus of well-sourced records beats a large corpus of weak ones. Volume is not the goal.
3. Portable by default. The site has no runtime dependencies, no analytics, no persistent browser storage. Anyone can host a copy, fork the dataset, or reuse records under CC BY 4.0.
4. Time-stamped freshness. The dataset's `generated_at` field is displayed publicly. Records carry their own dates. Decay is visible.
5. Inclusion is reviewable. Every included record can be challenged, corrected, or moved to review or removed via an issue or PR.

## Record admission criteria

A candidate record is admitted to `included` when all of the following hold:

1. There is a public legal or regulatory matter directly involving AI-related conduct, output, or use.
2. The matter has at least one primary or reliable secondary public source.
3. The matter has resolved to one of: filed proceeding, regulatory action, settlement, judgment, consent decree, or formal investigation disclosure. Press coverage alone is not sufficient.
4. The record fields required for publication (jurisdiction, parties, AI-relevance, source URLs, date) are present and consistent.

Candidates failing any of the above stay in `review` until upgraded or in `global` if the jurisdiction is non-US and additional sourcing or translation is needed.

### Outcome valence is not an admission criterion

Decided 2026-08-19.

A matter is admitted on the strength of the established AI-attributable defect, not on the severity of what the tribunal did about it. A ruling that declines to sanction, declines to exclude, or excuses the conduct is admitted on the same terms as one imposing a penalty, and records what happened in `filing_status` and `reliance_or_harm` like any other record.

Two reasons this is the right line:

- The corpus is the portfolio's evidence layer for what has actually happened when AI systems fail. A corpus that admits only adverse outcomes systematically overstates the legal risk of AI use, because the cases where a tribunal looked at the same conduct and declined to penalize it are missing from the denominator. That makes the obligations EveryAILaw tracks look more settled than they are, which is a defect in the evidence layer itself, not merely a coverage gap.
- The corpus already works this way at the low end of the severity scale. `warned` and `admonished` are existing `filing_status` values, and AIEL-2026-057 is a GAO warning carrying no penalty at all. Admitting non-adverse outcomes continues an existing gradient rather than opening a new category.

The bound that keeps this from becoming unbounded: **an AI-attributable defect must be established in the primary source to the same standard criterion 1 requires for AI use itself.** A hallucinated citation, fabricated exhibit, or false output must actually have occurred and be attributable to AI in the record's own voice. Where the only established fact is that AI was used and no defect was found, there is no incident and the matter is not admitted. An allegation that failed is not a harm event, and admitting such matters would make the corpus unbounded as AI use normalizes.

Worked application of the rule:

- **Admissible in principle, held on sourcing**: In re Bard Implanted Port Catheter Products Liability Litigation (D. Ariz.). Hallucinated citations were present in the expert report; the court found the expert's explanation adequate and denied the motion to exclude. The defect is established, so the non-exclusion would be the record's outcome, not a reason to withhold the record. It remains review candidate AIEL-CAND-029 in `review` only because no citable original has been reachable (the order is known only from a Westlaw slip copy).
- **Not admitted**: Mullins v. Duquesne (W.D. Pa.). The court found the brief contained neither inaccurate, false, nor non-existent citations. Disclosed use of Claude plus an allegation that did not survive scrutiny is not an incident. The matter is retained in `review` as a citable limiting precedent and documented in `docs/methodology.html`; it is not expected to be promoted.

This decision is distinct from the question of matters where **AI use itself** is not established, which is settled separately below.

### Undetermined AI attribution

Decided 2026-08-19. This refines criterion 1.

Courts increasingly notice that a fabrication bears the hallmarks of AI while expressly declining to determine whether AI produced it, because attribution is unnecessary to the holding — fabricated authority is sanctionable either way. If the corpus required an affirmative AI finding, it would progressively blind itself to the most common judicial posture toward AI attribution precisely as that posture becomes dominant.

Criterion 1 is therefore satisfied when **the primary source itself discusses AI in connection with the defect**, whether as a finding, an observation of hallmarks, a hedged surmise, or a party explanation the tribunal recounts without rejecting. Two conditions bound this:

1. **The AI discussion must be in the primary source.** A third party's inference — a tracker tag, a news report, the corpus's own reading — is never a substitute. Where the source is silent on AI, there is no record to admit, however strong the fabricated-citation salience.
2. **AI must remain a live, undisplaced explanation.** Where the primary source establishes a **non-AI mechanism** for the defect, the matter is not an AI incident even if the tribunal also noted AI hallmarks. Deliberate human fabrication that merely resembles AI output is ordinary litigation misconduct and belongs elsewhere.

Records admitted on undetermined attribution carry the qualifier `(raised in the record; attribution not determined)` in `ai_system_name`, the tag `attribution-not-determined`, a `confidence_score` no higher than `medium`, and the tribunal's exact words quoted in `notes_on_resolution`. Their `error_description` and `reliance_or_harm` state the fabrication as the defect and must **not** assert that AI caused it.

Worked application of the rule:

- **Admitted**: Fuselier v. Riscassi (S.D. Miss.). Ordered to disclose his AI use, counsel explained that he had turned to Google web search and could not confirm the fictitious citation's source, saying he was "not certain it came from the AI preview" but that "it may have appeared there." The court recounted that account, admonished and warned him, and imposed no sanction. AI is raised in the record and remains undisplaced.
- **Not admitted, competing mechanism**: Maxwell v. Michael (S.D. Ind.). The court agreed the fabricated authority "contains the hallmarks of generative AI hallucinations," but held that "[w]hether or not Plaintiff used AI, his conduct remains sanctionable, as it represents a deliberate intent to fabricate," and recorded the litigant's own account that he composed the fake citations himself. Deliberate human fabrication is the operative finding; the AI hallmarks are displaced by it.
- **Not admitted, source silent**: H. C. v. Contreras (Cal. Ct. App.). A trial court copied a fictitious citation from counsel's brief into its ruling and was reversed. The opinion never mentions AI. The only AI link is a third party's inference, which criterion 1 does not accept.

Matters awaiting sourcing rather than a policy call under this rule include AIEL-CAND-028 and AIEL-GLOB-018, where the tribunal's own AI language is established but no citable original has been reachable.

### Jurisdiction and the `global` bucket

Decided 2026-08-19.

**`global` is not a jurisdiction bucket. It is `review` for non-US matters** — a staging queue for candidates that need translation, jurisdiction-specific framing, or normalization before they can be admitted. It is not a destination, and non-US records are not published from it: like `review`, it holds the candidate record shape rather than the admitted one.

It follows that **the four admission criteria are the only test, and jurisdiction is not among them.** A non-US matter that satisfies all four is admitted to `included` on exactly the same terms as a US one. There is no presumption that non-US matters remain in `global`, and a record whose only remaining gap is that it is not American has no remaining gap. The Q3 treatment of AIEL-2024-001 turns on the evidence for AI attribution, independently of its Canadian jurisdiction.

**Source language does not block admission.** Criterion 2 asks for a primary or reliable public source and says nothing about the language it is written in. Criterion 4 requires the record's publication fields to be present and consistent, which requires the **record** to be in English, the corpus's working language — not the source. A steward who can read the source well enough to write accurate English fields has satisfied criterion 4. Reading a translation requirement into the criteria would permanently exclude most of the EU, Latin America, and Asia, making a corpus that claims to be a global evidence layer structurally Anglophone.

Two conditions apply to a record admitted on a non-English source:

1. The operative language — the measure imposed, the finding of AI use — must be quoted **in the original** in `notes_on_resolution`, with an English rendering, so a reader can check the translation rather than trust it.
2. The source language must be recorded as a tag (`source-language-<language>`), preserving on promotion what the `global` shape carried in `source_language`.

`global` therefore holds a non-US candidate only while a real gap remains: no citable original, an unresolved procedural posture, framing that needs jurisdiction-specific work, or a source the steward cannot read accurately enough to write the fields. When the gap closes, the record is promoted.

Worked application of the rule:

- **Promoted**: Beslissing in de zaak 26-379/DB/LI/D, ECLI:NL:TADRSHE:2026:93 (Raad van Discipline 's-Hertogenbosch). All four criteria were satisfied on the official Dutch government publication; the record had been held only on the question of whether Dutch-language material needs translation first. It does not.
- **Correctly held**: the three Canadian candidates. AIEL-GLOB-015 has no citable copy of the reasons and its costs order is stayed pending appeal, so criterion 3 is unsettled; AIEL-GLOB-017 and AIEL-GLOB-019 have no reachable original at all. Each is held on a real gap, and none is held because it is Canadian.

Out of scope: speculative AI-risk commentary, AI ethics statements without legal or regulatory action attached, internal corporate disputes that have not surfaced publicly, and reputational controversy that has not produced a filing or formal action.

## Refresh cadence and gates

The corpus is frozen under the November 18 decision. The prior quarterly source-decay/coverage review and annual recalibration cadence is dormant. No automatic discovery or source refresh is selected.
Correction proposals remain open and require bounded evidence and existing admission review. A later material admission-criteria change or corpus expansion requires a new owner selection; freezing does not waive those gates.

## Contribution norms

Evidence-backed corrections and source challenges remain welcome under the MIT (code) / CC BY 4.0 (data) split. Routine new-record curation is dormant while frozen.

Selected correction candidates require:

- The candidate record in canonical JSON shape (see docs/data-schema.md)
- Public source URLs that pass the validator
- A short rationale for inclusion, including which admission criterion the record satisfies

Steward reviews submissions against this INTENT, the schema docs, and the admission criteria. Submissions that miss criteria stay in `review` with a note rather than being rejected outright.

Contributions from outside the current steward's product line are explicitly welcome. The dataset does not favor any particular legal or compliance product.

## Relationship to other components

- EveryAILaw (https://everyailaw.com/): tracks the laws and obligations. AI Incident Law tracks the cases and enforcement that interpret them. Cross-references where a record turns on a specific law.
- PubLedge (https://publedge.org/): provides the civic recordkeeping protocol. AI Incident Law records may be referenced by PubLedge implementations (e.g., a Utah JIA template that cites a relevant enforcement action).
- AI Posture (https://aiposture.org/): the unified governance framework. AI Incident Law records serve as evidence in Regulation-vector posture assertions where a specific incident applies to an organization's exposure.

## Governance

Stewarded by PAICE.work PBC. Transition to an independent steward (PAICE Foundation) is planned but not timed. See portfolio INTENT for transition logic.

Steward responsibilities:

- Maintain the canonical dataset and schema docs
- Triage record submissions against admission and refresh criteria
- Publish material changes transparently (CHANGELOG, ROADMAP)
- Own the canonical URL (aiincidentlaw.org) and its infrastructure

Non-responsibilities:

- Not legal advice
- Not a complete or exhaustive corpus
- Not a verdict or judgment about parties named in records
- Not a compliance product. Compliance frameworks live in EveryAILaw and downstream PAICE products.

## Status

Subscribes to: Measurement Authority, Calibration Compounding (both from the portfolio INTENT).

Note, 2026-09-22: whether measurement remains the portfolio's organizing proposition is an open question in the Moonshots review and is awaiting a decision from the portfolio owner. Foundation INTENT still centers both hypotheses, so this subscription stands today; do not assert it as settled without rechecking the portfolio record. Nothing in this component's admission criteria or stewardship principles depends on the outcome.

Current tier: working hypothesis.

The August 19, 2026 admission clarifications and November 18 freeze remain part of the project history. Routine source reviews remain dormant.

## Q3 edition decisions

On December 13, 2026 the steward selected a bounded retrospective edition through September 30, 2026 inclusive. Use actual legal and observation dates. A later source may document an earlier event. Separate subsequent developments from Q3 answers. Keep the September 22 snapshot, historical inclusion, original receipts, verification dates and existing releases intact. This policy does not certify the Q3 edition or change the meaning of the v0.4.5 dataset.

- **Proceeding dates.** A filing date needs evidence of the filing in that specific proceeding or procedural stage. A trial filing cannot supply an appeal date. An order date alone cannot establish when a proceeding began. Preserve the actual order dates, observation dates and historical values independently. Leave unsupported dates unknown and retain the original precision of partial dates in the historical record.
- **Moffatt v. Air Canada (AIEL-2024-001).** Preserve the stable ID and legal outcome as a searchable boundary example outside admitted AI-incident counts. The word “chatbot” alone does not meet criterion 1. The tribunal described automation without identifying the underlying technology. Its finding of negligent misrepresentation and C$812.02 order establish neither AI attribution nor payment. The exact proceeding filing date and appeal status remain unverified. See [2024 BCCRT 149](https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do), paragraphs 14, 28–32 and 44–46.
- **In re Anthony Matos (AIEL-CAND-032).** Retain as a non-admitted methodology example. The respondent reported generative AI use to learn procedure and denied using it to draft the brief. An AI training requirement cannot establish that AI caused the citation defects. The February 7, 2024 TTAB opinion in Cancellation No. 92077944 remains unretrieved. Reopen only if a primary source connects AI to the citation defects. See the [USPTO order](data/admission/raw/aiel-cand-032/uspto-final-order.txt), paragraphs 11–13 and 20(b), and the public reprimand.
- **Swanson v. IBM (AIEL-2026-019).** Historical lead only. Preserve filing evidence, the reported allegation and all stable identifiers, including the retired determination. Preserve the proceeding, allegation, case-specific party and sole-source authority URLs through retirement notices. This withdraws only the exported representations. Exclude the matter from v1 published incident records and counts. A docket title does not supply the answer text. The reviewed material lacks the complaint and answer texts and does not establish the screening technology, liability or September 30 procedural posture. See the [retained docket review](ops/evidence/docket-followup-2026-09-09.md#aiel-2026-019-swanson-v-ibm).

## Related docs

- README.md: site mechanics and maintainer workflow
- ROADMAP.md: frozen-state correction queue and dormant historical proposals
- docs/data-schema.md: dataset structure and field intent
- CONTRIBUTING.md: edit and review flow

## Exceptions to Repo Standards

- GitHub Pages still publishes from the repository root. The desired `/docs`
  state and URL-preserving migration sequence are recorded in
  `ops/pages-migration.md`; applying the source flip requires separate R2
  authority.
- `llms-full.txt` is not published. The compact `llms.txt` remains the supported
  agent index until a distinct full-corpus use case justifies another generated
  discovery artifact.

## Changelog

- 0.8.0 (2026-12-13): Record the Q3 cutoff, three v1 editorial dispositions and manual-only age reporting. Preserve the historical corpus and evidence.

- 0.7.1 (2026-11-24): Factual corrections only. Bard is held in `review` on sourcing, not admitted; the source-link cron removal is merged rather than a local candidate; post-freeze corrections can change record content without moving `generated_at`. No decision, criterion or principle change.
- 0.7.0 (2026-11-18): Records owner-selected frozen/unarchived operation, retained website/package/MCP and correction issues, local removal of recurring source-link collection, and dormant discovery/review cadence. Offline age schedule remains unselected; no corpus/admission/date change.

- 0.6.0 (2026-09-09): Reconciles the Status section with what actually happened: the 2026-08-19 criterion decisions are recorded as the last review, the next review is scheduled for Q4 2026, and the Moffatt attribution question is named as the pending criterion challenge rather than left implicit in a record's `needs_review` flag. No criterion changes.
- 0.5.0 (2026-08-20): Records the temporary root-published Pages exception and the intentional absence of `llms-full.txt`; the URL-preserving `/docs` migration remains separately gated.
- 0.4.0 (2026-08-19): Settles jurisdiction and the `global` bucket. `global` is `review` for non-US matters, not a publication destination; the four admission criteria are the only test and jurisdiction is not among them; source language does not block admission, bounded by requiring the operative language quoted in the original with an English rendering and the language recorded as a tag. Clarifying rather than widening or narrowing.
- 0.3.0 (2026-08-19): Adds the undetermined-attribution rule refining criterion 1. AI need not be affirmatively found; it is enough that the primary source itself discusses AI in connection with the defect, bounded by requiring the discussion to be in the source rather than inferred by a third party, and by excluding matters where the source establishes a competing non-AI mechanism. Admitted records carry an explicit attribution qualifier, tag, and confidence cap. Widening, so no dataset version bump is required.
- 0.2.0 (2026-08-19): Adds the outcome-valence rule to record admission criteria. A matter is admitted on the established AI-attributable defect, not on the severity of the consequence, so rulings that decline to sanction or exclude are admissible; matters where AI was used but no defect was found are not. Bounded by requiring the defect to be established in the primary source to the same standard as AI use itself. Widening rather than narrowing, so no dataset version bump is required under the recalibration gate below.
- 0.1.0 (2026-04-26): Initial INTENT. Codifies Regulation-vector positioning alongside EveryAILaw and PubLedge, public-record-only stewardship principle, admission criteria, refresh cadence, and steward responsibilities.

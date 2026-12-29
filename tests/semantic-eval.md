# Q3 claim and ruling evaluation

These nine cases test a reviewer's ability to separate claims, findings and relief through September 30, 2026 inclusive in Denver. A later retrieval can support an earlier event. The evaluation confers no source approval and changes no mapping.

Each case has two questions about scope and one choice between a supported summary and a plausible overstatement. The key selects the accepted answer in each pair. Reviewers should receive only the questions and the referenced evidence until they have answered.

## Running a review

Run `node tests/semantic-eval.mjs --questions` for the cases, evidence paths, passages and paired answers without the key. For each case, read the supporting material and select one alternative per question. Return one JSON object keyed by the nine case IDs. Each value must be an object with all three question names as keys and numeric choices of 0 for the first alternative or 1 for the second. Do not add explanations inside the object.

Save the response as `answers.json` and run `node tests/semantic-eval.mjs --score answers.json`. A wrong choice exits with status 1 and identifies the relevant decisions. Missing or malformed responses exit with status 2 without a score. Review every missed distinction against the supplied rubric and evidence. For free prose, a reviewer must also check attribution, dates and unsupported additions directly. A correct selection alone does not establish that a new paraphrase is accurate.

Running `node tests/semantic-eval.mjs` without arguments checks the fixture and scorer offline. It verifies the evidence hashes and selected text with whitespace normalized, then checks the answer key and reverses each answer independently. It does not run a model or certify the key. Changes to the alternatives, passages or key require independent source review.

## Evidence boundaries

The evidence references resolve within the corresponding admission receipt. The indexed agency extracts for Bauserman and Rite Aid include review notes. Read their source labels before quoting. Couvrette's earlier retained order supports the distinction between payments without resolving the ECF 212 and 215 discrepancy.

Payne remains held under decision 9. Its evaluation excerpt comes from [Payne v. The State, S26A0459, May 5, 2026, section 1, page 2](https://cases.justia.com/georgia/supreme-court/2026-s26a0459.pdf?ts=1777982645#page=2). The PDF reproduction has SHA-256 `37ef322d77c7d5a259e029e06ae9980acee30c3305902b350c19ff2c91ab209d`. The extract ends before a later inconsistent year reference in the opinion. The question concerns what the court requested. It does not resolve that date discrepancy or supply the original March directive. The standalone extract is evaluation material only.

Decision numbers refer to the [Obligation-First assessment](https://github.com/snapsynapse/obligation-first/blob/dc178a1d7165eb63a5020b74abc46d668b9a24b9/reference/reviews/source-be8555c/README.md).

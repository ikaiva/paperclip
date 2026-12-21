# 05 — Evaluation Experience

**Status:** Stage 5 — evaluation presentation model (website)  
**Purpose:** Define consistent, explainable evaluation representation across workspace, history, detail, and the extension (confirmed environment; extension UX design is a later phase).

## 1. Core rules

1. Score is never shown alone; it is paired with verdict, confidence, and reason path.
2. Verdict is not a hiring decision. UI copy: "Assessment" / "Evaluation result".
3. Mandatory requirements are evaluated separately from weighted score.
4. Knockout failure is visible and cannot be visually buried by score.
5. Missing evidence != failed. Unknown != failed.
6. Insufficient evidence is a first-class outcome.
7. Every evaluation shows the configuration version it was evaluated against.
8. Historical evaluations are immutable.
9. No candidate identity/profile data is displayed.

## 2. Verdict model

| Verdict | Meaning | Visual treatment | Usage note |
|---|---|---|---|
| Strong match | Meets key mandatory requirements with strong supporting evidence | Success/ink emphasis + "Strong match" label | Never "Hire" |
| Match | Meets mandatory requirements with adequate evidence | Positive label | — |
| Partial match | Some requirements met; meaningful gaps remain | Warning/amber label | — |
| Not recommended | Mandatory knockout or major gaps | Error/red label | Must show reason/knockout |
| Insufficient evidence | Cannot assess reliably | Neutral/slate label | Must show missing evidence |

All verdicts use label + icon/shape + color (not color alone). `Failed` is an evaluation **status**, not a verdict; failed records show no verdict and no score.

## 3. Confidence model

**[Proposal]** confidence scale (pending backend schema): High / Medium / Low / Unknown.

| Confidence | Meaning | UI |
|---|---|---|
| High | Sufficient evidence across key requirements | "High confidence" |
| Medium | Some gaps or ambiguity | "Medium confidence" |
| Low | Major evidence gaps/uncertainty | "Low confidence" |
| Unknown | Confidence not available | "Confidence unknown" |

Confidence must be shown near verdict and in detail.

## 4. Requirement result model

Each requirement row shows:

| Field | Values |
|---|---|
| Requirement | text |
| Type | Mandatory / Preferred |
| Result | Met / Partially met / Not met / Missing evidence / Unknown / Not assessed |
| Evidence | short non-identifying summary |
| Impact | Knockout / High / Medium / Low |
| Notes | explanation |

### Evidence states

| State | Label | Meaning |
|---|---|---|
| Supported | Supported | Evidence found in provided input |
| Partially supported | Partially supported | Some evidence, incomplete |
| Missing evidence | Missing evidence | No evidence provided/found |
| Contradicted | Contradicted | Evidence conflicts with requirement |
| Unknown | Unknown | Cannot determine from available input |

## 5. Evaluation detail layout

```text
[Back to evaluations]
Evaluation EV-2026-00124                  [Config v3 • published 2026-05-10]
Assessed 2026-05-13 09:58 UTC             Engine v1 • Rubric v1

Summary
┌──────────────────────────────────────────────────────────────┐
│ Verdict: Partial match    Score: 61/100    Confidence: Medium│
│ Explanation: Meets core backend skills, but evidence for     │
│ production PostgreSQL ownership and notice period is missing. │
│ Knockout: None                                                │
└──────────────────────────────────────────────────────────────┘

Mandatory requirements (2 met, 1 missing evidence, 0 not met)
- C# / .NET backend development — Met — Supported — "Recent backend role evidence present"
- SQL database experience — Missing evidence — Missing evidence — "SQL mentioned, production usage unclear"
- Notice period <= 30 days — Missing evidence — Missing evidence

Preferred requirements
...

Strengths / Gaps
Strengths: ...
Gaps: ...

Reasoning
Structured explanation text...

Metadata
Evaluation ID, role, config version, engine/rubric, timestamps, status.
```

## 6. Presentation in list/history

History row/card shows: timestamp, verdict, score (or `—` if insufficient), confidence, config version, status. No candidate name/id from platform.

## 7. Workspace summary presentation

- Use counts by verdict and "needs attention" patterns.
- Show "Insufficient evidence" as neutral category, not failure.
- Show "Failed" separately from "Not recommended".
- Always include version scope label.

## 8. Intelligence presentation

- Aggregates grouped by config version by default.
- Comparison mode requires explicit selection and label: "Comparing v2 and v3 — configurations differ."
- Suppress small cohorts; show "Not enough data to display this breakdown."
- No unique-candidate counts.

## 9. Copy patterns

Use:
- "Assessment result"
- "Evidence found / Missing evidence / Contradicted / Unknown"
- "Recruiter decision"
- "Evaluated against Configuration vN"
- "This result was not recalculated after later configuration changes."

Avoid:
- "Hire / Reject" (as system decision)
- "AI decided"
- "Candidate is lying" / accusatory language
- "No evidence means no skill"

## 10. Error/exception presentation

| Case | Presentation |
|---|---|
| Failed evaluation | "Evaluation failed" + safe reason + timestamp + version; no score/verdict |
| Insufficient evidence | Verdict shown as Insufficient evidence; gaps list required |
| Missing config version metadata (should not happen) | Block display and show data integrity error |
| Retention removed | "This evaluation is no longer available due to retention policy." |

## 11. Extension reuse

Extension compact card must reuse: verdict label, score, confidence, top 2-3 reasons, knockout/missing-evidence state, config version, "Open in Paperclip" link. Same wording and color semantics.

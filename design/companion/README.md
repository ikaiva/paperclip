# Paperclip’s quiet companion

[View the character sheet](preview.html) · [SVG master](companion.svg) · [Validation](validation.md)

The companion waits at the edge of the work. A strip curls back over a muted sage body, borrowing the return stroke from the horizontal paperclip. Two small feet settle on a surface. A folded corner lifts once in greeting. There is no mouth, speech bubble, attention tracking, badge or connection to an assessment. The character has no public name or independent voice.

## Choosing a silhouette

I compared three pixel sketches at 16 and 192 pixels. These are design judgements pending user research. Read each column as the trade-off observed in the sketch.

| Criterion | Curled crest, selected | Folded peak | Side coil |
|---|---|---|---|
| Recall | Open return above the head | Simple wedge | Spiral at the back |
| Warmth | Low stance, small side fold | Soft but slightly startled | Familiar snail posture |
| Originality | A bent strip becomes a creature | Resembles a cat ear | Resembles a shell |
| Small sizes | Curl stays open | Peak disappears into body | Negative spaces crowd |
| Brand | Repeats the clip and stepped type | Refers to a page | References the clip less directly |
| Hiring context | Quiet, off-centre gaze | Reads more like a toy | Animal metaphor suggests speed |
| Range | Move the fold while keeping the face neutral | Gestures change the outline considerably | Shell dominates the gesture |

The leading edge of the illustration provides a seat without moving the hero text or placing the character inside a candidate record. It leaves the proof, scores and controls clear. Each of the seven mock interfaces, the application pool and the certainty panel has one companion on its outside edge. The eight additional poses stay still, shrinking to 24px on mobile. No character appears inside an individual record or beside a decision control.

## Artwork and use

Draw in whole cells on a 16 × 16 grid. Keep the crest at rows 1–4, the one-cell opening, a compact body, two one-by-two eyes and a baseline at row 14. Leave at least one cell of clear space on each side. Feet may sit on an existing edge. Use 16px minimum, then 24, 32, 48 or larger multiples of 16 for editorial work. Use the simplified icon for dense interfaces. Avoid arbitrary stretching. Use light surfaces, a muted sage #737D76 body, paper #F3F1E9 eyes and a muted eucalyptus #A9B7AA fold. Monochrome eyes are transparent. Keep the existing surface tokens and typefaces.

Each view can be used directly, e.g. `companion.svg#help`. The 176 × 16 master holds eleven cells with shared paths. Positions for a CSS background sized to 1100% by 100% run from 0% to 100% in 10% steps. The landing page clips a strip and translates it by whole cells. This keeps one image URL across the greeting. Only the popup uses the static icon fragment. No fonts, scripts or external resources are embedded.

| Cell | View | When to use |
|---|---|---|
| 0 | idle | Resting fold. Web setup header only when there is no assigned role. Also the landing fallback. |
| 1 | welcome | Slightly raised fold. Once on hero entry and static on regular simulated sign-in. |
| 2 | listening | Still, angled towards content. Reserved for an actual conversation. Never track a person. |
| 3 | pause | Feet tucked. The certainty panel and expired session. |
| 4 | help | Extend the fold only for requested help. Reserved until a corresponding interaction exists. |
| 5 | interruption | Neutral stance alongside the existing unavailable sign-in notice and recovery controls. |
| 6 | completion | Lowered farewell fold. Reserved for neutral departure. Never tie this to a verdict, submission quality or the disconnected waitlist. |
| 7 | mono | Single ink for print on a light stock. |
| 8 | icon | Popup, authenticated and loaded with no role. Hidden with its parent during loading, sign-out and role selection. |
| 9 | blink | A single 96ms blink within the settling motion. Never loop it. |
| 10 | hidden | Blank reference only. Omit the element in product code. |

### Component and motion

Use the existing HTML and CSS composition model. The web template helper `companion(state, size)` takes fixed state and size inputs. Unknown inputs, including hidden, yield empty markup. Each caller controls visibility. CSS backgrounds are decorative, unfocusable, pointer-transparent and outside the accessibility tree. An absent SVG leaves the same reserved dimensions. Never make its state the only source of information. No live announcements or accessible label are needed for this decorative use. Keep meaningful labels on existing product content. The popup uses an empty CSS pseudo-element on the existing role message. No manifest, worker or content script changes.

On landing, the first visible desktop entry waits for the existing 480ms reveal, turns by four degrees while lifting the fold, then takes a single 2.5% breath and blinks. The two synchronized transform tracks last 2400ms in total. Idle then stays still indefinitely. Scrolling out, backgrounding, reducing motion or switching to the mobile layout ends the greeting and releases the observer and listeners. There is no replay on anchor navigation. Below 768px, with reduced motion, without observer support or without JavaScript, the CSS fallback stands still. The app and popup always use still poses. No timers, storage, data subscriptions, progress simulation, microphone access or per-frame JavaScript.

All three applications ship separately. Edit only the master here, then run `node design/companion/sync.cjs` and `node design/companion/sync.cjs --check`. Copies are byte-equivalent apart from platform line endings. Existing run and build commands stay the same. Keep frame order aligned with the web helper and landing keyframes.

## Future interview behavior and language

There is no candidate-facing interview or recording flow. The master specification distinguishes recruiter interview questions from conducting an interview. This table is a future handoff only. Current product mascot messages are an empty set. Retain existing authoritative UI text. The following is a closed set of proposed phrases for future review, never generated text. The actual product must identify any AI assessment independently, explain timing and provide real recovery actions. Omit language inconsistent with actual conditions.

| Real interface event | Pose and proposed text |
|---|---|
| Entry | Welcome once. “Welcome. Take a moment to get comfortable.” |
| Instructions | Idle. “We’ll walk you through the process.” |
| Before an untimed answer | Pause. “There’s no need to rush.” Omit if there is any time limit. |
| Answering | Listening, still and silent. No reaction to text, sound, gaze or response quality. |
| Silence or explicit pause | Pause, no prompt, timer or repeated motion. Never infer uncertainty from silence. |
| Assistance requested | Help next to existing instructions. No unsolicited text. |
| Actual interruption | Interruption. “Something interrupted the session. Let’s get you back.” Show the specific error and recovery action separately. |
| Confirmed end | Completion once. “That’s everything. Thank you for your time.” |
| Feedback, ranking, scoring, recruiter action, absent context | Hidden. No message. |

A technical interruption takes precedence over greeting or help. Return to the actual current state after recovery. Never infer completion from a timeout. Never promise fairness, confidentiality, acceptance or an outcome. Do not persist or log interaction content or use it to animate the character.

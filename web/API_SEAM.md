# Website API Seam

**Purpose:** Keep the website views independent of where authoritative state comes from.  
**Current implementation:** `web/api.js` enforces domain rules in memory.  
**Target implementation:** A real client for `/api/v1` described in `architecture/DATA_AND_API_CONTRACTS.md`.

The app calls `window.PCWebAPI`. Views never mutate role, configuration, lifecycle, active-assignment, or evaluation records directly. That is what allows the UI to be connected to a real backend later without rewriting the route and render layer.

## Current surface

| Method | Current mock behaviour | Target API contract |
|---|---|---|
| `data` | Fictional seed plus in-memory mutations. | Response cache/view model hydrated from `/api/v1/me`, `/api/v1/roles`, `/api/v1/active-role`, history/intelligence endpoints. |
| `byId(id)` | Finds a role in the view model. | Local lookup from hydrated role list or `GET /api/v1/roles/{roleId}`. |
| `activeRole()` | Returns the single role with `active === true`. | `GET /api/v1/active-role`; explicit no-active-role response when absent. |
| `isAssignmentEligible(role)` | `lifecycle === 'Active'`. | Same rule enforced again by the backend. |
| `publishedConfig(role)` | Reads the immutable snapshot for `latestPublishedVersion`. | `GET /api/v1/roles/{roleId}/configurations/{versionId}`. |
| `setActiveRole(roleId)` | Clears existing assignment, then assigns an Active role. | `PUT /api/v1/active-role` with `{roleId}` and conflict handling via `assignmentVersion`. |
| `clearActiveRole()` | Clears assignment; no replacement. | `DELETE /api/v1/active-role`. |
| `transitionLifecycle(roleId, action)` | Handles activate, reactivate, restore, pause, archive. Pause/archive clear assignment. | Corresponding `/activate`, `/pause`, `/archive`, `/restore` POST endpoints. |
| `createRole(config, meta)` | Creates Draft role with initial unpublished draft. | `POST /api/v1/roles`; server creates Draft. |
| `saveDraft(roleId, payload)` | Stores proposed configuration separately from published versions. | `PATCH /api/v1/roles/{roleId}` or configuration-draft endpoint. |
| `discardDraft(roleId)` | Removes unpublished draft. | Draft-discard contract or equivalent server-side operation. |
| `publishVersion(roleId, stale, payload)` | Blocks stale publish, validates required fields, snapshots a new immutable version. | `POST /api/v1/roles/{roleId}/configurations` with expected version for optimistic concurrency. |
| `reset()` | Restores fictional seed. | Demo-only; no production equivalent. |
| `SUPPRESSION_MIN` | Proposed threshold `10`. | Server-side privacy policy value once D10 is signed off. |

## Invariants the seam must preserve

1. **Backend authority:** The real client cannot decide role truth locally. Server responses win.
2. **One active role:** Exactly one assignment or an explicit no-active-role state.
3. **Active lifecycle only:** Draft, Paused, and Archived roles cannot be assigned.
4. **Publishing is separate:** Assignment, lifecycle activation, and configuration publication are independent operations.
5. **Immutable versions:** Publishing snapshots configuration. Historical evaluations are never recalculated.
6. **Conflict protection:** Stale configuration publishes are blocked before mutation.
7. **No identity data:** Requests and view models must not include candidate names, profile text, emails, phones, URLs, or attached CV text.
8. **Explicit states:** Loading, empty, error, unavailable, expired, and unauthenticated states must remain visible where applicable.

## Replacing the mock

1. Create `web/api-client.js` that implements the same public surface with `fetch`, JSON camelCase, credentials, and error mapping.
2. Replace the `api.js` script tag in `index.html` with `api-client.js`.
3. Keep `data.js` only as seed/fixture data for tests; never load it in the production bundle.
4. Make each method return or resolve to the same shape the views already consume. If the API is asynchronous, convert render calls to await API results inside a small controller layer rather than mutating views ad hoc.
5. Enforce all invariants again server-side. The seam is a UI boundary, not the security boundary.
6. Run `tests/validate.js` after adapting its data setup to fixtures. The 89 checks remain the regression baseline.

## Out of scope for this seam

- Evaluation creation requests; those originate from the extension or a future web action and must use `POST /api/v1/evaluations`.
- Profile-audit payloads and attached CV text.
- Retention/deletion jobs and admin operations.
- Managed IdP integration and session lifecycle.
- Brand asset changes.

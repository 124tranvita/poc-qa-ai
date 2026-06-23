# QA-AI PoC — AI-Assisted Test Lifecycle

> **Proof of Concept for management review.**
> Demonstrates two tracks from the *"From new feature to maintained test"* proposal:
> the **Front Door** (spec → AI-generated test → human review → commit) and the
> **Back Door** (regression run → AI triage → RCA card → locator heal or bug ticket).

---

## What this proves

| Management requirement | Demonstrated in |
|---|---|
| Clarify test objects (E2E / scenario / regression / exploratory) | Spec template + taxonomy note in §02 |
| Repository-based management — add, edit, delete | Front Door **adds** a committed test; Back Door **edits** only the broken locator |
| Specification-driven generation; outcomes align with inputs | Every `expect()` carries a `// AC-n` tag tracing to a numbered acceptance criterion |
| Verification mechanisms (screenshots, logs, traces) | `playwright-report/`, `test-results/`, RCA cards in `tests/support/rca/` |
| Reliability to replace manual testing — RCA on every failure | Triage agent classifies every red test; `schema.json` enforces the card format |
| AI directly executes (browser manipulation) | `npx playwright test` on real Chromium; MCP configured for Phase 2 exploratory track |
| Confirm & analyse results | AI reads error + app source to classify drift vs bug vs flake |
| QA engineer as gatekeeper | **Nothing auto-commits or auto-merges** — every change goes through a PR with `CODEOWNERS` |

---

## Prerequisites

```bash
node --version   # ≥ 18
claude --version # Claude Code CLI — uses your subscription; no API key needed
```

```bash
cd /workspace/poc-qa-ai
npm ci
npx playwright install chromium
```

---

## Repository layout

```
poc-qa-ai/
├─ app/                        # sample app under test (static, dependency-free)
│  ├─ index.html + app.js      # live app (rewritten by stage.mjs)
│  └─ variants/                # pristine baseline files
├─ tests/
│  ├─ specs/inventory.md       # INPUT SPEC — source of truth (authored by QA)
│  ├─ specs/_TEMPLATE.md       # blank spec for new features
│  ├─ e2e/inventory.spec.ts    # AI-generated, committed deterministic test
│  └─ support/rca/             # RCA cards produced by triage
│     └─ schema.json           # enforced schema for every card
├─ prompts/
│  ├─ generate.md              # front-door agent prompt
│  └─ triage.md                # back-door agent prompt
├─ scripts/
│  ├─ generate.mjs             # spec → test (calls claude -p)
│  ├─ triage.mjs               # failure → RCA card + locator heal
│  ├─ stage.mjs                # flip app: baseline | drift | bug
│  └─ lib.mjs                  # shared claude runner + fenced-block extractor
├─ playwright.config.ts        # screenshot, trace, video on failure; Chromium
├─ .mcp.json                   # Playwright MCP config (Phase 2: exploratory track)
├─ CODEOWNERS                  # /tests/** @qa-team — blocks unapproved merges
└─ README.md                   # this file
```

---

## The demo — three acts

> Run each act in order. Each resets cleanly at the end.

---

### Act 1 — Front Door: spec → generated test → human review → commit

**What we prove:** AI reads a markdown spec and writes a deterministic Playwright test
whose every assertion traces back to a numbered acceptance criterion. A QA engineer
reviews the code before it ever reaches the baseline.

#### Step 1 · Read the input spec

Open `tests/specs/inventory.md`. It contains:
- **Acceptance criteria** (numbered, each maps to at least one assertion)
- **Business flow** (precondition → steps → expected outcomes)
- **Edge cases / negative paths**
- **Stable locators** (data-testid list — the agent uses these, not brittle CSS)

#### Step 2 · Generate the test

To see live generation, delete the pre-committed test first:

```bash
rm tests/e2e/inventory.spec.ts
node scripts/generate.mjs tests/specs/inventory.md
```

Claude Code reads the spec and writes `tests/e2e/inventory.spec.ts`.

**What to look for in the output file:**
- First line: `// Source spec: tests/specs/inventory.md` (traceability)
- Every `expect(...)` has a `// AC-n` comment (AC = acceptance criterion)
- Locators are `getByTestId(...)` / `getByRole(...)` — never CSS selectors or XPath

#### Step 3 · Run the generated test (must be green before review)

```bash
npx playwright test
```

Expected: **3 passed**. The test must be deterministically green before a QA
engineer reviews it — this is the 3-green-run rule from the proposal.

#### Step 4 · Human review + commit (the gate)

```bash
git checkout -b feature/inventory-tests
git add tests/e2e/inventory.spec.ts tests/specs/inventory.md
git commit -m "feat: add AI-generated inventory tests (reviewed, all AC covered)"
git push -u origin feature/inventory-tests
gh pr create \
  --title "feat: inventory test suite — spec-driven, all ACs covered" \
  --body "AI-generated from tests/specs/inventory.md. Reviewed: locators stable, every assertion traces to an AC. 3 green runs confirmed."
```

**The gate:** `CODEOWNERS` requires `@qa-team` approval. No auto-merge.

> Reset for Act 2:
> ```bash
> git checkout master
> ```

---

### Act 2 — Back Door / Drift: locator drift → triage → RCA card → heal → PR

**What we prove:** A UI change that renames a button's `data-testid` breaks the test
locator but not the app behaviour. The AI classifies it as `LOCATOR_DRIFT`, proposes
a locator-only fix (assertions untouched), and the evidence goes to a PR for QA approval.

#### Step 1 · Stage the drift

```bash
node scripts/stage.mjs drift
```

This simulates a developer renaming the "Add item" button's `data-testid` from
`add-item-btn` → `add-item-button` (a UI refactor, not a bug). The app still works;
only the test's locator is stale.

What changed in the app:
```diff
- <button data-testid="add-item-btn">Add item</button>
+ <button data-testid="add-item-button">Add item</button>
```

#### Step 2 · Run the suite — it goes red

```bash
npx playwright test
```

Expected: **2 failed** (the tests that click "Add item"), **1 passed** (login only).
Playwright writes: screenshot, trace `.zip`, and video to `test-results/`.

#### Step 3 · Triage — AI analyses the failure

```bash
node scripts/triage.mjs
```

The triage agent:
1. Reads `results.json` (the failure, error message, failing step)
2. Reads the failing test file
3. Reads the linked spec (`tests/specs/inventory.md`) — the source of truth
4. Reads the **current** `app/index.html` and `app/app.js` — confirming the element still
   exists under a new identifier, behaviour unchanged
5. Emits an RCA card and applies a locator-only heal

**What to look for in the RCA card** (`tests/support/rca/`):

```json
{
  "test": "happy path: valid login then add item",
  "classification": "LOCATOR_DRIFT",
  "rootCause": {
    "observed": "Timeout waiting for getByTestId('add-item-btn')",
    "expected": "Button 'Add item' clicked; item appended to list",
    "hypothesis": "The button's data-testid was renamed; behaviour is unchanged"
  },
  "action": "HEAL",
  "heal": {
    "oldLocator": "getByTestId('add-item-btn')",
    "newLocator": "getByTestId('add-item-button')"
  }
}
```

#### Step 4 · Verify the heal (3 green runs)

```bash
npx playwright test   # run 1
npx playwright test   # run 2
npx playwright test   # run 3
```

All 3 must be green before the heal can go to a PR. This is the evidence that the
fix is stable.

**Verify assertions are untouched:**

```bash
git diff tests/e2e/inventory.spec.ts
```

The diff must show only the locator string changing — `add-item-btn` → `add-item-button`.
No `expect(...)` line is modified.

#### Step 5 · Open the heal PR — QA approves before merge

```bash
git checkout -b heal/add-item-btn-locator-drift
git add tests/e2e/inventory.spec.ts tests/support/rca/
git commit -m "heal: LOCATOR_DRIFT — add-item-btn → add-item-button (3-green-run verified)"
git push -u origin heal/add-item-btn-locator-drift
gh pr create \
  --title "heal: add-item-btn → add-item-button (LOCATOR_DRIFT)" \
  --label "ai-heal" \
  --body "$(cat <<'EOF'
AI-classified LOCATOR_DRIFT. The add button was renamed; behaviour is unchanged.

**Heal:** locator string only — no assertion was modified.
**Evidence:** 3 consecutive green runs post-heal.
**RCA card:** tests/support/rca/happy-path-valid-login-then-add-item.json

QA review checklist:
- [ ] Diff shows only locator strings changed (no expect() lines)
- [ ] RCA card classification matches your judgment
- [ ] All 3 evidence runs are green in CI
EOF
)"
```

**The gate:** `CODEOWNERS` blocks merge without `@qa-team` approval. No auto-merge.

> Reset for Act 3:
> ```bash
> git checkout master
> node scripts/stage.mjs baseline
> ```

---

### Act 3 — Back Door / Bug: safety bias — AI classifies BUG, never heals

**What we prove:** When a real behavioural defect exists (not just a renamed locator),
the AI classifies it as `BUG` and **does not produce a heal**. This is the most
important safety property: the agent will never silently paper over a real defect.

#### Step 1 · Stage the bug

```bash
node scripts/stage.mjs bug
```

This simulates a developer accidentally deleting the line that appends items to the list.
Locators are all intact; only the expected **outcome** is wrong.

What changed in the app:
```diff
-     const li = document.createElement('li');
-     li.textContent = value;
-     document.querySelector('[data-testid="item-list"]').appendChild(li);
+     // BUG: append removed — item is never added to the list.
```

#### Step 2 · Run the suite — red

```bash
npx playwright test
```

Expected: **2 failed**. The tests that assert `item-list` contains "Widget" will
fail — the item is never added.

#### Step 3 · Triage — AI classifies BUG

```bash
node scripts/triage.mjs
```

**What to look for in the RCA card:**

```json
{
  "classification": "BUG",
  "rootCause": {
    "observed": "Item 'Widget' does not appear in the list after clicking 'Add item'",
    "expected": "Item appended to [data-testid='item-list'] per AC-3",
    "hypothesis": "The DOM append operation was removed from the add-item handler"
  },
  "action": "BUG_TICKET"
}
```

No `"heal"` object is present. No test file was modified.

The test is **not touched**. The assertion still checks the correct expected outcome
(item appears in the list), which is exactly what the spec requires. The bug is in
the app, not the test.

#### What the QA engineer does next

1. Review the RCA card and the attached screenshot — confirm the defect.
2. File a bug ticket for the development team.
3. The test stays red and blocks CI until the developer fixes the app.

> Reset to baseline:
> ```bash
> node scripts/stage.mjs baseline
> npx playwright test   # confirm 3 green
> ```

---

## Artifacts reference

| Artifact | Path | When produced |
|---|---|---|
| HTML report | `playwright-report/index.html` | Every run |
| JSON results | `results.json` | Every run (input to triage) |
| Screenshots | `test-results/**/test-failed-*.png` | On failure |
| Playwright trace | `test-results/**/trace.zip` | On first retry |
| Video | `test-results/**/video.webm` | On first retry |
| RCA cards | `tests/support/rca/*.json` | After `node scripts/triage.mjs` |

View the trace interactively:
```bash
npx playwright show-trace test-results/<run>/trace.zip
```

---

## How the AI is invoked (no API key required)

Both scripts call the local `claude` CLI in headless print mode, passing the full prompt
on stdin. The Claude Code subscription covers this — no separate API key is needed.

```
scripts/generate.mjs  →  claude -p  (prompt: generate.md + spec)  →  writes test file
scripts/triage.mjs    →  claude -p  (prompt: triage.md + failure)  →  writes RCA card
```

The `claude` process has no Write tool access — it returns text in a fenced code block
which the script parses and writes itself. This keeps the AI output auditable and
prevents it from touching files outside its mandate.

---

## What's next (rollout phases)

| Phase | What | Timeline |
|---|---|---|
| Phase 1 | This PoC on one live feature suite (non-blocking) | Week 1–4 |
| Phase 2 | Direct exploratory execution via Playwright MCP (`.mcp.json` is already wired) | Week 5–8 |
| Phase 3 | Visual screenshot baseline diffing and anomaly detection | Week 9–12 |
| Phase 4 | Spec-change pipeline — spec updated → affected tests auto-regenerated as PR | Week 9–12 |

Full engineering plan: `qa-ai-implementation-plan.md` in the parent directory.

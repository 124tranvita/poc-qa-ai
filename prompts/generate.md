# Front-door generation prompt

You are a senior test automation engineer. Convert the INPUT SPEC below into a single,
runnable Playwright test file (TypeScript) for the `@playwright/test` runner.

## Hard rules
1. **Trace every assertion to the spec.** Put a `// AC-n` comment on the line of (or directly
   above) every `expect(...)` assertion, where `n` is the acceptance-criterion number it verifies.
   Every acceptance criterion must be covered by at least one assertion.
2. **Stable locators only.** Use `page.getByTestId(...)` (the spec lists the data-testid values)
   or `getByRole`. Never use brittle CSS/XPath, nth-child, or text-only selectors for actions.
3. **Use the configured baseURL.** Navigate with `await page.goto('/')`. Do not hard-code host/port.
4. **One file.** Organise as a `test.describe` with focused `test(...)` cases (happy path,
   negative login, empty-input edge case). Keep it deterministic — no arbitrary sleeps; rely on
   Playwright auto-waiting and web-first assertions (`toBeVisible`, `toHaveCount`, `toContainText`).
5. **No app changes.** You only write the test. Do not modify the app.

## Output format
Return ONLY the TypeScript file content inside a single fenced ```ts code block. No prose before
or after. The first line must be a comment: `// Source spec: <relative path to the spec>` and the
second a comment naming the feature.

# Feature: Inventory — login and add item
- **Version:** 2026-06-23
- **Owner:** QA Architect
- **Linked tests:** tests/e2e/inventory.spec.ts
- **App under test:** Acme Inventory (served at BASE_URL, default http://127.0.0.1:4173)

## Acceptance criteria
1. A user with valid credentials (username `qa`, password `secret`) can sign in; after sign-in the **Items** view is shown and the login view is hidden.
2. Signing in with invalid credentials keeps the user on the login view and shows the "Invalid credentials" error.
3. From the Items view, entering a non-empty item name and clicking **Add item** appends that item to the items list.
4. After a successful add, a success banner ("Item added") becomes visible.
5. Clicking **Add item** with an empty input adds nothing to the list and shows no success banner.

## Business flow
- **Precondition:** App loaded at BASE_URL; user is logged out; items list is empty.
- **Steps:**
  1. Enter username `qa` and password `secret`, click **Sign in** → Items view appears.
  2. Type `Widget` into the new-item input, click **Add item** → `Widget` appears in the list.
  3. Observe the success banner → "Item added" is visible.
- **Postcondition:** Items list contains exactly the items that were added.

## Edge cases / negative paths
- Empty item name → clicking **Add item** does nothing; list stays empty; no banner.
- Wrong password → "Invalid credentials" error shown; Items view never appears.

## Stable locators (data-testid — prefer these)
- `username`, `password`, `login-btn`, `login-error`, `login-view`
- `app-view`, `item-list`, `new-item-input`, `add-item-btn`, `success-banner`

## Recorder seed (optional)
```json
{ "steps": [
  { "action": "fill", "testid": "username", "value": "qa" },
  { "action": "fill", "testid": "password", "value": "secret" },
  { "action": "click", "testid": "login-btn" },
  { "action": "fill", "testid": "new-item-input", "value": "Widget" },
  { "action": "click", "testid": "add-item-btn" }
] }
```

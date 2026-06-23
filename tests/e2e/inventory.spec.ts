// Source spec: tests/specs/inventory.md
// Feature: Inventory — login and add item

import { test, expect } from '@playwright/test';

test.describe('Acme Inventory', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('happy path: valid login then add item', async ({ page }) => {
    // AC-1: valid credentials show Items view and hide login view
    await page.getByTestId('username').fill('qa');
    await page.getByTestId('password').fill('secret');
    await page.getByTestId('login-btn').click();

    // AC-1
    await expect(page.getByTestId('app-view')).toBeVisible();
    // AC-1
    await expect(page.getByTestId('login-view')).toBeHidden();

    // AC-3: adding a non-empty item appends it to the list
    await page.getByTestId('new-item-input').fill('Widget');
    await page.getByTestId('add-item-button').click();

    // AC-3
    await expect(page.getByTestId('item-list')).toContainText('Widget');

    // AC-4: success banner becomes visible after add
    // AC-4
    await expect(page.getByTestId('success-banner')).toBeVisible();
    // AC-4
    await expect(page.getByTestId('success-banner')).toContainText('Item added');
  });

  test('negative: invalid credentials show error and keep login view', async ({ page }) => {
    await page.getByTestId('username').fill('qa');
    await page.getByTestId('password').fill('wrong-password');
    await page.getByTestId('login-btn').click();

    // AC-2
    await expect(page.getByTestId('login-error')).toBeVisible();
    // AC-2
    await expect(page.getByTestId('login-error')).toContainText('Invalid credentials');
    // AC-2
    await expect(page.getByTestId('login-view')).toBeVisible();
    // AC-2
    await expect(page.getByTestId('app-view')).toBeHidden();
  });

  test('edge case: empty item input adds nothing and shows no banner', async ({ page }) => {
    await page.getByTestId('username').fill('qa');
    await page.getByTestId('password').fill('secret');
    await page.getByTestId('login-btn').click();
    await expect(page.getByTestId('app-view')).toBeVisible();

    await page.getByTestId('new-item-input').fill('');
    await page.getByTestId('add-item-button').click();

    // AC-5  (QA review fix: assert on list ITEMS, not the always-present <ul> container)
    await expect(page.getByTestId('item-list').locator('li')).toHaveCount(0);
    // AC-5
    await expect(page.getByTestId('success-banner')).toBeHidden();
  });
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// These tests use the live API and the demo accounts seeded by the backend.

async function signInAs(page, role) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: role, exact: true }).click();
  await expect(page.locator('.page-header h1')).toBeVisible();
}

async function expectNoSeriousA11yIssues(page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test('sign-in page is accessible and rejects a wrong password with a clear message', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expectNoSeriousA11yIssues(page);
  await page.getByLabel('Email').fill('student@example.test');
  await page.getByLabel('Password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
});

test('new students can register and land on their dashboard', async ({ page }) => {
  const email = `pw-${Date.now()}@example.test`;
  await page.goto('/');
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill('Playwright Student');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Strong@Pass1');
  await page.getByLabel('Confirm password').fill('Strong@Pass1');
  await page.getByRole('button', { name: 'Create account' }).last().click();
  await expect(page.getByRole('heading', { name: 'Hello, Playwright' })).toBeVisible();
});

test('student dashboard is accessible and fits a 360px screen', async ({ page }) => {
  await signInAs(page, 'Student');
  await expect(page.getByRole('heading', { name: 'Open now' })).toBeVisible();
  await expectNoSeriousA11yIssues(page);
  await page.setViewportSize({ width: 360, height: 780 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('teacher can open an exam and its publish checklist', async ({ page }) => {
  await signInAs(page, 'Teacher');
  await page.getByRole('link', { name: 'Exams' }).click();
  await page.getByText('Operating Systems — Mid-term').click();
  await expect(page.getByRole('heading', { name: 'Ready to publish?' })).toBeVisible();
  await expectNoSeriousA11yIssues(page);
});

test('admin sees the portal overview and user list', async ({ page }) => {
  await signInAs(page, 'Admin');
  await expect(page.getByRole('heading', { name: 'Portal overview' })).toBeVisible();
  await page.getByRole('link', { name: 'Users' }).click();
  await expect(page.getByRole('cell', { name: /student@example.test/ })).toBeVisible();
});

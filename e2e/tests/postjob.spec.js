const { test, expect } = require('@playwright/test');
const crypto = require('crypto');

test('authenticated user can post a job', async ({ page, request }) => {
  const unique = crypto.randomBytes(4).toString('hex');
  const email = `e2e+${unique}@example.com`;
  const password = 'password123';

  // Register and login via API to obtain token and userId
  const reg = await request.post('http://localhost:5000/api/auth/register', { data: { name: 'Poster', email, password } });
  expect(reg.ok()).toBeTruthy();
  const login = await request.post('http://localhost:5000/api/auth/login', { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const loginBody = await login.json();
  const token = loginBody.token;
  const userId = loginBody._id || loginBody.id;

  // Set localStorage before page load
  await page.addInitScript((t, u) => {
    localStorage.setItem('token', t);
    localStorage.setItem('userId', u);
  }, token, userId);

  // Go to post-job page
  await page.goto('/post-job');

  await page.fill('input[name="title"]', 'E2E Test Engineer');
  await page.fill('input[name="company"]', 'Playwright Inc');
  await page.fill('input[name="location"]', 'Remote');
  await page.fill('textarea[name="description"]', 'This is an automated test job posting.');

  // Listen for alert and navigation
  const [dialog] = await Promise.all([
    page.waitForEvent('dialog'),
    page.click('button:has-text("Post Job")')
  ]);
  expect(dialog.message()).toContain('Job posted successfully');
  await dialog.dismiss();

  // Verify redirected to jobs page
  await page.waitForURL('**/jobs', { timeout: 5000 });
});

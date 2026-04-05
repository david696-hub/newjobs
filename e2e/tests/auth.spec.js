const { test, expect } = require('@playwright/test');
const crypto = require('crypto');

test('user can register and login via UI', async ({ page, request }) => {
  const unique = crypto.randomBytes(4).toString('hex');
  const email = `e2e+${unique}@example.com`;
  const password = 'password123';

  // Create user via API
  const registerResp = await request.post('http://localhost:5000/api/auth/register', {
    data: { name: 'E2E Tester', email, password }
  });
  expect(registerResp.ok()).toBeTruthy();

  // Navigate to login page
  await page.goto('/');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await Promise.all([
    page.waitForNavigation({ url: /dashboard/ }),
    page.click('button:has-text("Login")')
  ]);

  // Verify token was stored in localStorage
  const token = await page.evaluate(() => localStorage.getItem('token'));
  expect(token).toBeTruthy();
});

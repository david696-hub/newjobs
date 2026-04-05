const { test, expect } = require('@playwright/test');
const crypto = require('crypto');

test('messages sent via API are visible to recipient in UI', async ({ page, request }) => {
  const uniqueA = crypto.randomBytes(4).toString('hex');
  const uniqueB = crypto.randomBytes(4).toString('hex');
  const emailA = `e2eA+${uniqueA}@example.com`;
  const emailB = `e2eB+${uniqueB}@example.com`;
  const password = 'password123';

  // Register both users
  const rA = await request.post('http://localhost:5000/api/auth/register', { data: { name: 'Alice', email: emailA, password } });
  const rB = await request.post('http://localhost:5000/api/auth/register', { data: { name: 'Bob', email: emailB, password } });
  expect(rA.ok() && rB.ok()).toBeTruthy();

  // Login A and send message to B via API
  const lA = await request.post('http://localhost:5000/api/auth/login', { data: { email: emailA, password } });
  const bodyA = await lA.json();
  const tokenA = bodyA.token;
  const idA = bodyA._id || bodyA.id;

  const lB = await request.post('http://localhost:5000/api/auth/login', { data: { email: emailB, password } });
  const bodyB = await lB.json();
  const tokenB = bodyB.token;
  const idB = bodyB._id || bodyB.id;

  // Send message from A to B via API
  const send = await request.post('http://localhost:5000/api/messages', {
    data: { receiver: idB, text: 'Hello from A to B' },
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  expect(send.ok()).toBeTruthy();

  // Now open UI as B and visit messages with A
  await page.addInitScript((t, u) => {
    localStorage.setItem('token', t);
    localStorage.setItem('userId', u);
  }, tokenB, idB);

  await page.goto(`/messages/${idA}`);

  // Wait for message text to appear
  await expect(page.locator('text=Hello from A to B')).toBeVisible({ timeout: 5000 });
});

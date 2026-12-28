import assert from 'node:assert/strict';
import { validateSignup, makeRecoveryCode, normalizeRecoveryCode, hashRecoveryCode, hashPassword, verifyPassword, rateLimit, nameBlocked } from '../server/auth.mjs';
process.env.RECOVERY_PEPPER = process.env.RECOVERY_PEPPER || 'test-pepper';

{
  assert.equal(validateSignup({ username: 'ab', password: 'password123', displayName: 'ok' }), 'Username must be 3-20 chars: letters, numbers, underscore.');
  assert.equal(validateSignup({ username: 'good_name', password: 'short', displayName: 'ok' }), 'Password must be at least 8 characters.');
  assert.equal(validateSignup({ username: 'good_name', password: 'password123', displayName: 'ok' }), null);
  assert.equal(nameBlocked('CoolKid'), false);
  assert.equal(nameBlocked('fuckface'), true);
}
{
  const code = makeRecoveryCode();
  assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{3,4}$/);
  assert.equal(normalizeRecoveryCode(code.toLowerCase()), normalizeRecoveryCode(code));
  assert.equal(hashRecoveryCode(code), hashRecoveryCode(code.replace(/-/g, '')));
  assert.notEqual(hashRecoveryCode(code), hashRecoveryCode('AAAA-BBBB-CCCC'));
  const prev = process.env.RECOVERY_PEPPER;
  process.env.RECOVERY_PEPPER = 'different-pepper';
  const other = hashRecoveryCode(code);
  process.env.RECOVERY_PEPPER = prev;
  assert.notEqual(other, hashRecoveryCode(code));
}
{
  const hash = await hashPassword('password123');
  assert.equal(await verifyPassword('password123', hash), true);
  assert.equal(await verifyPassword('password124', hash), false);
}
{
  const key = 'test:' + Math.random();
  for (let i=0;i<3;i++) assert.equal(rateLimit(key, 3, 60000).ok, true);
  assert.equal(rateLimit(key, 3, 60000).ok, false);
}
console.log('auth tests ok');

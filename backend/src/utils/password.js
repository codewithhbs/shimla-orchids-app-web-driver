import crypto from 'node:crypto';

// scrypt, no extra dependency. Stored as "salt:hash" (hex)
const KEYLEN = 64;
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, KEYLEN, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(pw, salt)).toString('hex')}`;
}

export async function verifyPassword(pw, stored) {
  if (!stored) { await scrypt(pw, Buffer.alloc(16)); return false; } // keep timing similar
  const [saltHex, hashHex] = stored.split(':');
  const expected = Buffer.from(hashHex, 'hex');
  const got = await scrypt(pw, Buffer.from(saltHex, 'hex'));
  return got.length === expected.length && crypto.timingSafeEqual(got, expected);
}

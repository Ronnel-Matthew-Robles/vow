// PIN hashing. Only a salted SHA-256 hash is ever stored, never the PIN.
// The PIN is honest friction for a weak moment, not high-security auth,
// so SHA-256 with a random salt is proportionate.

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function digest(pin, saltHex) {
  const data = new TextEncoder().encode(saltHex + ':' + pin);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(hash));
}

export async function hashPin(pin) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await digest(pin, salt) };
}

export async function verifyPin(pin, record) {
  if (!record || !record.salt || !record.hash || !pin) return false;
  return (await digest(pin, record.salt)) === record.hash;
}

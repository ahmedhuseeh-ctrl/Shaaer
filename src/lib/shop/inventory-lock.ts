import type { InventoryLock } from "./types";

const ITERATIONS = 120_000;

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hashInventoryPassword(password: string, saltHex?: string): Promise<InventoryLock> {
  const raw = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const salt = new Uint8Array(raw.byteLength);
  salt.set(raw);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return { v: 1, salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)) };
}

export async function verifyInventoryPassword(password: string, lock: InventoryLock): Promise<boolean> {
  const next = await hashInventoryPassword(password, lock.salt);
  return sameHex(next.hash, lock.hash);
}

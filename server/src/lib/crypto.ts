import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "../config.js";

/**
 * Secrets (API keys) are encrypted at rest with AES-256-GCM. The encryption
 * key is a random 32-byte secret generated on first use and stored next to
 * the database with owner-only permissions. This protects keys inside DB
 * files and backups from casual reading; it is not a defense against an
 * attacker with full access to this machine's user account.
 */
const SECRET_FILE = path.join(config.dataDir, ".encryption-key");

let cachedKey: Buffer | undefined;

function getKey(): Buffer {
  if (cachedKey) return cachedKey;
  if (existsSync(SECRET_FILE)) {
    cachedKey = Buffer.from(readFileSync(SECRET_FILE, "utf8").trim(), "hex");
    if (cachedKey.length !== 32) {
      throw new Error(`Corrupt encryption key file: ${SECRET_FILE}`);
    }
    return cachedKey;
  }
  mkdirSync(config.dataDir, { recursive: true });
  cachedKey = randomBytes(32);
  writeFileSync(SECRET_FILE, cachedKey.toString("hex"), { mode: 0o600 });
  return cachedKey;
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(":");
}

export function decryptSecret(payload: string): string {
  const [version, iv, tag, data] = payload.split(":");
  if (version !== "v1" || !iv || !tag || !data) {
    throw new Error("Unrecognized encrypted payload format");
  }
  const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

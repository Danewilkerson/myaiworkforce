import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto.js";

describe("crypto", () => {
  it("round-trips a secret", () => {
    const encrypted = encryptSecret("sk-super-secret-key");
    expect(decryptSecret(encrypted)).toBe("sk-super-secret-key");
  });

  it("never stores the plaintext", () => {
    const encrypted = encryptSecret("sk-super-secret-key");
    expect(encrypted).not.toContain("sk-super-secret-key");
    expect(encrypted.startsWith("v1:")).toBe(true);
  });

  it("uses a fresh IV per encryption", () => {
    expect(encryptSecret("same")).not.toBe(encryptSecret("same"));
  });

  it("rejects tampered ciphertext", () => {
    const [v, iv, tag, data] = encryptSecret("secret").split(":");
    const flipped = data!.startsWith("A") ? `B${data!.slice(1)}` : `A${data!.slice(1)}`;
    expect(() => decryptSecret([v, iv, tag, flipped].join(":"))).toThrow();
  });

  it("rejects unknown payload formats", () => {
    expect(() => decryptSecret("plaintext-key")).toThrow(/format/i);
  });
});

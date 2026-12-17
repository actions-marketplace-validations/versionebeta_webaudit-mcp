import { describe, expect, it } from "vitest";
import {
  isPublicAddress,
  isLoopback,
  parseTarget,
  pinTarget,
  safeUrl,
  AuditInput,
} from "../packages/core/src/index.js";

describe("network policy", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.1.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "0.0.0.0",
  ])("rejects private or reserved %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
  it("accepts public addresses and recognizes mapped loopback", () => {
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    expect(isLoopback("::ffff:127.0.0.1")).toBe(true);
  });
  it("rejects credentials and unsupported schemes", () => {
    expect(() => parseTarget("file:///etc/passwd")).toThrow();
    expect(() => parseTarget("https://user:pass@example.com")).toThrow();
    expect(safeUrl("https://example.com/a?token=secret#x")).toBe(
      "https://example.com/a",
    );
  });
  it("requires an exact operator allowlist for loopback", async () => {
    await expect(pinTarget("http://127.0.0.1:4173")).rejects.toThrow();
    await expect(
      pinTarget("http://127.0.0.1:4173", {
        localOrigins: ["http://127.0.0.1:4173"],
      }),
    ).resolves.toMatchObject({ address: "127.0.0.1" });
    await expect(
      pinTarget("http://169.254.169.254", {
        localOrigins: ["http://169.254.169.254"],
      }),
    ).rejects.toThrow();
  });
  it("rejects unknown and unbounded config", () => {
    expect(
      AuditInput.safeParse({ url: "https://example.com", maxPages: 101 })
        .success,
    ).toBe(false);
    expect(
      AuditInput.safeParse({ url: "https://example.com", allowPrivate: true })
        .success,
    ).toBe(false);
  });
});

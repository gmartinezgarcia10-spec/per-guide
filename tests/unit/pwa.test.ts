import { describe, expect, it } from "vitest";
import { pwaAllowed } from "../../src/core/pwa";

const at = (url: string) => {
  const u = new URL(url);
  return { protocol: u.protocol, hostname: u.hostname };
};

describe("pwaAllowed", () => {
  it("only on a normal web host, in the production build", () => {
    expect(pwaAllowed(at("https://per.example.es/"), {}, true)).toBe(true);
    expect(pwaAllowed(at("http://127.0.0.1:4173/"), {}, true)).toBe(true);
    expect(pwaAllowed(at("https://per.example.es/"), {}, false)).toBe(false);
  });

  it("not from disk, on claude.ai or its sandbox, or in the native app", () => {
    expect(pwaAllowed(at("file:///Users/x/dist/index.html"), {}, true)).toBe(false);
    expect(pwaAllowed(at("https://claude.ai/artifact/1"), {}, true)).toBe(false);
    expect(pwaAllowed(at("https://abc.claudeusercontent.com/"), {}, true)).toBe(false);
    expect(pwaAllowed(at("capacitor://localhost/"), {}, true)).toBe(false);
    expect(pwaAllowed(at("https://localhost/"), { Capacitor: { isNativePlatform: () => true } }, true)).toBe(
      false,
    );
  });

  it("matches hosts by whole domain, not by suffix", () => {
    expect(pwaAllowed(at("https://evilclaude.ai/"), {}, true)).toBe(true);
    expect(pwaAllowed(at("https://x.claude.ai/"), {}, true)).toBe(false);
  });
});

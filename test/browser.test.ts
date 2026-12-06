import { afterEach, describe, expect, it, vi } from "vitest";

const spawn = vi.fn();
vi.mock("node:child_process", () => ({ spawn: (...a: unknown[]) => spawn(...a) }));

const { openInBrowser, browserLaunchEnabled } = await import("../src/browser.ts");

afterEach(() => spawn.mockReset());

describe("openInBrowser", () => {
  it("spawns the OS opener with the URL, without a shell", () => {
    spawn.mockReturnValue({ on: vi.fn(), unref: vi.fn() });
    openInBrowser("https://example.com/a?b=1");
    expect(spawn).toHaveBeenCalledTimes(1);
    const [, args, opts] = spawn.mock.calls[0]!;
    expect(args).toContain("https://example.com/a?b=1");
    expect(opts.shell).toBeUndefined();
  });

  it.each(["file:///etc/passwd", "javascript:alert(1)", "not a url", ""])(
    "ignores non-http(s) input %j",
    (url) => {
      openInBrowser(url);
      expect(spawn).not.toHaveBeenCalled();
    },
  );

  it("swallows spawn failures", () => {
    spawn.mockImplementation(() => {
      throw new Error("ENOENT");
    });
    expect(() => openInBrowser("https://example.com")).not.toThrow();
  });
});

describe("browserLaunchEnabled", () => {
  it("is enabled by default", () => {
    expect(browserLaunchEnabled({})).toBe(true);
  });

  it.each(["1", "true", "yes"])("is disabled by PI_SHELL_NO_BROWSER=%s", (v) => {
    expect(browserLaunchEnabled({ PI_SHELL_NO_BROWSER: v })).toBe(false);
  });

  it.each(["", "0", "false"])("stays enabled for PI_SHELL_NO_BROWSER=%j", (v) => {
    expect(browserLaunchEnabled({ PI_SHELL_NO_BROWSER: v })).toBe(true);
  });

  it.each(["SSH_CONNECTION", "SSH_CLIENT", "SSH_TTY"])("is disabled in an SSH session (%s)", (k) => {
    expect(browserLaunchEnabled({ [k]: "x" })).toBe(false);
  });

  it("openInBrowser does nothing when disabled", () => {
    vi.stubEnv("PI_SHELL_NO_BROWSER", "1");
    openInBrowser("https://example.com");
    vi.unstubAllEnvs();
    expect(spawn).not.toHaveBeenCalled();
  });
});

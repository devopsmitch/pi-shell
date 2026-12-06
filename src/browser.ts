/**
 * Best-effort "open this URL in the default browser". Never throws: login
 * still prints the URL, so a failed launch just means the user clicks/pastes it.
 */
import { spawn } from "node:child_process";

export type OpenUrl = (url: string) => void;

/**
 * False when a local browser launch is pointless or unwanted: the user set
 * PI_SHELL_NO_BROWSER (any non-empty value except "0"/"false"), or this is an SSH session.
 */
export function browserLaunchEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const optOut = env.PI_SHELL_NO_BROWSER?.trim().toLowerCase();
  if (optOut && optOut !== "0" && optOut !== "false") return false;
  return !(env.SSH_CONNECTION || env.SSH_CLIENT || env.SSH_TTY);
}

export const openInBrowser: OpenUrl = (url) => {
  if (!browserLaunchEnabled()) return;
  // Only ever hand http(s) URLs to the OS opener.
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return;

  const [cmd, args]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [parsed.href]]
      : process.platform === "win32"
        ? ["rundll32", ["url.dll,FileProtocolHandler", parsed.href]]
        : ["xdg-open", [parsed.href]];

  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // ignore: URL is already printed
  }
};

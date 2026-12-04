// GitHub access for scanning private repositories.
// The token lives only in this browser tab (sessionStorage: cleared when the tab closes) and is sent to the
// Coach API only together with github.com scan requests. The API uses it for the git clone and never stores it.

const KEY = "coach.githubToken";

export const apiUrl = () => process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function getGithubToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setGithubToken(token: string) {
  try {
    sessionStorage.setItem(KEY, token.trim());
  } catch {
    /* private mode: token is then only used for this one request */
  }
}

export function clearGithubToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function isGithubUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.hostname === "github.com" || u.hostname === "www.github.com";
  } catch {
    return /^git@github\.com:/.test(url.trim());
  }
}

/** Token to attach to a scan request: only for github.com links. */
export function tokenFor(repoUrl: string): string | undefined {
  return isGithubUrl(repoUrl) ? getGithubToken() || undefined : undefined;
}

/** Who is signed in (GitHub login), or null if the token is missing/invalid. */
export async function githubUser(token: string): Promise<string | null> {
  try {
    const r = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!r.ok) return null;
    return (await r.json()).login || null;
  } catch {
    return null;
  }
}

/** Whether the server has "Sign in with GitHub" configured. */
export async function githubOAuthAvailable(): Promise<boolean> {
  try {
    const r = await fetch(`${apiUrl()}/api/health`);
    return r.ok && Boolean((await r.json()).github_oauth);
  } catch {
    return false;
  }
}

/** Opens GitHub's consent screen in a popup and resolves with the access token. */
export function signInWithGithub(): Promise<string> {
  return new Promise((resolve, reject) => {
    const api = apiUrl();
    const apiOrigin = new URL(api).origin;
    const url = `${api}/api/auth/github/start?origin=${encodeURIComponent(window.location.origin)}`;
    const popup = window.open(url, "coach-github", "width=620,height=760");
    if (!popup) {
      reject(new Error("The sign-in window was blocked. Allow pop-ups for this site and try again."));
      return;
    }
    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      clearInterval(timer);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== apiOrigin || e.data?.type !== "coach-github-auth") return;
      cleanup();
      if (e.data.token) {
        setGithubToken(e.data.token);
        resolve(e.data.token);
      } else {
        reject(new Error(e.data.error === "access_denied" ? "Sign-in was cancelled." : `Sign-in failed: ${e.data.error}`));
      }
    };
    const timer = setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("The sign-in window was closed."));
      }
    }, 600);
    window.addEventListener("message", onMessage);
  });
}

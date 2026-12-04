"use client";

import React from "react";
import { Github, KeyRound, Lock, LogOut, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clearGithubToken,
  getGithubToken,
  githubOAuthAvailable,
  githubUser,
  setGithubToken,
  signInWithGithub,
} from "@/lib/githubAuth";

const NEW_TOKEN_URL =
  "https://github.com/settings/personal-access-tokens/new?name=Coach%20scan&description=Read-only%20access%20for%20Coach%20security%20scans&contents=read";

/**
 * Lets the user give Coach access to a private GitHub repository:
 * "Sign in with GitHub" (when the server has OAuth configured) or a read-only personal access token.
 * Calls onToken(token) once access is available.
 */
export function GithubAccess({
  onToken,
  busy = false,
  compact = false,
}: {
  onToken: (token: string) => void;
  busy?: boolean;
  compact?: boolean;
}) {
  const [oauth, setOauth] = React.useState(false);
  const [showToken, setShowToken] = React.useState(false);
  const [token, setToken] = React.useState("");
  const [login, setLogin] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [checking, setChecking] = React.useState(false);

  React.useEffect(() => {
    githubOAuthAvailable().then((ok) => {
      setOauth(ok);
      if (!ok) setShowToken(true);
    });
    const saved = getGithubToken();
    if (saved) githubUser(saved).then(setLogin);
  }, []);

  const submitToken = async (t: string) => {
    setError(null);
    setChecking(true);
    const user = await githubUser(t);
    setChecking(false);
    if (!user) {
      setError("GitHub did not accept this token. Check that you copied it completely and that it has not expired.");
      return;
    }
    setGithubToken(t);
    setLogin(user);
    onToken(t);
  };

  const signIn = async () => {
    setError(null);
    try {
      const t = await signInWithGithub();
      setLogin(await githubUser(t));
      onToken(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
    }
  };

  const signOut = () => {
    clearGithubToken();
    setLogin(null);
    setToken("");
  };

  return (
    <div className={`w-full text-left font-mono ${compact ? "space-y-3" : "space-y-4"}`}>
      {login && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-green-500/30 bg-green-900/20 px-3 py-2 text-sm text-green-200">
          <span className="flex items-center gap-2">
            <Github className="h-4 w-4" /> Signed in as @{login}
          </span>
          <button type="button" onClick={signOut} className="flex items-center gap-1 text-green-300 hover:text-white">
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      )}

      {login && (
        <Button
          type="button"
          disabled={busy}
          onClick={() => onToken(getGithubToken() || "")}
          className="w-full bg-blue-900/70 hover:bg-blue-800 text-blue-100 border border-blue-700/50"
        >
          <Lock className="h-4 w-4 mr-2" /> {busy ? "Starting scan..." : "Scan with my GitHub access"}
        </Button>
      )}

      {!login && oauth && (
        <Button
          type="button"
          disabled={busy}
          onClick={signIn}
          className="w-full bg-gray-100 hover:bg-white text-gray-900 border border-gray-300"
        >
          <Github className="h-4 w-4 mr-2" /> Sign in with GitHub
        </Button>
      )}

      {!login && oauth && !showToken && (
        <button
          type="button"
          onClick={() => setShowToken(true)}
          className="w-full text-center text-xs text-blue-300 hover:text-blue-200 underline"
        >
          Prefer a read-only access token instead?
        </button>
      )}

      {!login && showToken && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (token.trim()) submitToken(token.trim());
          }}
          className="space-y-2"
        >
          <label className="block text-xs text-gray-300">
            {oauth ? "Or use a" : "Use a"} GitHub personal access token (read-only)
          </label>
          <div className="relative">
            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-400" />
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="github_pat_..."
              className="pl-9 bg-gray-900 border-blue-500/30 text-white font-mono"
            />
          </div>
          <Button
            type="submit"
            disabled={busy || checking || !token.trim()}
            className="w-full bg-blue-900/70 hover:bg-blue-800 text-blue-100 border border-blue-700/50"
          >
            {checking ? "Checking token..." : busy ? "Starting scan..." : "Use token and scan"}
          </Button>
          <ol className="list-decimal pl-5 text-xs text-gray-400 space-y-1">
            <li>
              <a href={NEW_TOKEN_URL} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline inline-flex items-center gap-1">
                Create a fine-grained token <ExternalLink className="h-3 w-3" />
              </a>
            </li>
            <li>Repository access: <span className="text-gray-200">Only select repositories</span> → choose this repo</li>
            <li>Permissions: <span className="text-gray-200">Contents → Read-only</span>, then generate and paste it here</li>
          </ol>
        </form>
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}

      <p className="text-[11px] leading-snug text-gray-500">
        Your token stays in this browser tab and is only used to download the repository for this scan. Coach never
        stores it.
      </p>
    </div>
  );
}

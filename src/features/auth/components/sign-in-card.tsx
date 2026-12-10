"use client";

import * as React from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { ArrowRight, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { BrandMark, BrandWordmark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { PageTransition } from "@/components/motion/primitives";
import { useTheme } from "@/components/providers/theme-provider";
import { ROLE_META, type AppRole } from "@/features/auth/lib/roles";
import type { CampaignColorId } from "@/lib/tokens";

interface SeedAccount {
  email: string;
  name: string;
  role: AppRole;
  avatarColor: CampaignColorId;
}

const SEED_ACCOUNTS: SeedAccount[] = [
  { email: "tushar@tarajglobal.io", name: "Tushar Rao", role: "ADMIN", avatarColor: 1 },
  { email: "kavya@tarajglobal.io", name: "Kavya Deshmukh", role: "CAMPAIGN_MANAGER", avatarColor: 6 },
  { email: "arjun.mehta@tarajglobal.io", name: "Arjun Mehta", role: "REP", avatarColor: 2 },
  { email: "rohan.verma@tarajglobal.io", name: "Rohan Verma", role: "AGENT", avatarColor: 4 },
  { email: "viewer@vantascale.io", name: "Maya Lin", role: "CLIENT_VIEWER", avatarColor: 3 },
];

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  NotInvited:
    "This Google account isn't invited to TaRaj Global yet. Ask a workspace admin to add your email under Settings → Team.",
  AccountDisabled:
    "This account has been disabled. Contact a TaRaj Global workspace admin to restore access.",
  AccessDenied:
    "Access denied. Ensure your email is invited in Settings → Team. If Google OAuth is in Testing mode, your Gmail must also be allowlisted as a GCP test user.",
  OAuthCallbackError:
    "Google sign-in could not be completed. If Google OAuth is in Testing mode, ask an admin to allowlist your Google account or publish the OAuth consent screen.",
  OAuthAccountNotLinked:
    "This email is already registered with a different sign-in method. Try signing in with your work email.",
  Configuration:
    "Authentication is temporarily misconfigured on the server. Contact your workspace administrator.",
};

export function SignInCard({
  googleEnabled,
  resendEnabled,
  devLoginEnabled,
  callbackUrl = "/",
  authError,
}: {
  googleEnabled: boolean;
  resendEnabled: boolean;
  devLoginEnabled: boolean;
  callbackUrl?: string;
  authError?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = React.useState("");
  const [loadingKey, setLoadingKey] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(() =>
    authError
      ? (AUTH_ERROR_MESSAGES[authError] ?? "Sign-in could not be completed. Please try again.")
      : null,
  );

  const handleGoogleSignIn = async () => {
    setLoadingKey("google");
    setErrorMessage(null);
    await signIn("google", { callbackUrl });
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (resendEnabled) {
      setLoadingKey("email");
      const res = await signIn("resend", {
        email: trimmed,
        callbackUrl,
        redirect: false,
      });
      setLoadingKey(null);
      if (res?.error) {
        setErrorMessage("Could not send magic link right now. Please try Google Workspace sign-in or contact your admin.");
      } else {
        setStatusMessage(`Magic link sent to ${trimmed}. Check your inbox to sign in.`);
      }
      return;
    }

    if (devLoginEnabled) {
      await handleDevSignIn(trimmed);
      return;
    }

    setErrorMessage("Email magic links are paused while email delivery setup is pending. Use Google Workspace sign-in above.");
  };

  const handleDevSignIn = async (targetEmail: string) => {
    setLoadingKey(targetEmail);
    setErrorMessage(null);
    const res = await signIn("dev-role", {
      email: targetEmail,
      callbackUrl,
      redirect: false,
    });
    if (res?.error) {
      setLoadingKey(null);
      setErrorMessage("Sign-in failed. Please try again.");
      return;
    }
    window.location.href = res?.url ?? callbackUrl;
  };

  return (
    <div className="hero-glow flex min-h-screen flex-col bg-canvas text-fg-primary">
      <header className="surface-glass-chrome sticky top-0 z-20 border-b border-border-default">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark iconSize={26} />

          <div className="flex items-center gap-2">
            {devLoginEnabled && (
              <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
                <Link href="/design-system">Design System</Link>
              </Button>
            )}
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-8">
        <PageTransition className="w-full">
          <div className="surface-card rounded-card border border-border-subtle p-6 sm:p-7">
            <div className="text-center">
              <div className="mx-auto mb-3 inline-flex">
                <BrandMark size={38} />
              </div>
              <h1 className="text-xl font-semibold tracking-[-0.025em] text-fg-primary">
                Sign in to DemandFlow Connect
              </h1>
              <p className="mt-1.5 text-xs font-medium tracking-[-0.01em] text-fg-secondary">
                One Platform. Every Meeting. Every Opportunity.
              </p>
            </div>

            {/* Google OAuth Button */}
            <div className="mt-6 space-y-3">
              <Button
                type="button"
                variant="secondary"
                className="w-full justify-center gap-2.5"
                disabled={!googleEnabled}
                loading={loadingKey === "google"}
                onClick={handleGoogleSignIn}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.47-1.69 4.3-5.27 4.3-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.44C16.77 4.07 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.03-.13-1.27z"
                  />
                </svg>
                <span>
                  {googleEnabled
                    ? "Continue with Google Workspace"
                    : "Google Workspace sign-in (pending setup)"}
                </span>
              </Button>
            </div>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3 text-[11px] text-fg-tertiary">
              <span className="h-px flex-1 bg-border-subtle" />
              <span>or sign in with work email</span>
              <span className="h-px flex-1 bg-border-subtle" />
            </div>

            {/* Magic Link / Email Form */}
            {resendEnabled || devLoginEnabled ? (
              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@tarajglobal.io"
                  leadingIcon={<Mail className="h-4 w-4" strokeWidth={1.5} />}
                  aria-label="Work email"
                />
                <Button
                  type="submit"
                  className="w-full gap-1.5"
                  loading={
                    loadingKey === "email" ||
                    (email.trim() !== "" && loadingKey === email.trim().toLowerCase())
                  }
                >
                  <span>{resendEnabled ? "Send magic link" : "Continue with email"}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Button>
              </form>
            ) : (
              <div className="rounded-control border border-border-subtle bg-subtle/40 px-3 py-2.5 text-center text-xs text-fg-secondary">
                Email magic links are paused while transactional email setup is pending. Sign in with Google Workspace above.
              </div>
            )}

            {statusMessage && (
              <div className="mt-3 rounded-control border border-success-border bg-success-soft px-3 py-2 text-xs text-success">
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-3 rounded-control border border-danger-border bg-danger-soft px-3 py-2 text-xs text-danger"
              >
                {errorMessage}
              </div>
            )}

            {/* Dev / Seeded Role Quick Access */}
            {devLoginEnabled && (
              <div className="mt-6 border-t border-border-subtle pt-5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-fg-tertiary uppercase">
                    Seeded RBAC Accounts
                  </span>
                  <Badge variant="code" className="text-[10px]">
                    Local / Pilot
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  {SEED_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      disabled={loadingKey !== null}
                      onClick={() => handleDevSignIn(acct.email)}
                      className="group flex w-full items-center justify-between gap-2.5 rounded-control border border-border-subtle bg-surface/80 px-3 py-2 text-left transition-colors hover:border-border-strong hover:bg-subtle/70 disabled:opacity-50 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={acct.name} colorId={acct.avatarColor} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-fg-primary">
                            {acct.name}
                          </div>
                          <div className="truncate font-mono text-[10px] text-fg-tertiary">
                            {acct.email}
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={acct.role === "ADMIN" ? "accent" : "neutral"}
                        className="shrink-0 text-[10px]"
                      >
                        {ROLE_META[acct.role].shortLabel}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-fg-tertiary">
              <ShieldCheck className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
              <span>Multi-tenant org isolation &amp; server-side RBAC enforced</span>
            </div>
          </div>
        </PageTransition>
      </main>
    </div>
  );
}

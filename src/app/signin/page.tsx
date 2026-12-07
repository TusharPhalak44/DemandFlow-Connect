import { isDevLoginEnabled } from "@/auth";
import { SignInCard } from "@/features/auth/components/sign-in-card";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
  );
  const resendEnabled = Boolean(process.env.RESEND_API_KEY);
  const devLoginEnabled = isDevLoginEnabled();

  return (
    <SignInCard
      googleEnabled={googleEnabled}
      resendEnabled={resendEnabled}
      devLoginEnabled={devLoginEnabled}
      callbackUrl={params.callbackUrl ?? "/"}
      authError={params.error}
    />
  );
}

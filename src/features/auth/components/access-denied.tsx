import Link from "next/link";
import { ShieldAlert, ArrowLeft, LogIn } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/motion/primitives";
import { ROLE_META, type AppRole } from "@/features/auth/lib/roles";

export function AccessDenied({
  role,
  requiredRoles = ["ADMIN"],
  resource = "Settings & Team Management",
}: {
  role: AppRole;
  requiredRoles?: readonly AppRole[];
  resource?: string;
}) {
  const roleLabel = ROLE_META[role]?.label ?? role;

  return (
    <PageTransition className="mx-auto flex max-w-2xl flex-col px-4 py-14 lg:px-8">
      <Card className="p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          <Badge variant="danger" className="gap-1.5 font-mono">
            <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
            HTTP 403 · Access Denied
          </Badge>
          <Badge variant="code">Role: {role}</Badge>
        </div>

        <EmptyState
          variant="error"
          title={`You don't have permission to open ${resource}`}
          description={`You are signed in as ${roleLabel}. Server-side RBAC restricts this area to ${requiredRoles
            .map((r) => ROLE_META[r].shortLabel)
            .join(" or ")} accounts.`}
          action={
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/">
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                Back to Dashboard
              </Link>
            </Button>
          }
          secondaryAction={
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <Link href="/signin">
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} />
                Switch account
              </Link>
            </Button>
          }
        />
      </Card>
    </PageTransition>
  );
}

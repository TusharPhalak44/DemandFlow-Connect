import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DesignSystemShowcase } from "@/features/design-system/components/design-system-showcase";

export const dynamic = "force-dynamic";

export default async function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") {
    const session = await auth();
    if (!session?.user) {
      redirect("/signin?callbackUrl=/design-system");
    }
  }
  return <DesignSystemShowcase />;
}

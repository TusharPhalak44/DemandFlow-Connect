import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listOrgActionItemsForActor } from "@/features/ai-mom/server/notes-service";
import { FollowUpsBoard } from "@/features/ai-mom/components/follow-ups-board";

export const dynamic = "force-dynamic";

export default async function FollowUpsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin?callbackUrl=/follow-ups");
  }

  const items = await listOrgActionItemsForActor(session);

  return (
    <FollowUpsBoard
      initialItems={items}
      viewerTimezone={session.user.timezone ?? "Asia/Kolkata"}
    />
  );
}

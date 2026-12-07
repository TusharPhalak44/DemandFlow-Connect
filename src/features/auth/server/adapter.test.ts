import { describe, expect, it, vi } from "vitest";
import { UserStatus, type PrismaClient } from "@prisma/client";
import { checkOAuthSignInEligibility, createDemandFlowAdapter } from "./adapter";

describe("DemandFlow Auth.js adapter & OAuth sign-in guard", () => {
  it("maps Auth.js `image` to Prisma `avatarUrl` on createUser without passing unknown `image`", async () => {
    const createMock = vi.fn(async ({ data }) => ({
      id: "user-1",
      email: data.email,
      name: data.name,
      avatarUrl: data.avatarUrl,
      emailVerified: data.emailVerified,
    }));

    const fakePrisma = {
      user: { create: createMock },
    } as unknown as PrismaClient;

    const adapter = createDemandFlowAdapter(fakePrisma);
    const result = await adapter.createUser!({
      id: "ignored-id",
      email: "  NewUser@Example.COM ",
      name: "New User",
      image: "https://lh3.googleusercontent.com/avatar.png",
      emailVerified: null,
    });

    expect(createMock).toHaveBeenCalledWith({
      data: {
        email: "newuser@example.com",
        name: "New User",
        avatarUrl: "https://lh3.googleusercontent.com/avatar.png",
        emailVerified: null,
      },
    });
    const firstArg = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> } | undefined;
    expect(firstArg).toBeDefined();
    expect("image" in (firstArg?.data ?? {})).toBe(false);
    expect(result.image).toBe("https://lh3.googleusercontent.com/avatar.png");
  });

  it("redirects uninvited Gmail users to /signin?error=NotInvited instead of crashing", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => null),
        update: vi.fn(),
      },
    };

    const res = await checkOAuthSignInEligibility(prisma, {
      email: "random.stranger@gmail.com",
      name: "Stranger",
      image: "https://example.com/pic.png",
    });

    expect(res).toBe("/signin?error=NotInvited");
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("blocks DISABLED accounts with /signin?error=AccountDisabled", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({
          id: "u-disabled",
          orgId: "org-1",
          email: "old.rep@tarajglobal.io",
          name: "Old Rep",
          avatarUrl: null,
          status: UserStatus.DISABLED,
        })),
        update: vi.fn(),
      },
    };

    const res = await checkOAuthSignInEligibility(prisma, {
      email: "old.rep@tarajglobal.io",
    });

    expect(res).toBe("/signin?error=AccountDisabled");
  });

  it("allows invited/active org members and backfills avatarUrl from Google profile", async () => {
    const updateMock = vi.fn(async () => ({}));
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({
          id: "u-admin",
          orgId: "org-1",
          email: "falaktushar8@gmail.com",
          name: "Tushar Phalak",
          avatarUrl: null,
          status: UserStatus.ACTIVE,
        })),
        update: updateMock,
      },
    };

    const res = await checkOAuthSignInEligibility(prisma, {
      email: "FalakTushar8@gmail.com",
      name: "Tushar Phalak",
      image: "https://lh3.googleusercontent.com/a/photo.png",
    });

    expect(res).toBe(true);
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "u-admin" },
      data: { avatarUrl: "https://lh3.googleusercontent.com/a/photo.png" },
    });
  });
});

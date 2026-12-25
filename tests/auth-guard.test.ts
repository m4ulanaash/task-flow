import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { AuthError } from "@/lib/api-response";

const mockGetSession = vi.fn();
const mockUserFindUnique = vi.fn();
const mockProjectFindUnique = vi.fn();

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
    },
    project: {
      findUnique: (...args: unknown[]) => mockProjectFindUnique(...args),
    },
  },
}));

import {
  requireSession,
  requireAdmin,
  requireProjectAccess,
  requireProjectOwnerOrAdmin,
  assertNotSelfAdminAction,
} from "@/lib/auth-guard";

describe("auth-guard server-side RBAC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockGetSession.mockResolvedValue(null);

    await expect(requireSession()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
  });

  it("reads fresh role from PostgreSQL even if session contains stale role", async () => {
    mockGetSession.mockResolvedValue({
      user: { id: "u1", role: "MEMBER" },
    });
    mockUserFindUnique.mockResolvedValue({
      id: "u1",
      email: "promoted@taskflow.dev",
      name: "Promoted User",
      image: null,
      role: Role.ADMIN,
    });

    const user = await requireAdmin();
    expect(user.role).toBe(Role.ADMIN);
  });

  it("rejects MEMBER calling requireAdmin with 403", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u2" } });
    mockUserFindUnique.mockResolvedValue({
      id: "u2",
      email: "budi@taskflow.dev",
      name: "Budi",
      image: null,
      role: Role.MEMBER,
    });

    await expect(requireAdmin()).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("rejects non-member MEMBER accessing private project with 403", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "budi" } });
    mockUserFindUnique.mockResolvedValue({
      id: "budi",
      email: "budi@taskflow.dev",
      name: "Budi",
      image: null,
      role: Role.MEMBER,
    });
    mockProjectFindUnique.mockResolvedValue({
      id: "proj_siti",
      name: "Mobile App MVP",
      description: null,
      ownerId: "siti",
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    await expect(requireProjectAccess("proj_siti")).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("allows ADMIN to access any project even when not in project_members", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "admin" } });
    mockUserFindUnique.mockResolvedValue({
      id: "admin",
      email: "admin@taskflow.dev",
      name: "Admin",
      image: null,
      role: Role.ADMIN,
    });
    mockProjectFindUnique.mockResolvedValue({
      id: "proj_siti",
      name: "Mobile App MVP",
      description: null,
      ownerId: "siti",
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });

    const ctx = await requireProjectOwnerOrAdmin("proj_siti");
    expect(ctx.isAdmin).toBe(true);
    expect(ctx.project.id).toBe("proj_siti");
  });

  it("rejects regular project member calling requireProjectOwnerOrAdmin with 403", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "siti" } });
    mockUserFindUnique.mockResolvedValue({
      id: "siti",
      email: "siti@taskflow.dev",
      name: "Siti",
      image: null,
      role: Role.MEMBER,
    });
    mockProjectFindUnique.mockResolvedValue({
      id: "proj_web",
      name: "Website Redesign 2027",
      description: null,
      ownerId: "budi",
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [{ id: "pm1" }],
    });

    await expect(requireProjectOwnerOrAdmin("proj_web")).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("prevents Admin from modifying or deleting their own account", () => {
    expect(() => assertNotSelfAdminAction("admin1", "admin1")).toThrow(AuthError);
    expect(() => assertNotSelfAdminAction("admin1", "user2")).not.toThrow();
  });
});

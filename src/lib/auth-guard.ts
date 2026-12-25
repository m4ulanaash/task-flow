import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuthError } from "@/lib/api-response";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: Role;
}

export interface ProjectAccessContext {
  user: AuthenticatedUser;
  project: {
    id: string;
    name: string;
    description: string | null;
    ownerId: string;
    createdAt: Date;
    updatedAt: Date;
  };
  isOwner: boolean;
  isAdmin: boolean;
  isMember: boolean;
}

interface GuardOptions {
  redirectOnUnauth?: boolean;
  callbackUrl?: string;
}

export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return null;
  }

  const freshUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      role: true,
    },
  });

  return freshUser;
}

export async function requireSession(
  options: GuardOptions = {}
): Promise<AuthenticatedUser> {
  const user = await getSessionUser();

  if (!user) {
    if (options.redirectOnUnauth) {
      const loginPath = options.callbackUrl
        ? `/login?callbackUrl=${encodeURIComponent(options.callbackUrl)}`
        : "/login";
      redirect(loginPath);
    }
    throw new AuthError("UNAUTHORIZED", 401, "Authentication required");
  }

  return user;
}

export async function requireAdmin(
  options: GuardOptions = {}
): Promise<AuthenticatedUser> {
  const user = await requireSession(options);

  if (user.role !== Role.ADMIN) {
    throw new AuthError("FORBIDDEN", 403, "Admin access required");
  }

  return user;
}

export async function requireProjectAccess(
  projectId: string,
  options: GuardOptions = {}
): Promise<ProjectAccessContext> {
  const user = await requireSession(options);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      description: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
      members: {
        where: { userId: user.id },
        select: { id: true },
      },
    },
  });

  if (!project) {
    throw new AuthError("NOT_FOUND", 404, "Project not found");
  }

  const isAdmin = user.role === Role.ADMIN;
  const isOwner = project.ownerId === user.id;
  const isMember = project.members.length > 0;

  if (!isAdmin && !isOwner && !isMember) {
    throw new AuthError(
      "FORBIDDEN",
      403,
      "You do not have access to this project"
    );
  }

  return {
    user,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    },
    isOwner,
    isAdmin,
    isMember,
  };
}

export async function requireProjectOwnerOrAdmin(
  projectId: string,
  options: GuardOptions = {}
): Promise<ProjectAccessContext> {
  const context = await requireProjectAccess(projectId, options);

  if (!context.isAdmin && !context.isOwner) {
    throw new AuthError(
      "FORBIDDEN",
      403,
      "Only project owner or Admin can perform this action"
    );
  }

  return context;
}

export function assertNotSelfAdminAction(
  currentUserId: string,
  targetUserId: string
): void {
  if (currentUserId === targetUserId) {
    throw new AuthError(
      "BAD_REQUEST",
      400,
      "Cannot modify your own admin role or delete your own account"
    );
  }
}

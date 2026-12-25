import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(code: string, status: number, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class AuthError extends AppError {
  constructor(
    code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST",
    status: number,
    message: string
  ) {
    super(code, status, message);
    this.name = "AuthError";
  }
}

export function apiSuccess<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>
): NextResponse {
  const body = meta ? { data, meta } : { data };
  return NextResponse.json(body, { status });
}

export function apiError(
  code: string,
  message: string,
  status: number,
  details?: unknown
): NextResponse {
  const errorPayload: { code: string; message: string; details?: unknown } = {
    code,
    message,
  };
  if (details !== undefined) {
    errorPayload.details = details;
  }
  return NextResponse.json({ error: errorPayload }, { status });
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return apiError(error.code, error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return apiError(
      "VALIDATION_ERROR",
      "Validation failed",
      400,
      error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }))
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return apiError("CONFLICT", "A record with this unique value already exists", 409);
    }
    if (error.code === "P2025") {
      return apiError("NOT_FOUND", "Requested resource was not found", 404);
    }
  }

  console.error("[API_ERROR]", error);
  return apiError("INTERNAL_SERVER_ERROR", "An unexpected error occurred", 500);
}

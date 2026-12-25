import { describe, it, expect } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

describe("auth validation schemas", () => {
  describe("loginSchema", () => {
    it("normalizes email to lowercase and trims whitespace", () => {
      const result = loginSchema.safeParse({
        email: "  Admin@TaskFlow.DEV  ",
        password: "Admin123!",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("admin@taskflow.dev");
      }
    });

    it("rejects invalid email format", () => {
      const result = loginSchema.safeParse({
        email: "not-an-email",
        password: "Admin123!",
      });
      expect(result.success).toBe(false);
    });

    it("rejects empty password", () => {
      const result = loginSchema.safeParse({
        email: "budi@taskflow.dev",
        password: "",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("registerSchema", () => {
    it("accepts valid registration data", () => {
      const result = registerSchema.safeParse({
        name: "Budi Santoso",
        email: "Budi@TaskFlow.dev",
        password: "Member123!",
        confirmPassword: "Member123!",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("budi@taskflow.dev");
      }
    });

    it("rejects passwords shorter than 8 characters", () => {
      const result = registerSchema.safeParse({
        name: "Budi Santoso",
        email: "budi@taskflow.dev",
        password: "short",
        confirmPassword: "short",
      });
      expect(result.success).toBe(false);
    });

    it("rejects mismatched password confirmation", () => {
      const result = registerSchema.safeParse({
        name: "Budi Santoso",
        email: "budi@taskflow.dev",
        password: "Member123!",
        confirmPassword: "Different123!",
      });
      expect(result.success).toBe(false);
    });
  });
});

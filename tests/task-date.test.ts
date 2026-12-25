import { describe, it, expect } from "vitest";
import {
  assertValidDueDateOnCreate,
  assertValidDueDateOnUpdate,
  isDueDateValid,
  parseDueDateInput,
} from "@/lib/domain/task-date";

describe("task due date validation", () => {
  const fixedNow = new Date("2026-12-25T15:30:00.000Z");

  it("allows today and future dates on create", () => {
    expect(isDueDateValid(parseDueDateInput("2026-12-25"), fixedNow)).toBe(true);
    expect(isDueDateValid(parseDueDateInput("2026-12-26"), fixedNow)).toBe(true);
    expect(() =>
      assertValidDueDateOnCreate(parseDueDateInput("2026-12-25"), fixedNow)
    ).not.toThrow();
  });

  it("rejects past dates on create", () => {
    expect(isDueDateValid(parseDueDateInput("2026-12-24"), fixedNow)).toBe(false);
    expect(() =>
      assertValidDueDateOnCreate(parseDueDateInput("2026-12-24"), fixedNow)
    ).toThrow();
  });

  it("allows unchanged past due date on edit, but rejects changing to another past date", () => {
    const oldPast = parseDueDateInput("2026-12-10");
    expect(() =>
      assertValidDueDateOnUpdate(oldPast, parseDueDateInput("2026-12-10"), fixedNow)
    ).not.toThrow();
    expect(() =>
      assertValidDueDateOnUpdate(oldPast, parseDueDateInput("2026-12-20"), fixedNow)
    ).toThrow();
    expect(() =>
      assertValidDueDateOnUpdate(oldPast, parseDueDateInput("2026-12-26"), fixedNow)
    ).not.toThrow();
  });
});

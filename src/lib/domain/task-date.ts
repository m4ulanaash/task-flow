import { AppError } from "@/lib/api-response";

export function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDueDateInput(value: string | Date): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new AppError("INVALID_DUE_DATE", 400, "Format due date tidak valid.");
    }
    return value;
  }

  const trimmed = value.trim();
  // Normalize date-only YYYY-MM-DD to UTC noon to avoid timezone day-shift
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00.000Z`)
    : new Date(trimmed);

  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("INVALID_DUE_DATE", 400, "Format due date tidak valid.");
  }
  return parsed;
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return toUtcDateKey(a) === toUtcDateKey(b);
}

export function isDueDateValid(dueDate: Date, now: Date = new Date()): boolean {
  return toUtcDateKey(dueDate) >= toUtcDateKey(now);
}

export function assertValidDueDateOnCreate(
  dueDate: Date,
  now: Date = new Date()
): void {
  if (!isDueDateValid(dueDate, now)) {
    throw new AppError(
      "INVALID_DUE_DATE",
      400,
      "Due date tidak boleh sebelum hari ini."
    );
  }
}

export function assertValidDueDateOnUpdate(
  existingDueDate: Date,
  nextDueDate: Date,
  now: Date = new Date()
): void {
  if (isSameCalendarDay(existingDueDate, nextDueDate)) return;
  assertValidDueDateOnCreate(nextDueDate, now);
}

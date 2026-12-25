import { TaskStatus } from "@prisma/client";
import { AppError } from "@/lib/api-response";

export const ALLOWED_STATUS_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  TODO: [TaskStatus.IN_PROGRESS],
  IN_PROGRESS: [TaskStatus.DONE],
  DONE: [],
};

export function canTransitionTaskStatus(
  current: TaskStatus,
  next: TaskStatus
): boolean {
  if (current === next) return true;
  return ALLOWED_STATUS_TRANSITIONS[current].includes(next);
}

export function assertValidTaskStatusTransition(
  current: TaskStatus,
  next: TaskStatus
): void {
  if (!canTransitionTaskStatus(current, next)) {
    throw new AppError(
      "INVALID_STATUS_TRANSITION",
      422,
      "Perpindahan status harus berurutan: To Do -> In Progress -> Done."
    );
  }
}

import { describe, it, expect } from "vitest";
import { TaskStatus } from "@prisma/client";
import {
  assertValidTaskStatusTransition,
  canTransitionTaskStatus,
} from "@/lib/domain/task-status";

describe("task status state machine", () => {
  it("allows sequential forward transitions and no-op updates", () => {
    expect(canTransitionTaskStatus(TaskStatus.TODO, TaskStatus.IN_PROGRESS)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.IN_PROGRESS, TaskStatus.DONE)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.TODO, TaskStatus.TODO)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.DONE, TaskStatus.DONE)).toBe(true);
  });

  it("blocks skipping TODO -> DONE with 422", () => {
    expect(canTransitionTaskStatus(TaskStatus.TODO, TaskStatus.DONE)).toBe(false);
    expect(() =>
      assertValidTaskStatusTransition(TaskStatus.TODO, TaskStatus.DONE)
    ).toThrowError(/To Do -> In Progress -> Done/);

    try {
      assertValidTaskStatusTransition(TaskStatus.TODO, TaskStatus.DONE);
    } catch (err) {
      expect(err).toMatchObject({ code: "INVALID_STATUS_TRANSITION", status: 422 });
    }
  });

  it("blocks backward transitions from IN_PROGRESS or DONE", () => {
    expect(canTransitionTaskStatus(TaskStatus.IN_PROGRESS, TaskStatus.TODO)).toBe(false);
    expect(canTransitionTaskStatus(TaskStatus.DONE, TaskStatus.TODO)).toBe(false);
    expect(canTransitionTaskStatus(TaskStatus.DONE, TaskStatus.IN_PROGRESS)).toBe(false);
  });
});

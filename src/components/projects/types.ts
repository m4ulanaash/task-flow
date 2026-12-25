import { TaskPriority, TaskStatus } from "@prisma/client";

export interface ProjectMemberItem {
  id: string;
  userId: string;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface TaskAttachmentItem {
  id: string;
  taskId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploadedBy: { id: string; name: string };
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assigneeId: string;
  assignee: { id: string; name: string; email: string };
  createdBy: { id: string; name: string };
  attachments: TaskAttachmentItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string; email: string };
}

export interface ProjectDetailData {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  owner: { id: string; name: string; email: string };
  canManage: boolean;
  members: ProjectMemberItem[];
  activityLogs: ActivityLogItem[];
}

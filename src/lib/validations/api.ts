import { Role, TaskPriority, TaskStatus } from "@prisma/client";
import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Nama proyek minimal 2 karakter").max(120),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2, "Nama proyek minimal 2 karakter").max(120).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
  })
  .refine((d) => d.name !== undefined || d.description !== undefined, {
    message: "Minimal satu field harus diubah",
  });

export const addMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150),
  description: z.string().trim().min(1, "Deskripsi wajib diisi").max(5000),
  assigneeId: z.string().trim().min(1, "Assignee wajib dipilih"),
  dueDate: z.string().trim().min(1, "Due date wajib diisi"),
  priority: z.nativeEnum(TaskPriority),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150).optional(),
    description: z.string().trim().min(1, "Deskripsi wajib diisi").max(5000).optional(),
    assigneeId: z.string().trim().min(1).optional(),
    dueDate: z.string().trim().min(1).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
    status: z.nativeEnum(TaskStatus).optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Minimal satu field harus diubah",
  });

export const taskFilterSchema = z.object({
  q: z.string().trim().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  assigneeId: z.string().trim().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.nativeEnum(Role),
});

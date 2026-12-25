import "dotenv/config";
import { PrismaClient, Role, TaskPriority, TaskStatus } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

const prisma = new PrismaClient();

function addDaysUtc(days: number): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, 12, 0, 0)
  );
}

async function upsertSeedUser(params: {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}) {
  const user = await prisma.user.upsert({
    where: { email: params.email },
    update: {
      name: params.name,
      role: params.role,
      emailVerified: true,
    },
    create: {
      id: params.id,
      name: params.name,
      email: params.email,
      role: params.role,
      emailVerified: true,
    },
  });

  const passwordHash = await hashPassword(params.password);

  const existingAccount = await prisma.account.findFirst({
    where: {
      userId: user.id,
      providerId: "credential",
    },
  });

  if (existingAccount) {
    await prisma.account.update({
      where: { id: existingAccount.id },
      data: {
        accountId: user.id,
        password: passwordHash,
      },
    });
  } else {
    await prisma.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });
  }

  return user;
}

async function main() {
  console.log("Seeding TaskFlow database...");

  // 1. Seed Users (1 Admin, 2 Members)
  const admin = await upsertSeedUser({
    id: "seed_user_admin",
    name: "Admin TaskFlow",
    email: "admin@taskflow.dev",
    password: "Admin123!",
    role: Role.ADMIN,
  });

  const budi = await upsertSeedUser({
    id: "seed_user_budi",
    name: "Budi Santoso",
    email: "budi@taskflow.dev",
    password: "Member123!",
    role: Role.MEMBER,
  });

  const siti = await upsertSeedUser({
    id: "seed_user_siti",
    name: "Siti Rahma",
    email: "siti@taskflow.dev",
    password: "Member123!",
    role: Role.MEMBER,
  });

  // 2. Seed Projects (2 Projects)
  const projectWeb = await prisma.project.upsert({
    where: { id: "seed_project_website_redesign" },
    update: {
      name: "Website Redesign 2027",
      description:
        "Modernisasi tampilan website korporat, struktur informasi baru, dan optimasi performa Core Web Vitals.",
      ownerId: budi.id,
    },
    create: {
      id: "seed_project_website_redesign",
      name: "Website Redesign 2027",
      description:
        "Modernisasi tampilan website korporat, struktur informasi baru, dan optimasi performa Core Web Vitals.",
      ownerId: budi.id,
    },
  });

  const projectMobile = await prisma.project.upsert({
    where: { id: "seed_project_mobile_mvp" },
    update: {
      name: "Mobile App MVP",
      description:
        "Pengembangan aplikasi mobile MVP untuk tracking tugas harian tim lapangan secara real-time.",
      ownerId: siti.id,
    },
    create: {
      id: "seed_project_mobile_mvp",
      name: "Mobile App MVP",
      description:
        "Pengembangan aplikasi mobile MVP untuk tracking tugas harian tim lapangan secara real-time.",
      ownerId: siti.id,
    },
  });

  // 3. Seed Project Memberships
  // Project A: Budi (Owner) & Siti (Member)
  // Project B: Siti (Owner) ONLY — Budi intentionally excluded to demonstrate RBAC isolation
  const memberships = [
    { projectId: projectWeb.id, userId: budi.id },
    { projectId: projectWeb.id, userId: siti.id },
    { projectId: projectMobile.id, userId: siti.id },
  ];

  for (const membership of memberships) {
    await prisma.projectMember.upsert({
      where: {
        projectId_userId: {
          projectId: membership.projectId,
          userId: membership.userId,
        },
      },
      update: {},
      create: membership,
    });
  }

  // 4. Seed Tasks (8 tasks across all statuses & priorities with valid future due dates)
  const tasks = [
    {
      id: "seed_task_web_1",
      projectId: projectWeb.id,
      title: "Audit UI/UX halaman utama & sitemap",
      description:
        "Review struktur navigasi eksisting, identifikasi bottleneck konversi, dan susun sitemap baru untuk 2027.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: addDaysUtc(2),
      assigneeId: budi.id,
      createdById: budi.id,
    },
    {
      id: "seed_task_web_2",
      projectId: projectWeb.id,
      title: "Susun token desain & komponen UI dasar",
      description:
        "Standarisasi tipografi, palet warna, spacing, dan komponen tombol/form di Figma dan Tailwind.",
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      dueDate: addDaysUtc(4),
      assigneeId: siti.id,
      createdById: budi.id,
    },
    {
      id: "seed_task_web_3",
      projectId: projectWeb.id,
      title: "Implementasi landing page responsif Next.js",
      description:
        "Bangun hero section, fitur unggulan, dan testimoni dengan dukungan responsif mobile hingga desktop.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: addDaysUtc(7),
      assigneeId: budi.id,
      createdById: budi.id,
    },
    {
      id: "seed_task_web_4",
      projectId: projectWeb.id,
      title: "Integrasi form kontak dengan validasi Zod",
      description:
        "Tambahkan endpoint form kontak, validasi schema server-side, dan notifikasi status pengiriman.",
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      dueDate: addDaysUtc(10),
      assigneeId: siti.id,
      createdById: budi.id,
    },
    {
      id: "seed_task_web_5",
      projectId: projectWeb.id,
      title: "Optimasi aset gambar & audit Lighthouse",
      description:
        "Konversi gambar hero ke WebP/AVIF dan pastikan skor Performance serta Accessibility di atas 95.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: addDaysUtc(14),
      assigneeId: budi.id,
      createdById: siti.id,
    },
    {
      id: "seed_task_mob_1",
      projectId: projectMobile.id,
      title: "Finalisasi kontrak API mobile v1",
      description:
        "Dokumentasikan seluruh payload JSON untuk sinkronisasi proyek, tugas, dan lampiran di aplikasi mobile.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: addDaysUtc(3),
      assigneeId: siti.id,
      createdById: siti.id,
    },
    {
      id: "seed_task_mob_2",
      projectId: projectMobile.id,
      title: "Implementasi layar autentikasi & session refresh",
      description:
        "Buat alur login email/password serta penyimpanan token aman di secure enclave perangkat.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: addDaysUtc(8),
      assigneeId: siti.id,
      createdById: siti.id,
    },
    {
      id: "seed_task_mob_3",
      projectId: projectMobile.id,
      title: "Setup push notification & antrean offline",
      description:
        "Siapkan notifikasi perubahan status task dan mekanisme retry saat koneksi internet tidak stabil.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: addDaysUtc(12),
      assigneeId: siti.id,
      createdById: siti.id,
    },
  ];

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        assigneeId: task.assigneeId,
      },
      create: task,
    });
  }

  // 5. Seed Initial Activity Logs
  const activityLogs = [
    {
      id: "seed_log_web_1",
      projectId: projectWeb.id,
      actorId: budi.id,
      action: "PROJECT_CREATED",
      metadata: { projectName: projectWeb.name },
    },
    {
      id: "seed_log_web_2",
      projectId: projectWeb.id,
      actorId: budi.id,
      action: "MEMBER_ADDED",
      metadata: { memberEmail: siti.email, memberName: siti.name },
    },
    {
      id: "seed_log_web_3",
      projectId: projectWeb.id,
      actorId: budi.id,
      action: "TASK_STATUS_CHANGED",
      metadata: {
        taskId: "seed_task_web_3",
        taskTitle: "Implementasi landing page responsif Next.js",
        from: "TODO",
        to: "IN_PROGRESS",
      },
    },
    {
      id: "seed_log_mob_1",
      projectId: projectMobile.id,
      actorId: siti.id,
      action: "PROJECT_CREATED",
      metadata: { projectName: projectMobile.name },
    },
    {
      id: "seed_log_mob_2",
      projectId: projectMobile.id,
      actorId: siti.id,
      action: "TASK_STATUS_CHANGED",
      metadata: {
        taskId: "seed_task_mob_1",
        taskTitle: "Finalisasi kontrak API mobile v1",
        from: "IN_PROGRESS",
        to: "DONE",
      },
    },
  ];

  for (const log of activityLogs) {
    await prisma.activityLog.upsert({
      where: { id: log.id },
      update: {},
      create: log,
    });
  }

  console.log(
    `Seed completed: Admin (${admin.email}), Members (${budi.email}, ${siti.email}), 2 projects, ${tasks.length} tasks, ${activityLogs.length} activity logs.`
  );
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TaskPriority, TaskStatus } from "@prisma/client";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Kanban,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Table as TableIcon,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MembersModal } from "@/components/projects/members-modal";
import { TaskModal } from "@/components/projects/task-modal";
import type {
  ProjectDetailData,
  TaskItem,
} from "@/components/projects/types";
import { cn } from "@/lib/utils";

interface ProjectWorkspaceProps {
  initialProject: ProjectDetailData;
  initialTasks: TaskItem[];
}

const COLUMNS: {
  status: TaskStatus;
  label: string;
  dotClass: string;
}[] = [
  { status: TaskStatus.TODO, label: "To Do", dotClass: "bg-slate-400" },
  { status: TaskStatus.IN_PROGRESS, label: "In Progress", dotClass: "bg-amber-500" },
  { status: TaskStatus.DONE, label: "Done", dotClass: "bg-emerald-500" },
];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  HIGH: "border-rose-200 bg-rose-50 text-rose-700",
  MEDIUM: "border-amber-200 bg-amber-50 text-amber-700",
  LOW: "border-slate-200 bg-slate-100 text-slate-700",
};

const selectClass =
  "h-8 rounded-lg border border-input bg-card px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getNextStatus(
  status: TaskStatus
): { next: TaskStatus; label: string } | null {
  if (status === TaskStatus.TODO) {
    return { next: TaskStatus.IN_PROGRESS, label: "Start Progress" };
  }
  if (status === TaskStatus.IN_PROGRESS) {
    return { next: TaskStatus.DONE, label: "Mark Done" };
  }
  return null;
}

export function ProjectWorkspace({
  initialProject,
  initialTasks,
}: ProjectWorkspaceProps) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetailData>(initialProject);
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [error, setError] = useState("");

  // Filters synced to GET /api/projects/[id]/tasks
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");

  // Modals
  const [membersOpen, setMembersOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editProjOpen, setEditProjOpen] = useState(false);
  const [deleteProjOpen, setDeleteProjOpen] = useState(false);

  // Project edit state
  const [projName, setProjName] = useState(project.name);
  const [projDesc, setProjDesc] = useState(project.description || "");
  const [savingProj, setSavingProj] = useState(false);
  const [deletingProj, setDeletingProj] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    setLoadingTasks(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (assigneeFilter !== "ALL") params.set("assigneeId", assigneeFilter);
      if (priorityFilter !== "ALL") params.set("priority", priorityFilter);

      const qs = params.toString();
      const res = await fetch(
        `/api/projects/${project.id}/tasks${qs ? `?${qs}` : ""}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal memuat daftar task.");
        return;
      }
      setTasks(json.data);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoadingTasks(false);
    }
  }, [project.id, search, statusFilter, assigneeFilter, priorityFilter]);

  const refreshProject = useCallback(async () => {
    const res = await fetch(`/api/projects/${project.id}`);
    if (res.ok) {
      const json = await res.json();
      setProject(json.data);
      setProjName(json.data.name);
      setProjDesc(json.data.description || "");
    }
  }, [project.id]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchTasks(), refreshProject()]);
  }, [fetchTasks, refreshProject]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchTasks();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchTasks]);

  async function handleAdvanceStatus(task: TaskItem) {
    const next = getNextStatus(task.status);
    if (!next) return;
    setError("");
    setBusyTaskId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next.next }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal mengubah status task.");
        return;
      }
      await refreshAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDeleteTask(task: TaskItem) {
    if (!window.confirm(`Hapus task "${task.title}" beserta lampirannya?`)) {
      return;
    }
    setError("");
    setBusyTaskId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal menghapus task.");
        return;
      }
      await refreshAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    setSavingProj(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projName.trim(),
          description: projDesc.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal memperbarui proyek.");
        return;
      }
      setEditProjOpen(false);
      await refreshProject();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSavingProj(false);
    }
  }

  async function handleDeleteProject() {
    setDeletingProj(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json?.error?.message || "Gagal menghapus proyek.");
        setDeletingProj(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
      setDeletingProj(false);
    }
  }

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            <span>Kembali ke Dashboard</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {project.description || "Tidak ada deskripsi proyek."}
          </p>
          <p className="text-xs text-muted-foreground">
            Owner: <span className="font-medium text-foreground">{project.owner.name}</span> &middot;{" "}
            <span className="tabular-nums">{project.members.length} anggota</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.canManage && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMembersOpen(true)}
              >
                <Users className="size-3.5" />
                Kelola Anggota
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditProjOpen(true)}
              >
                <Pencil className="size-3.5" />
                Edit
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setDeleteProjOpen(true)}
              >
                <Trash2 className="size-3.5" />
                Hapus
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="size-4" />
            Tambah Task
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Toolbar: Search + Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari judul atau deskripsi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card pl-8"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter status"
            className={selectClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Semua Status</option>
            <option value={TaskStatus.TODO}>To Do</option>
            <option value={TaskStatus.IN_PROGRESS}>In Progress</option>
            <option value={TaskStatus.DONE}>Done</option>
          </select>

          <select
            aria-label="Filter assignee"
            className={selectClass}
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
          >
            <option value="ALL">Semua Assignee</option>
            {project.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter prioritas"
            className={selectClass}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="ALL">Semua Prioritas</option>
            <option value={TaskPriority.HIGH}>High</option>
            <option value={TaskPriority.MEDIUM}>Medium</option>
            <option value={TaskPriority.LOW}>Low</option>
          </select>

          {loadingTasks && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Views: Kanban / Table / Activity Log */}
      <Tabs defaultValue="board" className="space-y-4">
        <TabsList>
          <TabsTrigger value="board">
            <Kanban className="size-3.5" />
            Kanban Board
          </TabsTrigger>
          <TabsTrigger value="table">
            <TableIcon className="size-3.5" />
            Table View
          </TabsTrigger>
          <TabsTrigger value="activity">
            <Activity className="size-3.5" />
            Activity ({project.activityLogs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="board">
          <div className="grid gap-4 lg:grid-cols-3">
            {COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col.status);
              return (
                <div
                  key={col.status}
                  className="flex flex-col rounded-xl border bg-muted/35 p-3"
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", col.dotClass)} />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                        {col.label}
                      </h2>
                    </div>
                    <span className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground ring-1 ring-border tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-lg border border-dashed bg-background/60 py-8 text-center text-xs text-muted-foreground">
                        Tidak ada task di {col.label}
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const nextAction = getNextStatus(task.status);
                        const overdue =
                          task.status !== TaskStatus.DONE &&
                          task.dueDate.slice(0, 10) < todayKey;
                        const isBusy = busyTaskId === task.id;

                        return (
                          <Card key={task.id} size="sm" className="shadow-none">
                            <CardContent className="space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                    PRIORITY_STYLE[task.priority]
                                  )}
                                >
                                  {task.priority}
                                </span>
                                <div className="flex items-center gap-0.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={`Edit ${task.title}`}
                                    onClick={() => {
                                      setEditingTask(task);
                                      setTaskModalOpen(true);
                                    }}
                                  >
                                    <Pencil className="size-3" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={`Hapus ${task.title}`}
                                    disabled={isBusy}
                                    onClick={() => handleDeleteTask(task)}
                                  >
                                    <Trash2 className="size-3 text-destructive" />
                                  </Button>
                                </div>
                              </div>

                              <div>
                                <h3 className="text-sm font-semibold leading-snug">
                                  {task.title}
                                </h3>
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                  {task.description}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                <span className="font-medium text-foreground">
                                  {task.assignee.name}
                                </span>
                                <div className="flex items-center gap-2 font-mono tabular-nums">
                                  {task.attachments.length > 0 && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <Paperclip className="size-3" />
                                      {task.attachments.length}
                                    </span>
                                  )}
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1",
                                      overdue && "font-semibold text-destructive"
                                    )}
                                  >
                                    <Calendar className="size-3" />
                                    {formatShortDate(task.dueDate)}
                                  </span>
                                </div>
                              </div>

                              {nextAction ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  className="w-full justify-between"
                                  disabled={isBusy}
                                  onClick={() => handleAdvanceStatus(task)}
                                >
                                  <span>{nextAction.label}</span>
                                  {isBusy ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <ArrowRight className="size-3" />
                                  )}
                                </Button>
                              ) : (
                                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                  <CheckCircle2 className="size-3.5" />
                                  <span>Selesai</span>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="table">
          <Card className="shadow-none">
            <CardContent className="overflow-x-auto p-0">
              {tasks.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Tidak ada task yang cocok dengan filter saat ini.
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Task</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Prioritas</th>
                      <th className="px-4 py-2.5 font-medium">Assignee</th>
                      <th className="px-4 py-2.5 font-medium">Due Date</th>
                      <th className="px-4 py-2.5 font-medium">File</th>
                      <th className="px-4 py-2.5 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {tasks.map((task) => {
                      const nextAction = getNextStatus(task.status);
                      const isBusy = busyTaskId === task.id;
                      return (
                        <tr key={task.id} className="hover:bg-muted/20">
                          <td className="max-w-xs px-4 py-3">
                            <p className="truncate font-medium">{task.title}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {task.description}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{task.status}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                "inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                                PRIORITY_STYLE[task.priority]
                              )}
                            >
                              {task.priority}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">{task.assignee.name}</td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            {formatShortDate(task.dueDate)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            {task.attachments.length}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {nextAction && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  disabled={isBusy}
                                  onClick={() => handleAdvanceStatus(task)}
                                >
                                  {nextAction.label}
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Edit ${task.title}`}
                                onClick={() => {
                                  setEditingTask(task);
                                  setTaskModalOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Hapus ${task.title}`}
                                disabled={isBusy}
                                onClick={() => handleDeleteTask(task)}
                              >
                                <Trash2 className="size-3.5 text-destructive" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card className="shadow-none">
            <CardContent className="divide-y p-0">
              {project.activityLogs.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  Belum ada aktivitas tercatat.
                </div>
              ) : (
                project.activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-1 px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5 text-xs">
                      <span className="font-semibold text-foreground">
                        {log.actor.name}
                      </span>{" "}
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        {log.action}
                      </Badge>
                      {log.metadata && (
                        <span className="ml-1.5 text-muted-foreground">
                          {Object.entries(log.metadata)
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(" · ")}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {new Date(log.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      <MembersModal
        open={membersOpen}
        onOpenChange={setMembersOpen}
        projectId={project.id}
        ownerId={project.ownerId}
        members={project.members}
        onUpdated={refreshAll}
      />

      <TaskModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        projectId={project.id}
        members={project.members}
        task={editingTask}
        onSaved={refreshAll}
      />

      <Dialog open={editProjOpen} onOpenChange={setEditProjOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Proyek</DialogTitle>
            <DialogDescription>Ubah nama atau deskripsi proyek.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProject} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-proj-name">Nama Proyek</Label>
              <Input
                id="edit-proj-name"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-proj-desc">Deskripsi</Label>
              <Textarea
                id="edit-proj-desc"
                rows={3}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditProjOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={savingProj}>
                {savingProj && <Loader2 className="size-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteProjOpen} onOpenChange={setDeleteProjOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Proyek?</DialogTitle>
            <DialogDescription>
              Proyek &ldquo;{project.name}&rdquo;, seluruh task, dan file lampirannya akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteProjOpen(false)}
              disabled={deletingProj}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteProject}
              disabled={deletingProj}
            >
              {deletingProj && <Loader2 className="size-4 animate-spin" />}
              Hapus Permanen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { TaskPriority } from "@prisma/client";
import {
  AlertCircle,
  Download,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  ProjectMemberItem,
  TaskAttachmentItem,
  TaskItem,
} from "@/components/projects/types";

interface TaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  members: ProjectMemberItem[];
  task: TaskItem | null;
  onSaved: () => Promise<void>;
}

const selectClass =
  "flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TaskModal({
  open,
  onOpenChange,
  projectId,
  members,
  task,
  onSaved,
}: TaskModalProps) {
  const isEdit = Boolean(task);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.MEDIUM);
  const [file, setFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<TaskAttachmentItem[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingAttId, setDeletingAttId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setFile(null);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setAssigneeId(task.assigneeId);
      setDueDate(task.dueDate.slice(0, 10));
      setPriority(task.priority);
      setAttachments(task.attachments);
    } else {
      setTitle("");
      setDescription("");
      setAssigneeId(members[0]?.userId ?? "");
      setDueDate(todayStr);
      setPriority(TaskPriority.MEDIUM);
      setAttachments([]);
    }
  }, [open, task, members, todayStr]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (file && file.size > 2 * 1024 * 1024) {
      setError("Ukuran file lampiran maksimal 2 MB.");
      return;
    }

    setSubmitting(true);
    try {
      let res: Response;
      if (isEdit && task) {
        res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            assigneeId,
            dueDate,
            priority,
          }),
        });
      } else if (file) {
        const fd = new FormData();
        fd.set("title", title.trim());
        fd.set("description", description.trim());
        fd.set("assigneeId", assigneeId);
        fd.set("dueDate", dueDate);
        fd.set("priority", priority);
        fd.set("attachment", file);
        res = await fetch(`/api/projects/${projectId}/tasks`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/projects/${projectId}/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            assigneeId,
            dueDate,
            priority,
          }),
        });
      }

      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal menyimpan task.");
        return;
      }

      await onSaved();
      onOpenChange(false);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExtraUpload(selected: File | null) {
    if (!selected || !task) return;
    setError("");
    if (selected.size > 2 * 1024 * 1024) {
      setError("Ukuran file lampiran maksimal 2 MB.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", selected);
      const res = await fetch(`/api/tasks/${task.id}/attachments`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal mengunggah lampiran.");
        return;
      }
      setAttachments((prev) => [json.data, ...prev]);
      await onSaved();
    } catch {
      setError("Gagal mengunggah file.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(id: string) {
    setError("");
    setDeletingAttId(id);
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal menghapus lampiran.");
        return;
      }
      setAttachments((prev) => prev.filter((a) => a.id !== id));
      await onSaved();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setDeletingAttId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Task" : "Tambah Task Baru"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Perbarui detail task atau kelola lampiran file."
              : "Task baru otomatis dimulai dari status To Do."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="task-title">Judul Task</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Implementasi endpoint otentikasi"
              required
              minLength={3}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Deskripsi</Label>
            <Textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan kriteria selesai dan detail teknis..."
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-assignee">Assignee</Label>
              <select
                id="task-assignee"
                className={selectClass}
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                required
              >
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due Date</Label>
              <Input
                id="task-due"
                type="date"
                min={isEdit ? undefined : todayStr}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Prioritas</Label>
              <select
                id="task-priority"
                className={selectClass}
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value={TaskPriority.LOW}>Low</option>
                <option value={TaskPriority.MEDIUM}>Medium</option>
                <option value={TaskPriority.HIGH}>High</option>
              </select>
            </div>
          </div>

          {!isEdit ? (
            <div className="space-y-1.5">
              <Label htmlFor="task-file">
                Lampiran Opsional (PDF, PNG, JPG, DOCX — maks 2 MB)
              </Label>
              <Input
                id="task-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Paperclip className="size-3.5" />
                  Lampiran ({attachments.length})
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted">
                  {uploading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Upload className="size-3.5" />
                  )}
                  <span>Upload File</span>
                  <input
                    type="file"
                    className="sr-only"
                    accept=".pdf,.png,.jpg,.jpeg,.docx"
                    disabled={uploading}
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void handleExtraUpload(picked);
                    }}
                  />
                </label>
              </div>

              {attachments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada file lampiran (PDF, PNG, JPG, DOCX — maks 2 MB).
                </p>
              ) : (
                <ul className="divide-y rounded-md border bg-background">
                  {attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{att.originalName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {formatBytes(att.sizeBytes)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/attachments/${att.id}/download`}
                          className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted"
                          aria-label={`Unduh ${att.originalName}`}
                        >
                          <Download className="size-3.5" />
                        </a>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Hapus ${att.originalName}`}
                          disabled={deletingAttId === att.id}
                          onClick={() => handleDeleteAttachment(att.id)}
                        >
                          {deletingAttId === att.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5 text-destructive" />
                          )}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Simpan Perubahan" : "Buat Task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

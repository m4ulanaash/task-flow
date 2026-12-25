"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProjectMemberItem } from "@/components/projects/types";

interface MembersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  ownerId: string;
  members: ProjectMemberItem[];
  onUpdated: () => Promise<void>;
}

export function MembersModal({
  open,
  onOpenChange,
  projectId,
  ownerId,
  members,
  onUpdated,
}: MembersModalProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim()) return;

    setAdding(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal menambahkan anggota.");
        return;
      }
      setEmail("");
      await onUpdated();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(userId: string) {
    setError("");
    setRemovingId(userId);
    try {
      const res = await fetch(`/api/projects/${projectId}/members/${userId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Gagal menghapus anggota.");
        return;
      }
      await onUpdated();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Kelola Anggota Proyek</DialogTitle>
          <DialogDescription>
            Tambahkan anggota tim terdaftar menggunakan email mereka.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            type="email"
            placeholder="email@taskflow.dev"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" disabled={adding}>
            {adding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" />
            )}
            Tambah
          </Button>
        </form>

        <div className="max-h-64 divide-y overflow-y-auto rounded-lg border">
          {members.map((m) => {
            const isOwner = m.userId === ownerId;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-medium">{m.user.name}</p>
                    {isOwner && <Badge variant="default">Owner</Badge>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.user.email}
                  </p>
                </div>
                {!isOwner && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus ${m.user.name}`}
                    disabled={removingId === m.userId}
                    onClick={() => handleRemove(m.userId)}
                  >
                    {removingId === m.userId ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5 text-destructive" />
                    )}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto mt-10 max-w-md">
      <CardHeader>
        <div className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="size-5" />
          <CardTitle>Terjadi Kesalahan</CardTitle>
        </div>
        <CardDescription>
          {error.message || "Gagal memuat halaman. Silakan coba lagi."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" onClick={reset} size="sm">
          <RotateCcw className="size-4" />
          Coba Lagi
        </Button>
      </CardContent>
    </Card>
  );
}

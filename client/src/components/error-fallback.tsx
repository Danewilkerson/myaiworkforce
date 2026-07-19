import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorFallback({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Something went wrong";

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10">
        <AlertTriangle className="size-7 text-destructive" />
      </div>
      <p className="text-lg font-medium">Something went wrong</p>
      <p className="max-w-md break-words text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" className="mt-2" onClick={() => window.location.reload()}>
        <RotateCw className="size-4" />
        Reload app
      </Button>
    </div>
  );
}

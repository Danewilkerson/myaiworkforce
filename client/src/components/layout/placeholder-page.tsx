import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";

export function PlaceholderPage({
  title,
  description,
  icon: Icon,
  phase,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  phase: string;
}) {
  return (
    <div className="flex flex-col">
      <PageHeader title={title} description={description} />
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 py-24 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
            <Icon className="size-7 text-muted-foreground" />
          </div>
          <p className="text-lg font-medium">Nothing here yet</p>
          <p className="text-sm text-muted-foreground">
            This area is under construction and will light up soon.
          </p>
          <Badge variant="secondary">{phase}</Badge>
        </div>
      </div>
    </div>
  );
}

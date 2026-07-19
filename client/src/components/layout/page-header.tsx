import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex h-auto min-h-14 flex-wrap items-center justify-between gap-3 border-b px-6 py-3">
      <div>
        <h1 className="text-lg font-semibold leading-tight">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions}
    </header>
  );
}

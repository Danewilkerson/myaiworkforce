import { toast } from "sonner";
import { MoreHorizontal, Pencil, Thermometer, Trash2 } from "lucide-react";
import { AI_PROVIDER_LABELS, type Employee } from "@workforce/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useUpdateEmployee } from "../api";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function EmployeeCard({
  employee,
  onEdit,
  onDelete,
}: {
  employee: Employee;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const updateEmployee = useUpdateEmployee();

  const toggleEnabled = async (enabled: boolean) => {
    try {
      await updateEmployee.mutateAsync({ id: employee.id, input: { enabled } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update");
    }
  };

  return (
    <Card className={cn("transition-opacity", !employee.enabled && "opacity-60")}>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {initials(employee.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium leading-tight">{employee.name}</p>
            <p className="truncate text-sm text-muted-foreground">{employee.role}</p>
          </div>
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Switch
                    checked={employee.enabled}
                    onCheckedChange={(checked) => void toggleEnabled(checked)}
                    aria-label="Toggle employee"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {employee.enabled ? "Enabled" : "Disabled"}
              </TooltipContent>
            </Tooltip>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mr-2 size-8 text-muted-foreground"
                >
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Employee actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{AI_PROVIDER_LABELS[employee.provider]}</Badge>
          {employee.model ? (
            <Badge variant="secondary" className="max-w-40">
              <span className="truncate">{employee.model}</span>
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-muted-foreground">
              No model assigned
            </Badge>
          )}
          <Badge variant="outline" className="gap-1">
            <Thermometer className="size-3" />
            {employee.temperature.toFixed(1)}
          </Badge>
        </div>
        {employee.skills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {employee.skills.slice(0, 5).map((skill) => (
              <span
                key={skill}
                className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
              >
                {skill}
              </span>
            ))}
            {employee.skills.length > 5 && (
              <span className="px-1 py-0.5 text-xs text-muted-foreground">
                +{employee.skills.length - 5} more
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

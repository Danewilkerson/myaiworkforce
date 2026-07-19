import { toast } from "sonner";
import { Bot, MessagesSquare, User } from "lucide-react";
import {
  TASK_STATUSES,
  type MessageWithEmployee,
  type TaskStatus,
  type TaskWithAssignee,
} from "@workforce/shared";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTaskMessages, useUpdateTask } from "../api";
import { TASK_STATUS_META, TaskStatusIcon } from "./task-status";

export function TaskDetailSheet({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: TaskWithAssignee;
}) {
  const updateTask = useUpdateTask();
  const messages = useTaskMessages(open ? task?.id : undefined);

  const changeStatus = async (status: TaskStatus) => {
    if (!task) return;
    try {
      await updateTask.mutateAsync({ id: task.id, input: { status } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update status");
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{task?.title}</SheetTitle>
          <SheetDescription>
            {task?.description || "No description"}
          </SheetDescription>
        </SheetHeader>

        {task && (
          <div className="space-y-6 px-4 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={task.status}
                onValueChange={(status) => void changeStatus(status as TaskStatus)}
              >
                <SelectTrigger className="h-8 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      <TaskStatusIcon status={status} />
                      {TASK_STATUS_META[status].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Badge variant="outline" className="gap-1.5">
                <User className="size-3.5" />
                {task.assignedEmployeeName ?? "Unassigned"}
              </Badge>
            </div>

            <Separator />

            <div>
              <h4 className="mb-3 flex items-center gap-2 text-sm font-medium">
                <MessagesSquare className="size-4 text-muted-foreground" />
                Conversation
              </h4>
              {messages.isPending ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : messages.data === undefined || messages.data.length === 0 ? (
                <div className="rounded-lg border border-dashed px-4 py-10 text-center">
                  <p className="text-sm font-medium">No conversation yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    When your AI team works on this task, their discussion
                    appears here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.data.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MessageBubble({ message }: { message: MessageWithEmployee }) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  if (isSystem) {
    return (
      <p className="px-2 text-center text-xs italic text-muted-foreground">
        {message.content}
      </p>
    );
  }

  return (
    <div className={cn("flex gap-2.5", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
        )}
      >
        {isUser ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
      </div>
      <div className={cn("min-w-0 max-w-[85%]", isUser && "text-right")}>
        <p className="mb-0.5 text-xs text-muted-foreground">
          {isUser
            ? "You"
            : (message.employeeName ?? "AI") +
              (message.employeeRole ? ` · ${message.employeeRole}` : "")}
          <span className="ml-1.5">
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </p>
        <div
          className={cn(
            "inline-block whitespace-pre-wrap rounded-lg px-3 py-2 text-left text-sm",
            isUser ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          {message.content}
        </div>
      </div>
    </div>
  );
}

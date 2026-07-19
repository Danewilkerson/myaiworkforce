import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, MessagesSquare, Play, Square, User } from "lucide-react";
import {
  RUN_STEP_LABELS,
  TASK_STATUSES,
  type MessageWithEmployee,
  type TaskStatus,
  type TaskWithAssignee,
} from "@workforce/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { MessageMarkdown } from "@/components/message-markdown";
import { cn } from "@/lib/utils";
import { useTaskMessages, useUpdateTask } from "../api";
import { useTaskRun, type ActiveStep } from "../use-task-run";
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
  const run = useTaskRun(task?.id, task?.projectId ?? "");
  const [instruction, setInstruction] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // Keep the newest message / stream text in view while a run progresses.
  useEffect(() => {
    if (run.isRunning) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [run.isRunning, run.streamText, messages.data?.length]);

  const changeStatus = async (status: TaskStatus) => {
    if (!task) return;
    try {
      await updateTask.mutateAsync({ id: task.id, input: { status } });
    } catch {
      // Handled by the global mutation error toast.
    }
  };

  const startRun = () => {
    const text = instruction.trim();
    setInstruction("");
    void run.start(text || undefined);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{task?.title}</SheetTitle>
          <SheetDescription>
            {task?.description || "No description"}
          </SheetDescription>
        </SheetHeader>

        {task && (
          <>
            <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  value={task.status}
                  onValueChange={(status) => void changeStatus(status as TaskStatus)}
                  disabled={run.isRunning}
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
                ) : (messages.data ?? []).length === 0 && !run.isRunning ? (
                  <div className="rounded-lg border border-dashed px-4 py-10 text-center">
                    <p className="text-sm font-medium">No conversation yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Run this task to watch your AI team work on it together.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(messages.data ?? []).map((message) => (
                      <MessageBubble key={message.id} message={message} />
                    ))}
                    {run.isRunning && (
                      <StreamingBubble step={run.step} text={run.streamText} />
                    )}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            <div className="border-t p-4">
              {run.isRunning ? (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={run.cancel}
                >
                  <Square className="size-4" />
                  Stop run
                </Button>
              ) : (
                <div className="flex items-end gap-2">
                  <Textarea
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        startRun();
                      }
                    }}
                    placeholder="Optional instructions for the team…"
                    className="max-h-32 min-h-9 flex-1 resize-none"
                    rows={1}
                  />
                  <Button onClick={startRun} className="shrink-0">
                    <Play className="size-4" />
                    Run
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function StreamingBubble({ step, text }: { step: ActiveStep | null; text: string }) {
  return (
    <div className="flex gap-2.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Bot className="size-3.5" />
      </div>
      <div className="min-w-0 max-w-[85%]">
        <p className="mb-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          {step ? (
            <>
              <span className="font-medium text-foreground">{step.employeeName}</span>
              · {step.employeeRole} · {RUN_STEP_LABELS[step.kind]}
            </>
          ) : (
            "Assembling the team"
          )}
          <Loader2 className="size-3 animate-spin" />
        </p>
        {text && (
          <div className="inline-block rounded-lg bg-muted px-3 py-2 text-left text-sm">
            <MessageMarkdown content={text} />
          </div>
        )}
      </div>
    </div>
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
            "inline-block rounded-lg px-3 py-2 text-left text-sm",
            isUser
              ? "whitespace-pre-wrap bg-primary text-primary-foreground"
              : "bg-muted",
          )}
        >
          {isUser ? message.content : <MessageMarkdown content={message.content} />}
        </div>
      </div>
    </div>
  );
}

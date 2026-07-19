import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowLeft,
  ClipboardList,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import {
  TASK_STATUSES,
  type TaskStatus,
  type TaskWithAssignee,
} from "@workforce/shared";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDeleteTask,
  useProject,
  useProjectTasks,
  useUpdateTask,
} from "@/features/projects/api";
import { TaskDetailSheet } from "@/features/projects/components/task-detail-sheet";
import { TaskFormDialog } from "@/features/projects/components/task-form-dialog";
import {
  TASK_STATUS_META,
  TaskStatusIcon,
} from "@/features/projects/components/task-status";

export const Route = createFileRoute("/projects/$projectId")({
  component: ProjectDetailPage,
});

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const { data: project, isPending: projectPending } = useProject(projectId);
  const { data: tasks, isPending: tasksPending } = useProjectTasks(projectId);

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithAssignee>();
  const [deletingTask, setDeletingTask] = useState<TaskWithAssignee>();
  const [viewingTaskId, setViewingTaskId] = useState<string>();
  const deleteTask = useDeleteTask(projectId);

  // Read the viewed task from the live query so the sheet updates on changes.
  const viewingTask = tasks?.find((t) => t.id === viewingTaskId);

  const openCreateTask = () => {
    setEditingTask(undefined);
    setTaskFormOpen(true);
  };

  const confirmDeleteTask = async () => {
    if (!deletingTask) return;
    try {
      await deleteTask.mutateAsync(deletingTask.id);
      toast.success("Task deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete task");
    } finally {
      setDeletingTask(undefined);
    }
  };

  if (projectPending) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 pt-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <p className="text-lg font-medium">Project not found</p>
        <Button variant="outline" asChild>
          <Link to="/projects">
            <ArrowLeft className="size-4" />
            Back to projects
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHeader
        title={project.name}
        description={project.description || "No description"}
        actions={
          <Button size="sm" onClick={openCreateTask}>
            <Plus className="size-4" />
            New task
          </Button>
        }
      />

      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" asChild>
            <Link to="/projects">
              <ArrowLeft className="size-4" />
              All projects
            </Link>
          </Button>
          {project.status === "archived" && <Badge variant="secondary">Archived</Badge>}
        </div>

        {tasksPending ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        ) : tasks === undefined || tasks.length === 0 ? (
          <TasksEmptyState onCreate={openCreateTask} />
        ) : (
          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
            {TASK_STATUSES.map((status) => (
              <TaskColumn
                key={status}
                status={status}
                tasks={tasks.filter((t) => t.status === status)}
                onView={(task) => setViewingTaskId(task.id)}
                onEdit={(task) => {
                  setEditingTask(task);
                  setTaskFormOpen(true);
                }}
                onDelete={setDeletingTask}
              />
            ))}
          </div>
        )}
      </div>

      <TaskFormDialog
        open={taskFormOpen}
        onOpenChange={setTaskFormOpen}
        projectId={projectId}
        teamId={project.teamId}
        task={editingTask}
      />
      <TaskDetailSheet
        open={viewingTaskId !== undefined}
        onOpenChange={(open) => {
          if (!open) setViewingTaskId(undefined);
        }}
        task={viewingTask}
      />
      <ConfirmDialog
        open={deletingTask !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(undefined);
        }}
        title={`Delete "${deletingTask?.title}"?`}
        description="This will permanently delete the task and its conversation history."
        onConfirm={() => void confirmDeleteTask()}
      />
    </div>
  );
}

function TaskColumn({
  status,
  tasks,
  onView,
  onEdit,
  onDelete,
}: {
  status: TaskStatus;
  tasks: TaskWithAssignee[];
  onView: (task: TaskWithAssignee) => void;
  onEdit: (task: TaskWithAssignee) => void;
  onDelete: (task: TaskWithAssignee) => void;
}) {
  const meta = TASK_STATUS_META[status];

  return (
    <div className="rounded-xl bg-muted/40 p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <TaskStatusIcon status={status} />
        <h3 className="text-sm font-medium">{meta.label}</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
      </div>
      <div className="space-y-2">
        {tasks.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs text-muted-foreground">
            No tasks
          </p>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onView={() => onView(task)}
              onEdit={() => onEdit(task)}
              onDelete={() => onDelete(task)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TaskCard({
  task,
  onView,
  onEdit,
  onDelete,
}: {
  task: TaskWithAssignee;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const updateTask = useUpdateTask();

  const moveTo = async (status: TaskStatus) => {
    try {
      await updateTask.mutateAsync({ id: task.id, input: { status } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to move task");
    }
  };

  return (
    <Card
      className="cursor-pointer gap-0 py-3 transition-shadow hover:shadow-md"
      onClick={onView}
    >
      <CardContent className="space-y-2 px-3">
        <div className="flex items-start justify-between gap-1">
          <p className="text-sm font-medium leading-snug">{task.title}</p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-mr-1.5 -mt-1 size-7 shrink-0 text-muted-foreground"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Task actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {TASK_STATUSES.filter((s) => s !== task.status).map((status) => (
                <DropdownMenuItem key={status} onClick={() => void moveTo(status)}>
                  <TaskStatusIcon status={status} />
                  Move to {TASK_STATUS_META[status].label.toLowerCase()}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 className="size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {task.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {task.description}
          </p>
        )}
        <div className="flex items-center gap-1.5 pt-0.5">
          {task.assignedEmployeeName ? (
            <Badge variant="outline" className="gap-1 text-xs font-normal">
              <Users className="size-3" />
              {task.assignedEmployeeName}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">Unassigned</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function TasksEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <ClipboardList className="size-7 text-muted-foreground" />
      </div>
      <p className="text-lg font-medium">No tasks yet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Break the project into tasks. In Phase 5 your AI team picks them up and
        works on them together.
      </p>
      <Button onClick={onCreate} className="mt-2">
        <Plus className="size-4" />
        Create your first task
      </Button>
    </div>
  );
}

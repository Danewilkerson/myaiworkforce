import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Archive,
  ArchiveRestore,
  FolderKanban,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import type { ProjectWithMeta } from "@workforce/shared";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ProjectFormDialog } from "@/features/projects/components/project-form-dialog";
import {
  useDeleteProject,
  useProjects,
  useUpdateProject,
} from "@/features/projects/api";
import { useTeams } from "@/features/teams/api";

export const Route = createFileRoute("/projects/")({
  component: ProjectsPage,
});

function ProjectsPage() {
  const { data: projects, isPending } = useProjects();
  const { data: teams } = useTeams();
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectWithMeta>();
  const [deletingProject, setDeletingProject] = useState<ProjectWithMeta>();
  const deleteProject = useDeleteProject();
  const updateProject = useUpdateProject();

  const hasTeams = teams !== undefined && teams.length > 0;

  const openCreate = () => {
    setEditingProject(undefined);
    setFormOpen(true);
  };

  const toggleArchived = async (project: ProjectWithMeta) => {
    const status = project.status === "active" ? "archived" : "active";
    try {
      await updateProject.mutateAsync({ id: project.id, input: { status } });
      toast.success(status === "archived" ? "Project archived" : "Project restored");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update project");
    }
  };

  const confirmDelete = async () => {
    if (!deletingProject) return;
    try {
      await deleteProject.mutateAsync(deletingProject.id);
      toast.success(`Project "${deletingProject.name}" deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete project");
    } finally {
      setDeletingProject(undefined);
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Projects"
        description="Give your team projects and tasks to collaborate on"
        actions={
          <Button onClick={openCreate} disabled={!hasTeams}>
            <Plus className="size-4" />
            New project
          </Button>
        }
      />

      <div className="p-6">
        {isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-44" />
            ))}
          </div>
        ) : projects === undefined || projects.length === 0 ? (
          <EmptyState hasTeams={hasTeams} onCreate={openCreate} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={() => {
                  setEditingProject(project);
                  setFormOpen(true);
                }}
                onToggleArchived={() => void toggleArchived(project)}
                onDelete={() => setDeletingProject(project)}
              />
            ))}
          </div>
        )}
      </div>

      <ProjectFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        project={editingProject}
      />
      <ConfirmDialog
        open={deletingProject !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(undefined);
        }}
        title={`Delete "${deletingProject?.name}"?`}
        description="This will permanently delete the project, its tasks, and all conversation history."
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

function ProjectCard({
  project,
  onEdit,
  onToggleArchived,
  onDelete,
}: {
  project: ProjectWithMeta;
  onEdit: () => void;
  onToggleArchived: () => void;
  onDelete: () => void;
}) {
  const archived = project.status === "archived";

  return (
    <Card className={archived ? "opacity-60 transition-shadow hover:shadow-md" : "group relative transition-shadow hover:shadow-md"}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <Link
            to="/projects/$projectId"
            params={{ projectId: project.id }}
            className="min-w-0 after:absolute after:inset-0"
          >
            <CardTitle className="truncate text-base">{project.name}</CardTitle>
          </Link>
          <div className="flex items-center gap-1.5">
            {archived && (
              <Badge variant="secondary" className="relative z-10">
                Archived
              </Badge>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative z-10 -mr-2 -mt-1 size-8 text-muted-foreground"
                >
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Project actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-20">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onToggleArchived}>
                  {archived ? (
                    <>
                      <ArchiveRestore className="size-4" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="size-4" />
                      Archive
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <CardDescription className="line-clamp-2 min-h-10">
          {project.description || "No description"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" className="gap-1.5">
          <Users className="size-3.5" />
          {project.teamName}
        </Badge>
        <Badge variant="secondary" className="gap-1.5">
          <ListChecks className="size-3.5" />
          {project.completedTaskCount}/{project.taskCount} task
          {project.taskCount === 1 ? "" : "s"}
        </Badge>
      </CardContent>
    </Card>
  );
}

function EmptyState({ hasTeams, onCreate }: { hasTeams: boolean; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <FolderKanban className="size-7 text-muted-foreground" />
      </div>
      <p className="text-lg font-medium">No projects yet</p>
      {hasTeams ? (
        <>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create a project, add tasks, and your AI team will collaborate on
            them.
          </p>
          <Button onClick={onCreate} className="mt-2">
            <Plus className="size-4" />
            Create your first project
          </Button>
        </>
      ) : (
        <>
          <p className="max-w-sm text-sm text-muted-foreground">
            Projects belong to a team — create a team with AI employees first.
          </p>
          <Button asChild className="mt-2">
            <Link to="/teams">
              <Users className="size-4" />
              Go to Teams
            </Link>
          </Button>
        </>
      )}
    </div>
  );
}

import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Bot, MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import type { Team, TeamWithCount } from "@workforce/shared";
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
import { TeamFormDialog } from "@/features/teams/components/team-form-dialog";
import { useDeleteTeam, useTeams } from "@/features/teams/api";

export const Route = createFileRoute("/teams/")({
  head: () => ({ meta: [{ title: "Teams · AI Workforce Builder" }] }),
  component: TeamsPage,
});

function TeamsPage() {
  const { data: teams, isPending } = useTeams();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team>();
  const [deletingTeam, setDeletingTeam] = useState<TeamWithCount>();
  const deleteTeam = useDeleteTeam();

  const openCreate = () => {
    setEditingTeam(undefined);
    setFormOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditingTeam(team);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingTeam) return;
    try {
      await deleteTeam.mutateAsync(deletingTeam.id);
      toast.success(`Team "${deletingTeam.name}" deleted`);
    } catch {
      // Handled by the global mutation error toast.
    } finally {
      setDeletingTeam(undefined);
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Teams"
        description="Create and manage your AI teams and employees"
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            New team
          </Button>
        }
      />

      <div className="p-6">
        {isPending ? (
          <TeamsGridSkeleton />
        ) : teams === undefined || teams.length === 0 ? (
          <EmptyState onCreate={openCreate} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                onEdit={() => openEdit(team)}
                onDelete={() => setDeletingTeam(team)}
              />
            ))}
          </div>
        )}
      </div>

      <TeamFormDialog open={formOpen} onOpenChange={setFormOpen} team={editingTeam} />
      <ConfirmDialog
        open={deletingTeam !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeletingTeam(undefined);
        }}
        title={`Delete "${deletingTeam?.name}"?`}
        description={
          deletingTeam && deletingTeam.employeeCount > 0
            ? `This will permanently delete the team and its ${deletingTeam.employeeCount} AI employee${deletingTeam.employeeCount === 1 ? "" : "s"}.`
            : "This will permanently delete the team."
        }
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

function TeamCard({
  team,
  onEdit,
  onDelete,
}: {
  team: TeamWithCount;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="group relative transition-shadow hover:shadow-md">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <Link
            to="/teams/$teamId"
            params={{ teamId: team.id }}
            className="min-w-0 after:absolute after:inset-0"
          >
            <CardTitle className="truncate text-base">{team.name}</CardTitle>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 -mr-2 -mt-1 size-8 text-muted-foreground"
              >
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Team actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-20">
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
        <CardDescription className="line-clamp-2 min-h-10">
          {team.description || "No description"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Badge variant="secondary" className="gap-1.5">
          <Bot className="size-3.5" />
          {team.employeeCount} employee{team.employeeCount === 1 ? "" : "s"}
        </Badge>
      </CardContent>
    </Card>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <Users className="size-7 text-muted-foreground" />
      </div>
      <p className="text-lg font-medium">No teams yet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Create your first team, then add AI employees with different roles and
        skills.
      </p>
      <Button onClick={onCreate} className="mt-2">
        <Plus className="size-4" />
        Create your first team
      </Button>
    </div>
  );
}

function TeamsGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-40" />
      ))}
    </div>
  );
}

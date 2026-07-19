import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Bot, Pencil, Plus } from "lucide-react";
import type { Employee } from "@workforce/shared";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmployeeCard } from "@/features/teams/components/employee-card";
import { EmployeeFormSheet } from "@/features/teams/components/employee-form-sheet";
import { TeamFormDialog } from "@/features/teams/components/team-form-dialog";
import {
  useDeleteEmployee,
  useTeam,
  useTeamEmployees,
} from "@/features/teams/api";

export const Route = createFileRoute("/teams/$teamId")({
  head: () => ({ meta: [{ title: "Team · AI Workforce Builder" }] }),
  component: TeamDetailPage,
});

function TeamDetailPage() {
  const { teamId } = Route.useParams();
  const { data: team, isPending: teamPending } = useTeam(teamId);
  const { data: employees, isPending: employeesPending } = useTeamEmployees(teamId);

  const [teamFormOpen, setTeamFormOpen] = useState(false);
  const [employeeFormOpen, setEmployeeFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee>();
  const [deletingEmployee, setDeletingEmployee] = useState<Employee>();
  const deleteEmployee = useDeleteEmployee(teamId);

  const openCreateEmployee = () => {
    setEditingEmployee(undefined);
    setEmployeeFormOpen(true);
  };

  const openEditEmployee = (employee: Employee) => {
    setEditingEmployee(employee);
    setEmployeeFormOpen(true);
  };

  const confirmDeleteEmployee = async () => {
    if (!deletingEmployee) return;
    try {
      await deleteEmployee.mutateAsync(deletingEmployee.id);
      toast.success(`${deletingEmployee.name} removed from the team`);
    } catch {
      // Handled by the global mutation error toast.
    } finally {
      setDeletingEmployee(undefined);
    }
  };

  if (teamPending) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  if (!team) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <p className="text-lg font-medium">Team not found</p>
        <Button variant="outline" asChild>
          <Link to="/teams">
            <ArrowLeft className="size-4" />
            Back to teams
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHeader
        title={team.name}
        description={team.description || "No description"}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setTeamFormOpen(true)}>
              <Pencil className="size-4" />
              Edit team
            </Button>
            <Button size="sm" onClick={openCreateEmployee}>
              <Plus className="size-4" />
              Add employee
            </Button>
          </div>
        }
      />

      <div className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" asChild>
            <Link to="/teams">
              <ArrowLeft className="size-4" />
              All teams
            </Link>
          </Button>
        </div>

        {employeesPending ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48" />
            ))}
          </div>
        ) : employees === undefined || employees.length === 0 ? (
          <EmployeesEmptyState onCreate={openCreateEmployee} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {employees.map((employee) => (
              <EmployeeCard
                key={employee.id}
                employee={employee}
                onEdit={() => openEditEmployee(employee)}
                onDelete={() => setDeletingEmployee(employee)}
              />
            ))}
          </div>
        )}
      </div>

      <TeamFormDialog open={teamFormOpen} onOpenChange={setTeamFormOpen} team={team} />
      <EmployeeFormSheet
        open={employeeFormOpen}
        onOpenChange={setEmployeeFormOpen}
        teamId={teamId}
        employee={editingEmployee}
      />
      <ConfirmDialog
        open={deletingEmployee !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeletingEmployee(undefined);
        }}
        title={`Remove ${deletingEmployee?.name}?`}
        description="This will permanently delete this AI employee and their conversation history."
        confirmLabel="Remove"
        onConfirm={() => void confirmDeleteEmployee()}
      />
    </div>
  );
}

function EmployeesEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <Bot className="size-7 text-muted-foreground" />
      </div>
      <p className="text-lg font-medium">No employees yet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Add AI employees with different roles — a project manager, designer,
        developers — and they'll collaborate on your projects.
      </p>
      <Button onClick={onCreate} className="mt-2">
        <Plus className="size-4" />
        Add your first employee
      </Button>
    </div>
  );
}

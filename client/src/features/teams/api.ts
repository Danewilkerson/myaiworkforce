import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  CreateEmployeeInput,
  CreateTeamInput,
  Employee,
  Team,
  UpdateEmployeeInput,
  UpdateTeamInput,
} from "@workforce/shared";
import { api } from "@/lib/api-client";

export type TeamWithCount = Team & { employeeCount: number };

export const teamKeys = {
  all: ["teams"] as const,
  detail: (id: string) => ["teams", id] as const,
  employees: (teamId: string) => ["teams", teamId, "employees"] as const,
};

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export function useTeams() {
  return useQuery({
    queryKey: teamKeys.all,
    queryFn: () => api.get<TeamWithCount[]>("/teams"),
  });
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: teamKeys.detail(id),
    queryFn: () => api.get<Team>(`/teams/${id}`),
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTeamInput) => api.post<Team>("/teams", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTeamInput }) =>
      api.put<Team>(`/teams/${id}`, input),
    onSuccess: (team) => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
      queryClient.setQueryData(teamKeys.detail(team.id), team);
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ deleted: true }>(`/teams/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------

export function useTeamEmployees(teamId: string) {
  return useQuery({
    queryKey: teamKeys.employees(teamId),
    queryFn: () => api.get<Employee[]>(`/teams/${teamId}/employees`),
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEmployeeInput) =>
      api.post<Employee>("/employees", input),
    onSuccess: (employee) => {
      void queryClient.invalidateQueries({
        queryKey: teamKeys.employees(employee.teamId),
      });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEmployeeInput }) =>
      api.put<Employee>(`/employees/${id}`, input),
    onSuccess: (employee) => {
      void queryClient.invalidateQueries({
        queryKey: teamKeys.employees(employee.teamId),
      });
    },
  });
}

export function useDeleteEmployee(teamId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ deleted: true }>(`/employees/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.employees(teamId) });
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

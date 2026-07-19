import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AiProvider,
  AppSettings,
  ModelInfo,
  ProviderHealth,
  ProviderInfo,
  UpdateSettingsInput,
} from "@workforce/shared";
import { api } from "@/lib/api-client";

export const providerKeys = {
  all: ["providers"] as const,
  health: (id: AiProvider) => ["providers", id, "health"] as const,
  models: (id: AiProvider) => ["providers", id, "models"] as const,
  settings: ["settings"] as const,
};

export function useProviders() {
  return useQuery({
    queryKey: providerKeys.all,
    queryFn: () => api.get<ProviderInfo[]>("/providers"),
  });
}

export function useProviderHealth(id: AiProvider, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: providerKeys.health(id),
    queryFn: () => api.get<ProviderHealth>(`/providers/${id}/health`),
    refetchInterval: 15_000,
    enabled: options?.enabled ?? true,
  });
}

export function useProviderModels(id: AiProvider, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: providerKeys.models(id),
    queryFn: () => api.get<ModelInfo[]>(`/providers/${id}/models`),
    enabled: options?.enabled ?? true,
    retry: false,
  });
}

export function useUpdateProviderKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, apiKey }: { provider: AiProvider; apiKey: string }) =>
      api.put<ProviderInfo>(`/providers/${provider}/key`, { apiKey }),
    onSuccess: (_info, { provider }) => {
      void queryClient.invalidateQueries({ queryKey: providerKeys.all });
      void queryClient.invalidateQueries({ queryKey: providerKeys.health(provider) });
      void queryClient.invalidateQueries({ queryKey: providerKeys.models(provider) });
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: providerKeys.settings,
    queryFn: () => api.get<AppSettings>("/settings"),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSettingsInput) =>
      api.put<AppSettings>("/settings", input),
    onSuccess: (settings) => {
      queryClient.setQueryData(providerKeys.settings, settings);
      // Connection details changed — recheck health and models.
      void queryClient.invalidateQueries({ queryKey: providerKeys.all });
      void queryClient.invalidateQueries({ queryKey: providerKeys.health("ollama") });
      void queryClient.invalidateQueries({ queryKey: providerKeys.models("ollama") });
    },
  });
}

export function formatModelSize(bytes: number | undefined): string | null {
  if (!bytes) return null;
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

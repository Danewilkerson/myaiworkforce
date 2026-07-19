import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Check,
  Cloud,
  HardDrive,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatModelSize,
  providerKeys,
  useProviderHealth,
  useProviderModels,
  useProviders,
  useSettings,
  useUpdateSettings,
} from "@/features/providers/api";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Settings"
        description="Configure AI providers and application preferences"
      />
      <div className="flex max-w-3xl flex-col gap-6 p-6">
        <OllamaCard />
        <ProvidersOverviewCard />
      </div>
    </div>
  );
}

function OllamaCard() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const health = useProviderHealth("ollama");
  const models = useProviderModels("ollama", { enabled: health.data?.ok === true });
  const queryClient = useQueryClient();

  const [url, setUrl] = useState("");
  useEffect(() => {
    if (settings) setUrl(settings.ollamaBaseUrl);
  }, [settings]);

  const isDirty = settings !== undefined && url !== settings.ollamaBaseUrl;

  const save = async () => {
    try {
      await updateSettings.mutateAsync({ ollamaBaseUrl: url.trim() });
      toast.success("Ollama URL saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    }
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: providerKeys.health("ollama") });
    void queryClient.invalidateQueries({ queryKey: providerKeys.models("ollama") });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              Ollama
              <ConnectionBadge
                pending={health.isPending}
                ok={health.data?.ok === true}
                message={health.data?.message}
              />
            </CardTitle>
            <CardDescription className="mt-1.5">
              Run AI models locally on your machine — free and private.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={health.isFetching}
          >
            <RefreshCw className={health.isFetching ? "size-4 animate-spin" : "size-4"} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="ollama-url">Server URL</Label>
          <div className="flex gap-2">
            <Input
              id="ollama-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://localhost:11434"
              className="font-mono text-sm"
            />
            <Button onClick={() => void save()} disabled={!isDirty || updateSettings.isPending}>
              {updateSettings.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Save"
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Where your Ollama server is running. The default works for a local
            install.
          </p>
        </div>

        <Separator />

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h4 className="text-sm font-medium">Detected models</h4>
            {models.data && (
              <span className="text-xs text-muted-foreground">
                {models.data.length} model{models.data.length === 1 ? "" : "s"}
              </span>
            )}
          </div>

          {health.data?.ok === false ? (
            <EmptyModelsMessage
              title="Ollama is not reachable"
              body="Start Ollama and hit Refresh. Install it from ollama.com if you haven't yet."
            />
          ) : models.isPending ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : models.data === undefined || models.data.length === 0 ? (
            <EmptyModelsMessage
              title="No models installed"
              body={
                <>
                  Pull a model with{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                    ollama pull llama3.1
                  </code>{" "}
                  and hit Refresh.
                </>
              }
            />
          ) : (
            <ul className="divide-y rounded-lg border">
              {models.data.map((model) => (
                <li key={model.id} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="truncate font-mono text-sm">{model.name}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-1.5">
                    {model.family && (
                      <Badge variant="outline" className="text-xs">
                        {model.family}
                      </Badge>
                    )}
                    {formatModelSize(model.sizeBytes) && (
                      <Badge variant="secondary" className="text-xs">
                        {formatModelSize(model.sizeBytes)}
                      </Badge>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ConnectionBadge({
  pending,
  ok,
  message,
}: {
  pending: boolean;
  ok: boolean;
  message?: string;
}) {
  if (pending) {
    return (
      <Badge variant="outline" className="gap-1 font-normal">
        <Loader2 className="size-3 animate-spin" />
        Checking…
      </Badge>
    );
  }
  if (ok) {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-emerald-500/40 font-normal text-emerald-600 dark:text-emerald-400"
      >
        <Check className="size-3" />
        {message ?? "Connected"}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 border-destructive/40 font-normal text-destructive">
      <XCircle className="size-3" />
      Not connected
    </Badge>
  );
}

function EmptyModelsMessage({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed px-4 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function ProvidersOverviewCard() {
  const { data: providers, isPending } = useProviders();

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI providers</CardTitle>
        <CardDescription>
          Combine local and cloud models in the same team. Cloud providers
          arrive in Phase 6.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-40" />
        ) : (
          <ul className="divide-y rounded-lg border">
            {providers?.map((provider) => (
              <li key={provider.id} className="flex items-center gap-3 px-3 py-2.5">
                {provider.local ? (
                  <HardDrive className="size-4 text-muted-foreground" />
                ) : (
                  <Cloud className="size-4 text-muted-foreground" />
                )}
                <span className="text-sm font-medium">{provider.label}</span>
                <span className="ml-auto">
                  {provider.available ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                    >
                      Available
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-muted-foreground">
                      Coming soon
                    </Badge>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

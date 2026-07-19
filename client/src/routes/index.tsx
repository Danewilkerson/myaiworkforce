import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, Bot, FolderKanban, Users } from "lucide-react";
import { api } from "@/lib/api-client";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const Route = createFileRoute("/")({
  component: DashboardPage,
});

interface HealthStatus {
  status: "ok";
  timestamp: string;
}

interface WorkforceStats {
  teams: number;
  employees: number;
  projects: number;
}

const gettingStartedSteps = [
  {
    icon: Activity,
    title: "1. Connect Ollama",
    description: "Point the app at your local Ollama instance and detect installed models.",
  },
  {
    icon: Users,
    title: "2. Build your team",
    description: "Create AI employees with names, roles, skills, and system prompts.",
  },
  {
    icon: Bot,
    title: "3. Assign models",
    description: "Give each employee an AI model — local or cloud.",
  },
  {
    icon: FolderKanban,
    title: "4. Start a project",
    description: "Create a project, give the team a task, and watch them collaborate.",
  },
];

function DashboardPage() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Dashboard"
        description="Your AI workforce at a glance"
        actions={<ServerStatusBadge />}
      />

      <div className="flex flex-col gap-8 p-6">
        <section className="rounded-xl border bg-gradient-to-br from-primary/5 via-background to-background p-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            Welcome to AI Workforce Builder
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Instead of chatting with a single AI model, build an entire team of AI
            employees that collaborate on your projects — powered by local models
            through Ollama or your favorite cloud providers.
          </p>
        </section>

        <section>
          <h3 className="mb-4 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Getting started
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {gettingStartedSteps.map((step) => (
              <Card key={step.title}>
                <CardHeader>
                  <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <step.icon className="size-5" />
                  </div>
                  <CardTitle className="text-base">{step.title}</CardTitle>
                  <CardDescription>{step.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <WorkforceOverview />
      </div>
    </div>
  );
}

function WorkforceOverview() {
  const { data: stats } = useQuery({
    queryKey: ["stats"],
    queryFn: () => api.get<WorkforceStats>("/stats"),
  });

  return (
    <section>
      <h3 className="mb-4 text-sm font-medium uppercase tracking-wide text-muted-foreground">
        Workforce overview
      </h3>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Teams" value={stats?.teams} linkTo="/teams" />
        <StatCard icon={Bot} label="AI Employees" value={stats?.employees} linkTo="/teams" />
        <StatCard
          icon={FolderKanban}
          label="Projects"
          value={stats?.projects}
          linkTo="/projects"
        />
      </div>
    </section>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  linkTo,
}: {
  icon: typeof Users;
  label: string;
  value: number | undefined;
  hint?: string;
  linkTo?: string;
}) {
  const card = (
    <Card className={linkTo ? "transition-shadow hover:shadow-md" : undefined}>
      <CardContent className="flex items-center gap-4 pt-6">
        <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
          <Icon className="size-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-2xl font-semibold leading-none">{value ?? "–"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{label}</p>
        </div>
        {hint && <span className="ml-auto text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  );

  if (!linkTo) return card;
  return (
    <Link to={linkTo} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {card}
    </Link>
  );
}

function ServerStatusBadge() {
  const { data, isError, isPending } = useQuery({
    queryKey: ["health"],
    queryFn: () => api.get<HealthStatus>("/health"),
    refetchInterval: 15_000,
  });

  if (isPending) {
    return <Badge variant="outline">Checking server…</Badge>;
  }
  if (isError || data.status !== "ok") {
    return <Badge variant="destructive">Server offline</Badge>;
  }
  return (
    <Badge variant="outline" className="gap-1.5 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
      <span className="size-1.5 rounded-full bg-emerald-500" />
      Server online
    </Badge>
  );
}

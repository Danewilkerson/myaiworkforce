import type {
  Employee,
  Message,
  Project,
  RunStepKind,
  Task,
  Team,
} from "@workforce/shared";
import type { ChatMessage } from "../providers/types.js";

export interface RunContext {
  team: Team;
  project: Project;
  task: Task;
  employees: Employee[];
}

function describeColleagues(employees: Employee[], self: Employee): string {
  const others = employees.filter((e) => e.id !== self.id);
  if (others.length === 0) return "You are the only member of this team.";
  return others
    .map((e) => `- ${e.name} (${e.role})${e.skills.length ? ` — skills: ${e.skills.join(", ")}` : ""}`)
    .join("\n");
}

function buildSystemPrompt(employee: Employee, ctx: RunContext): string {
  const sections = [
    `You are ${employee.name}, ${employee.role} on the "${ctx.team.name}" team.`,
  ];
  if (employee.responsibilities) {
    sections.push(`Your responsibilities: ${employee.responsibilities}`);
  }
  if (employee.skills.length > 0) {
    sections.push(`Your skills: ${employee.skills.join(", ")}`);
  }
  if (employee.systemPrompt) {
    sections.push(employee.systemPrompt);
  }
  sections.push(
    `Your teammates:\n${describeColleagues(ctx.employees, employee)}`,
    `Current project: "${ctx.project.name}"${ctx.project.description ? ` — ${ctx.project.description}` : ""}`,
    "Stay in character. Be concise and concrete. Do not pretend to run code or access tools you don't have.",
  );
  return sections.join("\n\n");
}

const STEP_INSTRUCTIONS: Record<RunStepKind, string> = {
  plan: [
    "Write a short plan for how the team should complete this task.",
    "List the key steps and call out anything ambiguous or risky.",
    "Keep it under 10 bullet points. Do not do the work yourself.",
  ].join(" "),
  work: [
    "Complete this task now, following the conversation above.",
    "If a plan was proposed, follow it unless it is clearly wrong.",
    "Produce the actual deliverable, not a description of what you would do.",
  ].join(" "),
  review: [
    "Review the work above as a critical but constructive teammate.",
    "Point out concrete problems, gaps, or improvements, each with a short rationale.",
    "If the work is solid, say so briefly and approve it.",
  ].join(" "),
};

/**
 * Chat transcript for one pipeline step: the employee's persona, the task
 * brief, prior conversation (shared context/memory), and the step instruction.
 * Other speakers' messages are labeled so the model knows who said what.
 */
export function buildStepMessages(
  employee: Employee,
  step: RunStepKind,
  ctx: RunContext,
  history: Array<Pick<Message, "role" | "content" | "employeeId"> & { employeeName?: string | null }>,
): ChatMessage[] {
  const chat: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(employee, ctx) },
    {
      role: "user",
      content: `Task: ${ctx.task.title}${ctx.task.description ? `\n\n${ctx.task.description}` : ""}`,
    },
  ];

  for (const message of history) {
    if (message.role === "system") continue;
    if (message.role === "user") {
      chat.push({ role: "user", content: message.content });
    } else if (message.employeeId === employee.id) {
      chat.push({ role: "assistant", content: message.content });
    } else {
      chat.push({
        role: "user",
        content: `[${message.employeeName ?? "Teammate"}]: ${message.content}`,
      });
    }
  }

  chat.push({ role: "user", content: STEP_INSTRUCTIONS[step] });
  return chat;
}

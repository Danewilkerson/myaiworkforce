#!/usr/bin/env node
/**
 * Seeds the demo team from the Phase 5 walkthrough: a Project Manager,
 * a Frontend Developer, and a QA Engineer, plus a Landing Page project
 * with a copywriting task ready to run.
 *
 * The API server must be running (npm run dev). Usage:
 *
 *   npm run seed                 # uses qwen2.5:7b, or your first Ollama model
 *   npm run seed -- llama3:8b    # use a specific model
 */

const API = process.env.API_URL ?? "http://localhost:3001/api";
const PREFERRED_MODEL = process.argv[2] ?? "qwen2.5:7b";

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    console.error(`\nCould not reach the API at ${API}.`);
    console.error("Start the app first with: npm run dev\n");
    process.exit(1);
  }
  const json = await res.json();
  if (!json.ok) {
    throw new Error(`${method} ${path} failed: ${json.error.message}`);
  }
  return json.data;
}

async function pickModel() {
  try {
    const models = await call("GET", "/providers/ollama/models");
    if (models.some((m) => m.id === PREFERRED_MODEL)) return PREFERRED_MODEL;
    if (models.length > 0) {
      console.log(`Model ${PREFERRED_MODEL} not found; using ${models[0].id} instead.`);
      return models[0].id;
    }
  } catch {
    // Ollama unreachable — fall through and assign the name anyway.
  }
  console.log(`Warning: could not list Ollama models; assigning ${PREFERRED_MODEL} blindly.`);
  return PREFERRED_MODEL;
}

const TEAM_NAME = "Demo Team";

const existing = await call("GET", "/teams");
if (existing.some((t) => t.name === TEAM_NAME)) {
  console.log(`"${TEAM_NAME}" already exists — nothing to do.`);
  process.exit(0);
}

const model = await pickModel();

const team = await call("POST", "/teams", {
  name: TEAM_NAME,
  description: "Sample team showing AI orchestration — plan, work, review.",
});
console.log(`Created team: ${team.name}`);

const employees = [
  {
    name: "Alex",
    role: "Project Manager",
    responsibilities: "Plans work and coordinates the team",
    skills: ["planning", "coordination"],
  },
  {
    name: "Mike",
    role: "Frontend Developer",
    responsibilities: "Builds user interfaces",
    skills: ["react", "typescript", "css", "copywriting"],
  },
  {
    name: "Emily",
    role: "QA Engineer",
    responsibilities: "Reviews work for quality",
    skills: ["testing", "review"],
  },
];

for (const employee of employees) {
  await call("POST", "/employees", {
    ...employee,
    teamId: team.id,
    provider: "ollama",
    model,
  });
  console.log(`  Hired ${employee.name} (${employee.role}) on ${model}`);
}

const project = await call("POST", "/projects", {
  teamId: team.id,
  name: "Landing Page",
  description: "Marketing site for a note-taking app",
});
console.log(`Created project: ${project.name}`);

const task = await call("POST", "/tasks", {
  projectId: project.id,
  title: "Write hero section copywriting",
  description:
    "Write a headline and subheadline for the landing page hero. Keep it short and punchy.",
});
console.log(`Created task: ${task.title}`);

console.log(
  "\nDone! Open the Landing Page project, click the task, and hit Run to watch the team work.",
);

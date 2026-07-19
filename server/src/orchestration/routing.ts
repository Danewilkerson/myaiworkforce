import type { Employee } from "@workforce/shared";

const MANAGER_ROLE = /\b(manager|lead|pm|principal|director|coordinator)\b/i;
const REVIEWER_ROLE = /\b(qa|quality|review(er)?|test(er)?|security|audit(or)?)\b/i;

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "are", "was",
  "were", "will", "should", "would", "could", "have", "has", "had", "not",
  "you", "your", "our", "their", "them", "then", "than", "when", "what",
  "which", "who", "how", "all", "any", "can", "may", "must", "its", "also",
  "use", "using", "used", "make", "made", "need", "needs", "task", "please",
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !STOPWORDS.has(word)),
  );
}

function scoreEmployee(taskWords: Set<string>, employee: Employee): number {
  const skillWords = tokenize(employee.skills.join(" "));
  const roleWords = tokenize(employee.role);
  const responsibilityWords = tokenize(employee.responsibilities);

  let score = 0;
  for (const word of taskWords) {
    if (skillWords.has(word)) score += 3;
    if (roleWords.has(word)) score += 2;
    if (responsibilityWords.has(word)) score += 1;
  }
  return score;
}

/**
 * Pick the employee best suited for a task by matching the task text against
 * each employee's skills, role, and responsibilities. Deterministic and free —
 * no tokens spent on routing. Falls back to the first non-manager (managers
 * plan; they shouldn't also be the default doer).
 */
export function pickAssignee(taskText: string, candidates: Employee[]): Employee {
  const taskWords = tokenize(taskText);

  let best: Employee | undefined;
  let bestScore = 0;
  for (const employee of candidates) {
    const score = scoreEmployee(taskWords, employee);
    if (score > bestScore) {
      best = employee;
      bestScore = score;
    }
  }
  if (best) return best;

  return candidates.find((e) => !MANAGER_ROLE.test(e.role)) ?? candidates[0]!;
}

/** The team's manager, used for the planning step. */
export function findManager(candidates: Employee[]): Employee | undefined {
  return candidates.find((e) => MANAGER_ROLE.test(e.role));
}

/** A reviewer-type teammate, used for the review step. */
export function findReviewer(candidates: Employee[]): Employee | undefined {
  return candidates.find((e) => REVIEWER_ROLE.test(e.role));
}

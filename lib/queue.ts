export const skills = ["api", "ui", "data", "security"];
export type Agent = {
  id: string;
  name: string;
  skills: string[];
  capacityPoints: number;
};

export type RequestInput = {
  title: string;
  priority: number;
  skill: string;
  effortPoints: number;
};

export type QueueRequest = RequestInput & {
  id: string;
  createdAt: string;
  agentId: string | null;
  reason: "no_matching_skill" | "no_capacity" | null;
};

export type Queue = { agents: Agent[]; requests: QueueRequest[] };

export function validateRequest(input: unknown): RequestInput | string {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Send a JSON object.";
  }
  const { title, priority, skill, effortPoints } = input as Record<
    string,
    unknown
  >;
  if (
    typeof title !== "string" ||
    title.trim().length < 3 ||
    title.trim().length > 120
  ) {
    return "Title must contain 3 to 120 characters after trimming.";
  }
  if (typeof priority !== "number" || ![1, 2, 3].includes(priority)) {
    return "Priority must be 1, 2 or 3.";
  }
  if (typeof skill !== "string" || !skills.includes(skill)) {
    return "Choose API, UI, data or security.";
  }
  if (
    typeof effortPoints !== "number" ||
    !Number.isInteger(effortPoints) ||
    effortPoints < 1 ||
    effortPoints > 5
  ) {
    return "Effort must be a whole number from 1 to 5.";
  }
  return { title: title.trim(), priority, skill, effortPoints };
}

// Return only the requests considered in this run. Leave the input untouched.
export function assignRequests({ agents, requests }: Queue): QueueRequest[] {
  const team = agents.map((agent) => ({
    ...agent,
    remaining: agent.capacityPoints,
  }));
  for (const request of requests) {
    if (!request.agentId) continue;
    const owner = team.find((agent) => agent.id === request.agentId);
    if (!owner) throw new Error("Unknown agent for " + request.id);
    owner.remaining -= request.effortPoints;
  }

  const pending = requests.filter((request) => !request.agentId);
  pending.sort(
    (a, b) =>
      a.priority - b.priority ||
      Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
      a.id.localeCompare(b.id),
  );

  return pending.map((request) => {
    const matches = team.filter((agent) =>
      agent.skills.includes(request.skill),
    );
    const eligible = matches.filter(
      (agent) => agent.remaining >= request.effortPoints,
    );
    // Every candidate would spend the same effort, so the ranking stays the same.
    eligible.sort(
      (a, b) => b.remaining - a.remaining || a.id.localeCompare(b.id),
    );
    const best = eligible[0];
    if (!best) {
      return {
        ...request,
        agentId: null,
        reason: matches.length ? "no_capacity" : "no_matching_skill",
      };
    }
    best.remaining -= request.effortPoints;
    return { ...request, agentId: best.id, reason: null };
  });
}

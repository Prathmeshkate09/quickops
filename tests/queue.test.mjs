import test from "node:test";
import assert from "node:assert/strict";
import seed from "../seed.json" with { type: "json" };
import { assignRequests, validateRequest } from "../lib/queue.ts";

const agents = seed.agents;
const requests = seed.requests.map((r) => ({
  ...r,
  agentId: null,
  reason: null,
}));
const api = requests[0];

test("seed allocations use remaining capacity and distinguish both failure reasons", () => {
  const result = assignRequests({ agents, requests });
  assert.deepEqual(
    result.map((r) => [r.id, r.agentId ?? r.reason]),
    [
      ["R101", "A2"],
      ["R103", "A3"],
      ["R105", "no_matching_skill"],
      ["R102", "A1"],
      ["R106", "no_capacity"],
      ["R107", "A1"],
      ["R108", "no_capacity"],
      ["R104", "A2"],
      ["R109", "A2"],
    ],
  );
});

test("priority, creation time and ID decide who gets scarce capacity", () => {
  const pending = [
    { ...api, id: "R1", priority: 2 },
    { ...api, id: "R2", createdAt: "2026-11-10T10:00:00Z" },
    { ...api, id: "R4" },
    { ...api, id: "R3" },
  ];
  const result = assignRequests({ agents: [agents[0]], requests: pending });
  assert.deepEqual(
    result.map((r) => r.id),
    ["R3", "R4", "R2", "R1"],
  );
  assert.equal(result[0].agentId, "A1");
  assert.ok(result.slice(1).every((r) => r.reason === "no_capacity"));
});

test("equal capacity favors the lowest agent ID even when listed last", () => {
  const team = [{ ...agents[1], capacityPoints: 4 }, agents[0]];
  assert.equal(
    assignRequests({ agents: team, requests: [api] })[0].agentId,
    "A1",
  );
});

test("existing assignments consume capacity even for a new higher priority request", () => {
  const old = { ...api, priority: 3, agentId: "A2" };
  const result = assignRequests({
    agents,
    requests: [old, { ...api, id: "R110" }],
  });
  assert.deepEqual(result, [{ ...api, id: "R110", agentId: "A1" }]);
  assert.equal(old.agentId, "A2");
});

test("running twice leaves all rows unchanged", () => {
  const first = assignRequests({ agents, requests });
  const second = assignRequests({ agents, requests: first });
  assert.deepEqual(
    second,
    first.filter((r) => !r.agentId),
  );
  assert.equal(first.filter((r) => r.agentId).length, 6);
});

const input = { title: "Fix", priority: 1, skill: "security", effortPoints: 5 };
test("validation trims titles, strips server fields and accepts boundaries", () => {
  assert.deepEqual(
    validateRequest({ ...input, title: " Fix ", id: "custom", agentId: "A2" }),
    input,
  );
  const max = {
    ...input,
    title: "a".repeat(120),
    effortPoints: 1,
    priority: 3,
  };
  assert.deepEqual(validateRequest(max), max);
});
test("reject malformed input, unknown skills and invalid numeric fields", () => {
  for (const invalid of [
    null,
    [],
    {},
    true,
    ...[" a ", "a".repeat(121), 5].map((title) => ({ ...input, title })),
    ...["1", 4, 0, 1.5].map((priority) => ({ ...input, priority })),
    ...[0, 6, 2.5, "2"].map((effortPoints) => ({ ...input, effortPoints })),
    { ...input, skill: "cloud" },
  ]) {
    assert.equal(typeof validateRequest(invalid), "string");
  }
});

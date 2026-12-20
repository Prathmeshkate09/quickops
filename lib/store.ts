import { withHostedDatabase } from "./hosted-store";
import { DatabaseSync } from "node:sqlite";
import seed from "../seed.json";
import {
  assignRequests,
  type Queue,
  type QueueRequest,
  type RequestInput,
} from "./queue";

function initialize(db: DatabaseSync) {
  if (db.prepare("PRAGMA user_version").get()?.user_version === 1) return;
  db.exec(`
    CREATE TABLE agents (
      id TEXT PRIMARY KEY, name TEXT NOT NULL,
      skills TEXT NOT NULL, capacityPoints INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE requests (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, createdAt TEXT NOT NULL,
      priority INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 3),
      skill TEXT NOT NULL, effortPoints INTEGER NOT NULL CHECK(effortPoints BETWEEN 1 AND 5),
      agentId TEXT REFERENCES agents(id),
      reason TEXT CHECK(reason IN ('no_matching_skill','no_capacity')),
      CHECK(agentId IS NULL OR reason IS NULL)
    ) STRICT;
    PRAGMA user_version = 1;
  `);
  const addAgent = db.prepare("INSERT INTO agents VALUES (?, ?, ?, ?)");
  for (const agent of seed.agents) {
    addAgent.run(
      agent.id,
      agent.name,
      JSON.stringify(agent.skills),
      agent.capacityPoints,
    );
  }
  for (const request of seed.requests) insertRequest(db, request);
}

function insertRequest(
  db: DatabaseSync,
  request: RequestInput & { id: string; createdAt: string },
) {
  db.prepare(
    `INSERT INTO requests (id,title,createdAt,priority,skill,effortPoints)
    VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    request.id,
    request.title,
    request.createdAt,
    request.priority,
    request.skill,
    request.effortPoints,
  );
}

function readQueue(db: DatabaseSync): Queue {
  const rows = db.prepare("SELECT * FROM agents ORDER BY id").all();
  const agents = rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    skills: JSON.parse(String(row.skills)) as string[],
    capacityPoints: Number(row.capacityPoints),
  }));
  const requests = db
    .prepare(
      "SELECT * FROM requests ORDER BY priority, julianday(createdAt), id",
    )
    .all();
  return { agents, requests: requests as QueueRequest[] };
}

// Take the write lock before reading capacity or generating the next ID.
function transaction<T>(work: (db: DatabaseSync) => T, readOnly = false) {
  if (process.env.VERCEL) {
    return withHostedDatabase((path) => runTransaction(path, work), readOnly);
  }
  return runTransaction(process.env.QUEUE_DB || "queue.sqlite", work);
}

function runTransaction<T>(path: string, work: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(path);
  try {
    db.exec("PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE");
    initialize(db);
    const result = work(db);
    db.exec("COMMIT");
    return result;
  } finally {
    // Closing also rolls back any transaction that did not reach COMMIT.
    db.close();
  }
}

export function getQueue() {
  return transaction(readQueue, true);
}

export function createRequest(input: RequestInput) {
  return transaction((db) => {
    const row = db
      .prepare(
        "SELECT MAX(CAST(substr(id, 2) AS INTEGER)) AS lastId FROM requests",
      )
      .get();
    const id = "R" + (Number(row?.lastId) + 1);
    insertRequest(db, { ...input, id, createdAt: new Date().toISOString() });
    return { ...readQueue(db), createdId: id };
  });
}

export function runAssignment() {
  return transaction((db) => {
    const updates = assignRequests(readQueue(db));
    const save = db.prepare(`
      UPDATE requests SET agentId = ?, reason = ?
      WHERE id = ? AND agentId IS NULL
    `);
    const unassignedIds: string[] = [];
    for (const request of updates) {
      save.run(request.agentId, request.reason, request.id);
      if (!request.agentId) unassignedIds.push(request.id);
    }
    return {
      ...readQueue(db),
      assignedCount: updates.length - unassignedIds.length,
      unassignedIds,
    };
  });
}

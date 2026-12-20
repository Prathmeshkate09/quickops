"use client";

import { useEffect, useRef, useState } from "react";
import { type Queue, type RequestInput } from "@/lib/queue";
import RequestForm from "./request-form";
import QueueTable from "./queue-table";

async function fetchQueue(path: string, options?: RequestInit) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Queue operation failed.");
  return data;
}

export default function Home() {
  const [queue, setQueue] = useState<Queue>({ agents: [], requests: [] });
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("All");
  const [busy, setBusy] = useState("Loading");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    fetchQueue("/api/queue")
      .then((data) => {
        if (active) setQueue(data);
      })
      .catch(() => {
        if (active)
          setError("Could not load requests. Refresh the page to retry.");
      })
      .finally(() => {
        if (active) setBusy("");
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(input?: RequestInput) {
    setBusy(input ? "Saving" : "Assigning");
    setError("");
    setMessage("");
    try {
      const data = await fetchQueue(input ? "/api/queue" : "/api/assign", {
        method: "POST",
        headers: input ? { "Content-Type": "application/json" } : {},
        body: input ? JSON.stringify(input) : undefined,
      });
      setQueue(data);
      if (input) {
        dialog.current?.close();
        setPriority("all");
        setStatus("All");
        setMessage(
          data.createdId +
            " added to the queue. Run assignment to find an agent.",
        );
      } else {
        const blocked = data.requests.filter(
          (r: Queue["requests"][number]) => r.reason === "no_capacity",
        ).length;
        const count = data.unassignedIds.length;
        setMessage(
          `${data.assignedCount} newly assigned · ${count} unassigned (${blocked} without capacity, ${count - blocked} without a matching skill)`,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy("");
    }
  }

  const requests = queue.requests.filter(
    (r) => priority === "all" || r.priority === Number(priority),
  );
  const groups = {
    All: requests,
    Assigned: requests.filter((r) => r.agentId),
    Unassigned: requests.filter((r) => !r.agentId),
  };
  const disabled = Boolean(busy) || !queue.agents.length;

  return (
    <>
      <header>
        <div className="wrap">
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <path
              fill="#53dfc4"
              d="M8 3h21l-5 6H3zm-3 9h20l-5 6H0zm3 9h12l-5 6H3z"
            />
          </svg>
          QuickOps <span>Operations workspace</span>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <h1>Request queue</h1>
          <div className="actions">
            <button
              disabled={disabled}
              onClick={() => {
                setError("");
                dialog.current?.showModal();
              }}
            >
              <span aria-hidden="true">＋</span> New request
            </button>
            <button
              className="primary"
              disabled={disabled}
              onClick={() => submit()}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                aria-hidden="true"
              >
                <path fill="currentColor" d="M2 1v12l11-6z" />
              </svg>
              {busy === "Assigning" ? "Assigning…" : "Run assignment"}
            </button>
          </div>
        </div>
        {busy === "Loading" && <p role="status">Loading queue…</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {queue.agents.length > 0 && (
          <>
            <section className="team" aria-label="Team capacity">
              {queue.agents.map((agent) => {
                const used = queue.requests
                  .filter((r) => r.agentId === agent.id)
                  .reduce((sum, r) => sum + r.effortPoints, 0);
                return (
                  <div className="agent" key={agent.id}>
                    <div className="line">
                      <b>
                        <i className={agent.id}>{agent.name[0]}</i>
                        {agent.name}
                      </b>
                      <small>{agent.skills.join(" · ").toUpperCase()}</small>
                    </div>
                    <div className="line">
                      <progress
                        value={used}
                        max={agent.capacityPoints}
                        aria-label={agent.name + " capacity used"}
                      />
                      <small>
                        {used} / {agent.capacityPoints} pts used
                      </small>
                    </div>
                  </div>
                );
              })}
            </section>
            {message && (
              <p className="success" role="status">
                {message}
              </p>
            )}
            <section className="panel" aria-label="Requests">
              <div className="filters">
                <div className="tabs">
                  {Object.entries(groups).map(([name, items]) => (
                    <button
                      key={name}
                      aria-pressed={status === name}
                      onClick={() => setStatus(name)}
                    >
                      {name} <span>{items.length}</span>
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Filter priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="all">All priorities</option>
                  <option value="1">P1 · High</option>
                  <option value="2">P2 · Medium</option>
                  <option value="3">P3 · Low</option>
                </select>
              </div>
              <QueueTable
                agents={queue.agents}
                requests={groups[status as keyof typeof groups]}
              />
            </section>
          </>
        )}
        <RequestForm
          dialog={dialog}
          saving={busy === "Saving"}
          error={error}
          onSave={submit}
        />
      </main>
    </>
  );
}

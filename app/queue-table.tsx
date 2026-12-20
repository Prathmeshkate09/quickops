import type { Queue } from "@/lib/queue";

const reasons = {
  no_capacity: "No capacity",
  no_matching_skill: "No matching skill",
};

export default function QueueTable({ agents, requests }: Queue) {
  if (!requests.length)
    return <p className="empty">No requests match these filters.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Request</th>
          <th>Priority</th>
          <th>Skill</th>
          <th>Effort</th>
          <th>Assignment</th>
        </tr>
      </thead>
      <tbody>
        {requests.map((r) => {
          const agent = agents.find((a) => a.id === r.agentId);
          return (
            <tr key={r.id}>
              <td>
                <code>{r.id}</code>
                {r.title}
              </td>
              <td>
                <span className={"badge p" + r.priority}>
                  P{r.priority} · {["", "High", "Medium", "Low"][r.priority]}
                </span>
              </td>
              <td>
                {r.skill.length <= 3
                  ? r.skill.toUpperCase()
                  : r.skill[0].toUpperCase() + r.skill.slice(1)}
              </td>
              <td>
                {r.effortPoints} {r.effortPoints === 1 ? "pt" : "pts"}
              </td>
              <td>
                {agent ? (
                  <b>
                    <i className={agent.id}>{agent.name[0]}</i>
                    {agent.name}
                  </b>
                ) : (
                  <span className="reason">
                    {r.reason ? reasons[r.reason] : "Awaiting assignment"}
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

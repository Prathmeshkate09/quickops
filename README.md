# QuickOps

[Open the live demo on Vercel](https://quickops-three.vercel.app)

QuickOps helps a coordinator decide who can take the next request. Add a request, choose the skill it needs and estimate the effort in points. **Run assignment** distributes the work across the team and explains why anything left in the queue is still waiting.

The demo started with all nine sample requests unassigned. Click **Run assignment** to see who gets each request. Everyone shares the same queue, so you may see changes from earlier visitors. Please use sample data only.

If someone has already run assignment, you can [run the app locally](#run-it-locally) with a fresh database to try the first run yourself.

![The nine sample requests after the first assignment run](output/playwright/queue.png)

[See the queue on a phone](output/playwright/mobile.png)

## Run it locally

I tested the app with Node.js 22.19.0 and pnpm 12.30.1. It uses Node's built-in SQLite module, so there's no separate database to set up.

```sh
git clone https://github.com/Prathmeshkate09/quickops.git
cd quickops
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The first visit creates `queue.sqlite` from [seed.json](seed.json). Restarting the server keeps your changes. To try the sample data again without losing your work, set `QUEUE_DB` to a new file path before starting the server.

## Try it with the sample data

The first run assigns six of the nine requests. Three stay in the queue for two different reasons.

| Request | Why it's still waiting |
| --- | --- |
| R105 · Security review | Nobody on the team has the security skill. |
| R106 · API retry handling | Anika and Dev each have two points left when this comes up. It needs three points from one person. |
| R108 · Data cleanup | Dev has two points left and Mira has one. Neither can take all three points. |

Run assignment again and the count of new assignments drops to zero. Then add a one-point data request and run it once more. Mira has one point left, so she can take it. Refresh the page or restart the server to check that the assignment sticks.

## Design Notes

I kept the [assignment rules](lib/queue.ts) separate from the [SQLite code](lib/store.ts) so I could test the decisions without starting Next.js or setting up a database.

The database has two tables. Each agent has a list of skills and a fixed capacity. Each request stores its effort, priority, required skill and either an agent ID or a reason it's waiting. Both fields start out empty. The server generates the request ID and a UTC timestamp.

Each run starts by deducting the points already assigned to each agent. Pending requests go in priority order (P1 first), then oldest first, then by request ID in ascending text order. The agent who would have the most points left after taking the request gets it. If two agents tie, the lower agent ID wins. The whole run happens in one SQLite transaction.

I assumed filters only change what you see. Assignment always considers the full queue, including requests that couldn't be assigned last time. Existing assignments stay in place and keep using capacity because there's no completion step.

With more time, I'd add an integration test that starts two assignment runs at once and checks that they can't spend the same points twice.

## API

Each successful response includes the current `agents` and `requests` arrays.

| Endpoint | What it does |
| --- | --- |
| `GET /api/queue` | Lists the team and requests. An unassigned request can have a reason of `no_matching_skill` or `no_capacity`. |
| `POST /api/queue` | Creates a request and returns HTTP 201 with its `createdId`. |
| `POST /api/assign` | Runs assignment with no request body. Returns `assignedCount` for this run and `unassignedIds` for the whole queue. |

For example, send this JSON to `POST /api/queue` to try the one-point request above.

```json
{
  "title": "Check the export totals",
  "priority": 2,
  "skill": "data",
  "effortPoints": 1
}
```

The title must be 3 to 120 characters after trimming. Priority and effort take whole numbers from 1 to 3 and 1 to 5 respectively. The supported skills are `api`, `ui`, `data` and `security`. Invalid input returns HTTP 400 with an error message. Database errors are logged on the server and return HTTP 500.

## Tests and production build

```sh
pnpm test
pnpm lint
pnpm build
pnpm start
```

The [tests](tests/queue.test.mjs) cover the sample assignments, request ordering, ties, skill and capacity limits, validation and repeated runs. Stop the development server before using `pnpm start` on the same port.

## Assessment notes

The initial implementation and verification took about seven minutes with AI assistance, starting from an existing Next.js project. All required features are complete. The live demo uses a private Vercel Blob store to keep the SQLite file between requests. Each write checks the file version before saving and retries if another request changed it. Copying the whole database works for this small demo. For a larger queue I would use a hosted SQL database.

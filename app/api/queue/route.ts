import { connection } from "next/server";
import { validateRequest } from "@/lib/queue";
import { createRequest, getQueue } from "@/lib/store";
import { respond } from "../respond";

export async function GET() {
  await connection();
  return respond(getQueue);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = validateRequest(body);
  if (typeof input === "string")
    return Response.json({ error: input }, { status: 400 });
  return respond(() => createRequest(input), 201);
}

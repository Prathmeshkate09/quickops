export function respond(operation: () => unknown, status = 200) {
  try {
    return Response.json(operation(), {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Queue operation failed", error);
    return Response.json(
      { error: "Could not access the queue. Please try again." },
      { status: 500 },
    );
  }
}

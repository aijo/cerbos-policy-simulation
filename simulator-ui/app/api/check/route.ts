export const runtime = "nodejs";

const CERBOS_HTTP_URL =
  process.env.CERBOS_HTTP_URL ||
  (process.env.CERBOS_HTTP_PORT ? `http://localhost:${process.env.CERBOS_HTTP_PORT}` : "http://localhost:3592");

export async function POST(req: Request) {
  try {
    const input = await req.json();
    const { principal, resource, action, actions, requestId, includeMeta = true } = input;

    const actionsArr: string[] = Array.isArray(actions) && actions.length
      ? actions.map((a: any) => String(a))
      : (action ? [String(action)] : []);

    if (!principal?.id || !resource?.kind || actionsArr.length === 0) {
      return new Response(JSON.stringify({ error: "Missing required fields (principal.id, resource.kind, action/actions)" }), { status: 400 });
    }

    const payload = {
      requestId: requestId || `sim-${Date.now()}`,
      includeMeta,
      principal,
      resources: [
        {
          resource: { id: resource.id, kind: resource.kind, attr: resource.attr || {} },
          actions: actionsArr,
        },
      ],
    };

    const res = await fetch(`${CERBOS_HTTP_URL}/api/check/resources`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    return new Response(JSON.stringify(data), { status: res.status });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e?.message || "Unknown error" }), { status: 500 });
  }
}


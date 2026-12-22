import { getActor, getSessionTokenHash } from "@/modules/identity/session";
import { isSessionOpen, subscribe } from "@/modules/tracking/live-hub";

export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 25_000;

export async function GET(request: Request): Promise<Response> {
  const tokenHash = await getSessionTokenHash();
  if (!tokenHash || !(await getActor())) return new Response(null, { status: 401 });

  const encoder = new TextEncoder();
  let close = () => {};

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let unsubscribe = () => {};
      let heartbeat: ReturnType<typeof setInterval> | undefined;
      const write = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // The client already cancelled the stream.
        }
      };
      request.signal.addEventListener("abort", close);

      try {
        const stop = await subscribe((event) => write(`data: ${JSON.stringify(event)}\n\n`));
        if (closed) return stop();
        unsubscribe = stop;
        heartbeat = setInterval(() => {
          write(": ping\n\n");
          // Ending a session must also end the streams it opened.
          isSessionOpen(tokenHash).then((open) => open || close(), console.error);
        }, HEARTBEAT_MS);
      } catch (error) {
        console.error("live stream failed", error);
        close();
      }
    },
    cancel: () => close(),
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

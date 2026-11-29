// AI Creative Studio — GLOBAL RESULT STREAMING — Shared NDJSON Response Helper
// -----------------------------------------------------------------------------
// Wraps an async generator callback into a Cloudflare Worker Response whose body
// is a ReadableStream of newline-delimited JSON (NDJSON) events:
//
//   { "type": "chunk", "text": "..." }    one per AI text delta (real streaming)
//   { "type": "done",  "result": {...} }  final structured result (parsed)
//   { "type": "error", "code": "...", "message": "..." }
//
// The frontend reads the body with fetch() → ReadableStream → Stream Reader and
// appends each chunk to the Global Result Component. It NEVER waits for the full
// response before rendering.
//
// run(send): async callback that performs the AI call and calls send({...}) as
// events become available. Errors thrown inside run() are emitted as error
// events (streamed content already sent is preserved on the client).
export function ndjsonResponse(run, cors, options = {}) {
  const encoder = new TextEncoder();
  const heartbeatMs = Math.max(0, Number(options.heartbeatMs) || 0);
  const idleTimeoutMs = Math.max(0, Number(options.idleTimeoutMs) || 0);
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let lastWriteAt = Date.now();
      let ticker = null;
      const send = (obj) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));
          lastWriteAt = Date.now();
        } catch (e) { /* controller already closed */ }
      };
      const finish = (event) => {
        if (closed) return;
        if (event) send(event);
        closed = true;
        if (ticker) { clearInterval(ticker); ticker = null; }
        try { controller.close(); } catch (e) { /* ignore */ }
      };
      if (heartbeatMs || idleTimeoutMs) {
        const period = Math.max(1000, Math.min(heartbeatMs || idleTimeoutMs, 15000));
        ticker = setInterval(() => {
          if (closed) return;
          if (idleTimeoutMs && Date.now() - lastWriteAt >= idleTimeoutMs) {
            finish({ type: 'error', code: 'stream_incomplete', message: 'The AI response stopped before completion. Please try again.' });
            return;
          }
          if (heartbeatMs && Date.now() - lastWriteAt >= heartbeatMs) send({ type: 'heartbeat' });
        }, period);
      }
      try {
        await run(send);
      } catch (e) {
        try {
          send({
            type: 'error',
            code: (e && e.code) || 'error',
            message: (e && e.message) || 'Something went wrong. Please try again.',
          });
        } catch (_) { /* ignore */ }
      }
      finish(null);
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
      ...(cors || {}),
    },
  });
}

#!/usr/bin/env node
/**
 * Stipend MCP server, stdio transport.
 *
 * A bridge, not a second implementation. It forwards each JSON-RPC message to
 * the hosted endpoint at `${STIPEND_URL}/api/mcp` and writes the reply back on
 * stdout. The tool logic lives in one place (the app), so this file cannot drift
 * from the hosted server or disagree about a price, a tool name or an error.
 *
 * env:
 *   STIPEND_URL           default http://127.0.0.1:4310 (hosted: https://stipend-delta.vercel.app)
 *   STIPEND_AGENT_TOKEN   that agent's owner token, sent as a bearer token
 *   STIPEND_AGENT_ID      accepted for compatibility with older configs; the
 *                         token already identifies the agent, so it is not used
 *
 * transport: newline-delimited JSON-RPC (the MCP stdio framing). Content-Length
 * framing is also understood, because some wrappers reuse it, and the parser
 * tolerates extra headers instead of dying on them.
 */
const BASE = (process.env.STIPEND_URL ?? 'http://127.0.0.1:4310').replace(/\/+$/, '');
const ENDPOINT = `${BASE}/api/mcp`;
const TOKEN = (process.env.STIPEND_AGENT_TOKEN ?? '').trim();
const TIMEOUT_MS = 90_000;
const MAX_MESSAGE_BYTES = 8 * 1024 * 1024;

/* ------------------------------------------------------------------ transport */

let buffer = '';
let pending = 0;
let closing = false;
let stdoutBroken = false;
const inflight = new Set();

process.stdout.on('error', () => {
  // The client went away. There is nowhere left to write a reply. Drop in-flight
  // work and close stdin, then let Node drain and exit on its own: calling
  // process.exit() while libuv is closing these handles aborts on Windows.
  stdoutBroken = true;
  closing = true;
  for (const controller of inflight) {
    try {
      controller.abort();
    } catch {
      /* already settled */
    }
  }
  inflight.clear();
  try {
    stdin.pause();
    stdin.destroy();
  } catch {
    /* already closed */
  }
});

function writeLine(line) {
  if (stdoutBroken) return;
  try {
    process.stdout.write(`${line}\n`);
  } catch {
    stdoutBroken = true;
  }
}

function logStderr(message) {
  try {
    process.stderr.write(`[stipend-mcp] ${message}\n`);
  } catch {
    /* stderr is gone too; nothing useful left to do */
  }
}

function reply(id, result) {
  if (id === undefined || id === null) return;
  writeLine(JSON.stringify({ jsonrpc: '2.0', id, result }));
}

function fail(id, message, code = -32603) {
  if (id === undefined || id === null) return;
  writeLine(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }));
}

function friendlyTransportError(error) {
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
    return `Stipend did not answer within ${Math.round(TIMEOUT_MS / 1000)}s at ${ENDPOINT}. The purchase may still be settling; check the console before retrying.`;
  }
  const reason = error?.cause?.code || error?.message || String(error);
  return (
    `could not reach Stipend at ${ENDPOINT} (${reason}). ` +
    'Start the app with "pnpm start" and keep it running, or point STIPEND_URL at your deployment.'
  );
}

/** Forward one message. A request gets an answer; a notification does not. */
function forward(message) {
  const id = message && typeof message === 'object' ? message.id : undefined;
  const isRequest = id !== undefined && id !== null;
  pending += 1;

  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  if (TOKEN) headers.authorization = `Bearer ${TOKEN}`;

  const controller = new AbortController();
  inflight.add(controller);
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  fetch(ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify(message),
    signal: controller.signal,
  })
    .then(async (response) => {
      const body = await response.text();
      if (response.status === 202 || !body.trim()) {
        if (isRequest && response.status !== 202) {
          fail(id, `Stipend returned an empty response (HTTP ${response.status}).`);
        }
        return;
      }
      const trimmed = body.trim();
      if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
        // A proxy or an error page, not JSON-RPC. Say so in the protocol.
        if (isRequest) {
          fail(
            id,
            `Stipend returned a non-JSON response (HTTP ${response.status}): ${trimmed.slice(0, 200)}`,
          );
        } else {
          logStderr(`non-JSON response for notification (HTTP ${response.status})`);
        }
        return;
      }
      writeLine(trimmed);
    })
    .catch((error) => {
      if (isRequest) fail(id, friendlyTransportError(error));
      else logStderr(friendlyTransportError(error));
    })
    .finally(() => {
      clearTimeout(timer);
      inflight.delete(controller);
      pending -= 1;
      maybeExit();
    });
}

function handle(payload) {
  let message;
  try {
    message = JSON.parse(payload);
  } catch {
    logStderr('ignored a message that was not JSON');
    return;
  }
  if (message === null || typeof message !== 'object') {
    logStderr('ignored a message that was not a JSON object');
    return;
  }
  if (Array.isArray(message)) {
    // JSON-RPC batch (older protocol revisions allow it). Forward whole.
    forward(message);
    return;
  }
  forward(message);
}

/**
 * Non-recursive parser for both framings. Never throws and never loops on a
 * buffer it cannot advance, which is what the old recursive version did.
 */
function consume() {
  while (buffer.length > 0) {
    if (/^content-length:/i.test(buffer)) {
      const crlf = buffer.indexOf('\r\n\r\n');
      const lf = buffer.indexOf('\n\n');
      let headerEnd;
      let separator;
      if (crlf !== -1 && (lf === -1 || crlf < lf)) {
        headerEnd = crlf;
        separator = 4;
      } else if (lf !== -1) {
        headerEnd = lf;
        separator = 2;
      } else {
        if (buffer.length > 16_384) buffer = '';
        return;
      }
      const headers = buffer.slice(0, headerEnd);
      const match = /content-length:\s*(\d+)/i.exec(headers);
      buffer = buffer.slice(headerEnd + separator);
      if (!match) continue;
      const length = Number(match[1]);
      if (!Number.isSafeInteger(length) || length <= 0 || length > MAX_MESSAGE_BYTES) {
        logStderr(`ignored a frame with an unusable content-length`);
        continue;
      }
      if (buffer.length < length) return;
      const body = buffer.slice(0, length);
      buffer = buffer.slice(length);
      handle(body);
      continue;
    }

    const newline = buffer.indexOf('\n');
    if (newline === -1) {
      if (buffer.length > MAX_MESSAGE_BYTES) buffer = '';
      return;
    }
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (line) handle(line);
  }
}

function maybeExit() {
  if (!closing || pending > 0) return;
  // A broken stdout has already closed stdin; the loop drains to a clean zero.
  if (stdoutBroken) return;
  // Deferred so an exit requested from inside a stream callback runs after
  // libuv has finished closing that handle.
  setImmediate(() => process.exit(0));
}

/* -------------------------------------------------------------------- process */

const stdin = process.stdin;
stdin.setEncoding('utf8');
stdin.on('data', (chunk) => {
  buffer += chunk;
  consume();
});
stdin.on('end', () => {
  // The client is done sending. Let in-flight purchases finish so their replies
  // are not truncated, then exit.
  closing = true;
  maybeExit();
});
stdin.on('error', () => {
  closing = true;
  maybeExit();
});

process.on('unhandledRejection', (error) => {
  logStderr(`unhandled rejection: ${error instanceof Error ? error.message : String(error)}`);
});
process.on('uncaughtException', (error) => {
  // Stay alive: killing the server loses every later call. Log it so the bug is
  // still visible in the client's stderr capture.
  logStderr(`uncaught exception: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
});

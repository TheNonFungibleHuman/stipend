import { NextResponse } from 'next/server';
import { agentByToken } from '@/lib/agents';
import { dispatch, type ApiResult, type RpcMessage, type ToolContext } from '@/lib/mcp';
import { storeMemo } from '@/lib/purchase-memo';
import { storeSession } from '@/lib/mcp-session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * The hosted MCP server: JSON-RPC over POST.
 *
 * All tool behaviour lives in lib/mcp.ts so this file and the published stdio
 * bridge cannot drift. This file owns only the HTTP concerns: bearer auth, the
 * self-call to this app's own API, and making sure that a failure is always a
 * JSON-RPC error rather than an HTML error page a client cannot parse.
 *
 * Auth is the owner key the console uses. It arrives as a bearer token, a
 * ?token= parameter or an x-agent-token header, because MCP clients differ in
 * what they can send.
 */

function tokenFrom(request: Request): string | undefined {
  const header = request.headers.get('authorization');
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim() || undefined;
  return (
    new URL(request.url).searchParams.get('token') ??
    request.headers.get('x-agent-token') ??
    undefined
  );
}

/** One call to this app's own API, with a timeout so a hung vendor cannot hang the tool call. */
function apiFor(origin: string, token?: string) {
  return async (path: string, body?: unknown, extra: Record<string, string> = {}): Promise<ApiResult> => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token) headers['x-agent-token'] = token;
    Object.assign(headers, extra);
    try {
      const response = await fetch(`${origin}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(55_000),
        cache: 'no-store',
      });
      const raw = await response.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        data = { raw: raw.slice(0, 400) };
      }
      return { ok: response.ok, status: response.status, data };
    } catch (error) {
      return {
        ok: false,
        status: 0,
        data: { error: error instanceof Error ? error.message : String(error) },
      };
    }
  };
}

const errorResponse = (id: unknown, message: string) =>
  NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, error: { code: -32603, message } },
    { headers: { 'cache-control': 'no-store' } },
  );

export async function POST(request: Request) {
  let raw: unknown = null;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error: body is not JSON' } },
      { status: 400 },
    );
  }

  const messages: RpcMessage[] = (Array.isArray(raw) ? raw : [raw]).filter(
    (message): message is RpcMessage => typeof message === 'object' && message !== null,
  );
  if (messages.length === 0) {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } },
      { status: 400 },
    );
  }

  const idOf = (index: number) => messages[index]?.id ?? null;

  try {
    const token = tokenFrom(request);
    const agent = token ? await agentByToken(token) : undefined;
    const origin = new URL(request.url).origin;
    const context: ToolContext = {
      agentId: agent?.id,
      token,
      origin,
      api: apiFor(origin, token),
      memo: storeMemo,
      session: storeSession,
    };

    const replies: unknown[] = [];
    for (const message of messages) {
      const response = await dispatch(message, context);
      if (response) replies.push(response);
    }

    if (replies.length === 0) return new Response(null, { status: 202 });

    return NextResponse.json(Array.isArray(raw) ? replies : replies[0], {
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    // A throw here used to become an HTML 500, which breaks the client at the
    // transport layer. Answer in the protocol the client is speaking.
    return errorResponse(
      idOf(0),
      `Stipend hit an internal error handling this request: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Some clients probe with GET to open a server-sent-events channel. This server
 * answers every request on POST and has no server-initiated stream, so say so
 * with the status code the spec uses for exactly that case.
 */
export async function GET() {
  return NextResponse.json(
    {
      error: 'this MCP endpoint speaks JSON-RPC over POST',
      hint: 'POST {"jsonrpc":"2.0","id":1,"method":"initialize",...} to this URL',
    },
    { status: 405, headers: { allow: 'POST' } },
  );
}

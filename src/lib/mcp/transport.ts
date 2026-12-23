import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { createTwiggyMcpServer } from "./server";

export const MCP_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(MCP_CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Stateless Streamable HTTP MCP handler for Next.js App Router.
 * Authenticates each request via Bearer token (or web session cookie),
 * creates an isolated per-user McpServer, handles the JSON-RPC call, and closes cleanly.
 */
export async function handleMcpHttpRequest(
  request: Request
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
  }

  let user;
  try {
    user = await requireAuth(request);
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    const headers: Record<string, string> = {
      ...MCP_CORS_HEADERS,
      "Content-Type": "application/json",
    };
    if (status === 401) {
      headers["WWW-Authenticate"] = 'Bearer realm="twiggy-genie-mcp"';
    }
    return new Response(JSON.stringify(body), { status, headers });
  }

  const server = createTwiggyMcpServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    return withCors(response);
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return new Response(JSON.stringify(body), {
      status,
      headers: {
        ...MCP_CORS_HEADERS,
        "Content-Type": "application/json",
      },
    });
  } finally {
    await transport.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

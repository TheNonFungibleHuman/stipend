/**
 * Everything a person needs to hand to their own agent, in one place.
 *
 * Two forms of the same thing: a sentence they can paste into an agent that can
 * configure itself, and a config block for agents that cannot. The copy avoids
 * protocol names where a plain description will do.
 */

export function mcpUrl(origin: string): string {
  return `${origin}/api/mcp`;
}

export function agentPrompt(input: { origin: string; token: string }): string {
  const url = mcpUrl(input.origin);
  return `Connect to Stipend, my prepaid tool allowance on Solana, then use its paid tools within my budget.

1. Add this as a tool server in your MCP settings:
     URL:    ${url}
     Header: Authorization: Bearer ${input.token}

2. You will get four sandbox tools: agent_status, buy_signals, buy_notes, buy_brief.
3. Call agent_status first so you know my remaining budget.
4. Every purchase costs a few cents out of my prepaid Stipend allowance.
   If a purchase is refused, stop and tell me the reason. Do not retry it.
5. After buying, tell me what it cost and give me the receipt link.`;
}

export function agentConfig(input: { origin: string; token: string }): string {
  return `{
  "mcpServers": {
    "stipend": {
      "url": "${mcpUrl(input.origin)}",
      "headers": {
        "Authorization": "Bearer ${input.token}"
      }
    }
  }
}`;
}

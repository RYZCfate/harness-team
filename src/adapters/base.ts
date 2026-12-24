/** Abstract HarnessAdapter contract and MCP tool-caller port (domain-only imports). */

import type {
  AdapterCapabilities,
  McpToolResponse,
  NormalizedEvent,
  SecurityPolicy,
  WakeupContextPack,
} from "../domain/index.js";

export interface McpToolCaller {
  callTool(
    turnToken: string,
    toolName: string,
    argumentsObj: Readonly<Record<string, unknown>>,
  ): Promise<McpToolResponse>;
}

export interface HarnessAdapter {
  readonly capabilities: AdapterCapabilities;

  startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent>;

  cancel(runToken: string): Promise<void>;

  steerTurn?(runId: string, agentId: string, guidance: string): Promise<boolean>;

  dispose?(): Promise<void>;

  healthcheck(): Promise<boolean>;
}

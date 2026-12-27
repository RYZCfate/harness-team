/** Abstract HarnessAdapter contract and MCP tool-caller port (domain-only imports). */

import type {
  AdapterCapabilities,
  McpToolCaller,
  NormalizedEvent,
  SecurityPolicy,
  WakeupContextPack,
} from "../domain/index.js";

export type { McpToolCaller };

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

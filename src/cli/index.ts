/** Public CLI & universal stdio MCP barrel export. */

export { runCli } from "./ai-team.js";
export { discoverDshExecutable, runDoctor } from "./doctor.js";
export type { DoctorCheck, DoctorReport } from "./doctor.js";
export {
  CONTROL_MCP_TOOLS,
  StdioControlMcpDispatcher,
  runStdioMcpServer,
} from "./stdio-mcp.js";
export type { ControlToolDef } from "./stdio-mcp.js";

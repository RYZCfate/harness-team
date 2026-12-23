/** Authoritative pure-function state transition tables. */

import { InvalidTransitionError, type AgentState, type TicketState } from "../domain/index.js";

export const AGENT_TRANSITIONS: Readonly<Record<AgentState, ReadonlySet<AgentState>>> = {
  Idle: new Set<AgentState>(["Working", "Paused"]),
  Working: new Set<AgentState>(["Idle", "Waiting", "Blocked_Human", "Paused", "Error"]),
  Waiting: new Set<AgentState>(["Working", "Blocked_Human", "Idle", "Paused"]),
  Blocked_Human: new Set<AgentState>(["Idle", "Working", "Paused"]),
  Paused: new Set<AgentState>(["Idle", "Working"]),
  Error: new Set<AgentState>(["Idle", "Blocked_Human", "Paused"]),
};

export const TICKET_TRANSITIONS: Readonly<Record<TicketState, ReadonlySet<TicketState>>> = {
  Open: new Set<TicketState>(["In_Progress", "Auto_Closed_Stale", "Cancelled"]),
  In_Progress: new Set<TicketState>([
    "Waiting",
    "In_Review",
    "Queued_Merge",
    "Blocked_Human",
    "Cancelled",
  ]),
  Waiting: new Set<TicketState>(["In_Progress", "Blocked_Human", "Cancelled"]),
  In_Review: new Set<TicketState>(["Queued_Merge", "In_Progress", "Blocked_Human"]),
  Queued_Merge: new Set<TicketState>(["Merged", "In_Progress", "Blocked_Human"]),
  Blocked_Human: new Set<TicketState>(["In_Progress", "Queued_Merge", "Cancelled"]),
  Merged: new Set<TicketState>(),
  Auto_Closed_Stale: new Set<TicketState>(),
  Cancelled: new Set<TicketState>(),
};

export const TERMINAL_TICKET_STATES: ReadonlySet<TicketState> = new Set<TicketState>([
  "Merged",
  "Auto_Closed_Stale",
  "Cancelled",
]);

export function canTransitionAgent(current: AgentState, target: AgentState): boolean {
  return AGENT_TRANSITIONS[current].has(target);
}

export function validateAgentTransition(current: AgentState, target: AgentState): AgentState {
  if (!canTransitionAgent(current, target)) {
    throw new InvalidTransitionError(`Invalid agent transition: ${current} -> ${target}`);
  }
  return target;
}

export function canTransitionTicket(current: TicketState, target: TicketState): boolean {
  return TICKET_TRANSITIONS[current].has(target);
}

export function validateTicketTransition(current: TicketState, target: TicketState): TicketState {
  if (!canTransitionTicket(current, target)) {
    throw new InvalidTransitionError(`Invalid ticket transition: ${current} -> ${target}`);
  }
  return target;
}

/** Authoritative SQLite WAL schema DDL (bundled in TS for zero-asset builds). */

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS runs (
    run_id              TEXT PRIMARY KEY,
    goal                TEXT NOT NULL,
    repo_root           TEXT NOT NULL,
    source_branch       TEXT NOT NULL,
    source_head_sha     TEXT NOT NULL,
    integration_branch  TEXT NOT NULL DEFAULT 'team/integration',
    status              TEXT NOT NULL CHECK (status IN (
                            'bootstrapping','awaiting_plan','running','paused',
                            'awaiting_delivery','delivered','stopped','failed'
                        )),
    contract_epoch      INTEGER NOT NULL DEFAULT 1,
    profile_snapshot    TEXT NOT NULL,
    total_cost_usd      REAL NOT NULL DEFAULT 0.0,
    total_tokens        INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_run ON runs(repo_root)
    WHERE status IN ('bootstrapping','awaiting_plan','running','paused','awaiting_delivery');

CREATE TABLE IF NOT EXISTS revisions (
    rev_id              INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    git_sha             TEXT NOT NULL,
    parent_sha          TEXT,
    contract_epoch      INTEGER NOT NULL,
    source_ticket_id    TEXT,
    source_agent_id     TEXT,
    module_id           TEXT,
    summary             TEXT NOT NULL,
    rationale           TEXT NOT NULL DEFAULT '',
    fixed_bug_ids_json  TEXT NOT NULL DEFAULT '[]',
    files_changed_json  TEXT NOT NULL DEFAULT '[]',
    diff_stat           TEXT NOT NULL DEFAULT '',
    created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS modules (
    module_id           TEXT NOT NULL,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    name                TEXT NOT NULL,
    write_scope_json    TEXT NOT NULL,
    contract_paths_json TEXT NOT NULL,
    depends_on_json     TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (run_id, module_id)
);

CREATE TABLE IF NOT EXISTS agents (
    agent_id            TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    role                TEXT NOT NULL CHECK (role IN ('architect','developer','qa','reviewer','bugfix')),
    module_id           TEXT,
    slot_id             TEXT NOT NULL,
    state               TEXT NOT NULL CHECK (state IN ('Idle','Working','Waiting','Blocked_Human','Paused','Error')),
    worktree_path       TEXT,
    branch_name         TEXT,
    current_rev_id      INTEGER NOT NULL DEFAULT 0,
    last_green_sha      TEXT,
    native_session_id   TEXT,
    active_run_token    TEXT,
    write_scope_json    TEXT NOT NULL DEFAULT '[]',
    read_contracts_json TEXT NOT NULL DEFAULT '[]',
    version             INTEGER NOT NULL DEFAULT 0,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    ticket_id           TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    kind                TEXT NOT NULL CHECK (kind IN ('plan','feature','bug','contract_change','review','scope_grant')),
    title               TEXT NOT NULL,
    objective           TEXT NOT NULL,
    module_id           TEXT,
    creator_agent_id    TEXT NOT NULL,
    assignee_agent_id   TEXT NOT NULL,
    state               TEXT NOT NULL CHECK (state IN (
                            'Open','In_Progress','Waiting','In_Review','Queued_Merge',
                            'Merged','Auto_Closed_Stale','Blocked_Human','Cancelled'
                        )),
    based_on_rev_id     INTEGER NOT NULL,
    based_on_sha        TEXT NOT NULL,
    contract_epoch      INTEGER NOT NULL,
    repro_command       TEXT,
    consecutive_fails   INTEGER NOT NULL DEFAULT 0,
    last_failure_log    TEXT NOT NULL DEFAULT '',
    human_guidance      TEXT NOT NULL DEFAULT '',
    candidate_sha       TEXT,
    version             INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS threads (
    thread_id           TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    kind                TEXT NOT NULL CHECK (kind IN ('question','debate','contract_consensus','review')),
    topic               TEXT NOT NULL,
    related_ticket_id   TEXT,
    state               TEXT NOT NULL CHECK (state IN ('Open','Consensus','Escalated_Human','Resolved_Human','Closed')),
    debate_round        INTEGER NOT NULL DEFAULT 0,
    max_rounds          INTEGER NOT NULL,
    required_voters_json TEXT NOT NULL DEFAULT '[]',
    votes_json          TEXT NOT NULL DEFAULT '{}',
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    msg_id              INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id           TEXT NOT NULL REFERENCES threads(thread_id),
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    sender_id           TEXT NOT NULL,
    recipient_id        TEXT,
    kind                TEXT NOT NULL CHECK (kind IN ('delegate','ask','reply','review','bug','contract','human_interject','system')),
    stance              TEXT CHECK (stance IN ('neutral','proposal','agree','disagree')),
    content             TEXT NOT NULL,
    based_on_rev_id     INTEGER NOT NULL,
    commit_sha          TEXT,
    is_read             INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wait_edges (
    edge_id             INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    waiter_agent_id     TEXT NOT NULL REFERENCES agents(agent_id),
    target_agent_id     TEXT NOT NULL REFERENCES agents(agent_id),
    thread_id           TEXT NOT NULL REFERENCES threads(thread_id),
    state               TEXT NOT NULL CHECK (state IN ('active','resolved','deadlocked','cancelled')),
    created_at          TEXT NOT NULL,
    resolved_at         TEXT,
    CHECK (waiter_agent_id != target_agent_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_wait_edge ON wait_edges(run_id, waiter_agent_id, target_agent_id, thread_id)
    WHERE state = 'active';

CREATE TABLE IF NOT EXISTS merge_queue (
    queue_id            INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    ticket_id           TEXT NOT NULL REFERENCES tickets(ticket_id),
    agent_id            TEXT NOT NULL REFERENCES agents(agent_id),
    branch_name         TEXT NOT NULL,
    candidate_sha       TEXT NOT NULL,
    based_on_rev_id     INTEGER NOT NULL,
    contract_epoch      INTEGER NOT NULL,
    status              TEXT NOT NULL CHECK (status IN ('queued','verifying','merging','merged','rejected','stale','cancelled')),
    priority            INTEGER NOT NULL DEFAULT 0,
    attempt_count       INTEGER NOT NULL DEFAULT 0,
    merged_rev_id       INTEGER,
    last_error          TEXT,
    enqueued_at         TEXT NOT NULL,
    finished_at         TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_merge ON merge_queue(run_id)
    WHERE status IN ('verifying','merging');

CREATE TABLE IF NOT EXISTS human_decisions (
    decision_id         TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    trigger_reason      TEXT NOT NULL CHECK (trigger_reason IN (
                            'plan_approval','debate_exceeded','fix_retries_exceeded',
                            'deadlock_detected','scope_violation','budget_exceeded',
                            'agent_escalated','delivery_approval'
                        )),
    target_type         TEXT NOT NULL CHECK (target_type IN ('run','thread','ticket','agent')),
    target_id           TEXT NOT NULL,
    status              TEXT NOT NULL CHECK (status IN ('open','resolved','cancelled')),
    title               TEXT NOT NULL,
    summary             TEXT NOT NULL,
    evidence_json       TEXT NOT NULL DEFAULT '{}',
    options_json        TEXT NOT NULL,
    chosen_option       TEXT,
    human_guidance      TEXT,
    created_at          TEXT NOT NULL,
    resolved_at         TEXT
);

CREATE TABLE IF NOT EXISTS event_log (
    seq                 INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL,
    event_type          TEXT NOT NULL,
    actor               TEXT NOT NULL,
    agent_id            TEXT,
    rev_id              INTEGER,
    payload_json        TEXT NOT NULL DEFAULT '{}',
    created_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_log_run_seq ON event_log(run_id, seq);
`;

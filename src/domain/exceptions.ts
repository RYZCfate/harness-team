/** Typed domain exception hierarchy for AI Team Runtime. */

export class AiTeamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class StorageError extends AiTeamError {}
export class InstanceLockError extends StorageError {}
export class ActiveRunConflictError extends StorageError {}
export class OptimisticLockError extends StorageError {}
export class RecordNotFoundError extends StorageError {}

export class GitPlaneError extends AiTeamError {}

export class GitCommandError extends GitPlaneError {
  readonly exitCode: number;
  readonly stderr: string;

  constructor(message: string, exitCode = 1, stderr = "") {
    super(message);
    this.exitCode = exitCode;
    this.stderr = stderr;
  }
}

export class ScopeViolationError extends GitPlaneError {
  readonly violatingPaths: readonly string[];

  constructor(message: string, violatingPaths: readonly string[]) {
    super(message);
    this.violatingPaths = [...violatingPaths];
  }
}

export class MergeCasError extends GitPlaneError {}
export class MergeConflictError extends GitPlaneError {}

export class VerificationError extends AiTeamError {}
export class VerificationTimeoutError extends VerificationError {}

export class BusError extends AiTeamError {}
export class InvalidTransitionError extends BusError {}
export class UnauthorizedTokenError extends BusError {}
export class RateLimitError extends BusError {}
export class DeadlockDetectedError extends BusError {}
export class BudgetExceededError extends BusError {}

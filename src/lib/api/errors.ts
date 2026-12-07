/**
 * Typed domain error hierarchy for predictable HTTP status mapping and structured logging.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "INTERNAL_ERROR",
    details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedRoleError extends AppError {
  constructor(message: string) {
    super(message, 403, "FORBIDDEN_ROLE");
  }
}

export class ConsentRequiredError extends AppError {
  constructor(message: string, code: "CONSENT_REQUIRED" | "CONSENT_EXPIRED" | "DIGILOCKER_AUTH_DENIED" = "CONSENT_REQUIRED") {
    super(message, 403, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, "RESOURCE_NOT_FOUND");
  }
}

export class IllegalTransitionError extends AppError {
  constructor(message: string) {
    super(message, 409, "ILLEGAL_STATE_TRANSITION");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super(
      `Too many requests. Please retry after ${retryAfterSeconds}s.`,
      429,
      "RATE_LIMIT_EXCEEDED"
    );
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class UpstreamGatewayError extends AppError {
  constructor(message: string) {
    super(message, 503, "UPSTREAM_GATEWAY_UNAVAILABLE");
  }
}

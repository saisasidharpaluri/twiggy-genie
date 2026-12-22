export type AppErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "EMAIL_IN_USE"
  | "INVALID_CREDENTIALS"
  | "RESTAURANT_CLOSED"
  | "MIXED_RESTAURANT_CART"
  | "CART_EMPTY"
  | "DIET_VIOLATION"
  | "ALLERGEN_CONFLICT"
  | "HIGH_VALUE_RECONFIRM_REQUIRED"
  | "CONFIRMATION_INVALID"
  | "CONFIRMATION_EXPIRED"
  | "CONFIRMATION_ALREADY_USED"
  | "CART_CHANGED"
  | "ORDER_NOT_CANCELLABLE"
  | "INTERNAL_ERROR";

export interface ErrorResponseBody {
  error: {
    code: AppErrorCode;
    message: string;
    details?: Record<string, unknown>;
  };
}

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: AppErrorCode,
    message: string,
    status = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }

  toJSON(): ErrorResponseBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

export function toErrorResponseBody(err: unknown): {
  status: number;
  body: ErrorResponseBody;
} {
  if (isAppError(err)) {
    return { status: err.status, body: err.toJSON() };
  }
  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
  };
}

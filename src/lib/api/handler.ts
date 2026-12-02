import crypto from "crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  AppError,
  RateLimitError,
  ValidationError,
} from "./errors";
import { mutationRateLimiter, queryRateLimiter } from "./rate-limiter";
import { idempotencyStore } from "./idempotency";

export interface HandlerContext {
  requestId: string;
  idempotencyKey: string | null;
  clientIp: string;
}

interface HandlerOptions {
  routeName: string;
  isMutation?: boolean;
  supportIdempotency?: boolean;
}

/**
 * Standardized API handler wrapper providing:
 * - Request correlation ID (x-request-id)
 * - Sliding-window rate limiting with standard headers
 * - Idempotency replay for safe network retries
 * - Zod & domain error mapping with structured JSON telemetry
 */
export function withApiHandler<T = any>(
  options: HandlerOptions,
  fn: (request: Request, ctx: T, meta: HandlerContext) => Promise<NextResponse>
) {
  return async (request: Request, context: T): Promise<NextResponse> => {
    const startMs = Date.now();
    const requestId = request.headers.get("x-request-id") || `req_${crypto.randomUUID().slice(0, 12)}`;
    const idempotencyKey = request.headers.get("idempotency-key");
    const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "127.0.0.1";

    const limiter = options.isMutation ? mutationRateLimiter : queryRateLimiter;
    const rate = limiter.check(`${options.routeName}:${clientIp}`);

    const baseHeaders: Record<string, string> = {
      "x-request-id": requestId,
      "x-ratelimit-limit": String(rate.limit),
      "x-ratelimit-remaining": String(rate.remaining),
    };

    try {
      if (!rate.allowed) {
        throw new RateLimitError(rate.retryAfterSeconds);
      }

      if (options.supportIdempotency && idempotencyKey) {
        const cached = idempotencyStore.get(options.routeName, idempotencyKey);
        if (cached) {
          return NextResponse.json(cached.body, {
            status: cached.status,
            headers: {
              ...baseHeaders,
              "x-idempotent-replay": "true",
              "x-response-time-ms": String(Date.now() - startMs),
            },
          });
        }
      }

      const response = await fn(request, context, {
        requestId,
        idempotencyKey,
        clientIp,
      });

      const elapsed = Date.now() - startMs;
      response.headers.set("x-request-id", requestId);
      response.headers.set("x-response-time-ms", String(elapsed));
      response.headers.set("x-ratelimit-limit", String(rate.limit));
      response.headers.set("x-ratelimit-remaining", String(rate.remaining));

      if (options.supportIdempotency && idempotencyKey && response.status < 500) {
        try {
          const cloned = response.clone();
          const jsonBody = await cloned.json();
          idempotencyStore.set(options.routeName, idempotencyKey, response.status, jsonBody);
        } catch {
          // Non-JSON response ignored
        }
      }

      return response;
    } catch (err: unknown) {
      const elapsed = Date.now() - startMs;
      let appError: AppError;

      if (err instanceof AppError) {
        appError = err;
      } else if (err instanceof ZodError) {
        const formatted = err.errors
          .map((e) => `${e.path.join(".") || "field"}: ${e.message}`)
          .join("; ");
        appError = new ValidationError(formatted, err.errors);
      } else if (err instanceof Error) {
        appError = new AppError(err.message, 400, "BAD_REQUEST");
      } else {
        appError = new AppError("Unexpected internal server error", 500, "INTERNAL_ERROR");
      }

      if (appError.statusCode >= 500) {
        console.error(
          JSON.stringify({
            level: "error",
            requestId,
            route: options.routeName,
            code: appError.code,
            message: appError.message,
            durationMs: elapsed,
          })
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: appError.message,
          code: appError.code,
          requestId,
          ...(appError.details ? { details: appError.details } : {}),
        },
        {
          status: appError.statusCode,
          headers: {
            ...baseHeaders,
            "x-response-time-ms": String(elapsed),
            ...(appError instanceof RateLimitError
              ? { "retry-after": String(appError.retryAfterSeconds) }
              : {}),
          },
        }
      );
    }
  };
}

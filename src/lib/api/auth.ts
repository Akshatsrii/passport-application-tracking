import { ActorRole, PassportApplication } from "@/types";
import { UnauthorizedRoleError } from "./errors";
import { getSessionFromRequest } from "@/lib/auth/session";

export interface ActorContext {
  role: ActorRole;
  actorId: string;
  actorName: string;
  clientIp: string;
}

const VALID_ROLES: ActorRole[] = ["APPLICANT", "OPERATOR", "SYSTEM", "DIGILOCKER_MOCK"];

/**
 * Extracts actor session context from verified HTTP-only session cookie first,
 * falling back to explicit headers for programmatic tests / system calls.
 */
export function extractActorContext(
  request: Request,
  fallbackRole: ActorRole = "APPLICANT"
): ActorContext {
  const session = getSessionFromRequest(request);
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";

  if (session) {
    return {
      role: session.role,
      actorId: session.id,
      actorName: session.fullName,
      clientIp,
    };
  }

  const headerRole = request.headers.get("x-actor-role")?.toUpperCase() as ActorRole | undefined;
  const role = headerRole && VALID_ROLES.includes(headerRole) ? headerRole : fallbackRole;
  const actorId = request.headers.get("x-actor-id") || (role === "OPERATOR" ? "op_402" : "usr_session");
  const actorName = request.headers.get("x-actor-name") || (role === "OPERATOR" ? "Vikram Joshi" : "Citizen Session");

  return { role, actorId, actorName, clientIp };
}

/**
 * Enforces that the caller possesses one of the required roles.
 */
export function assertRole(ctx: ActorContext, allowedRoles: ActorRole[]): void {
  if (!allowedRoles.includes(ctx.role)) {
    throw new UnauthorizedRoleError(
      `Role '${ctx.role}' is not authorized to perform this operation. Required: ${allowedRoles.join(", ")}.`
    );
  }
}

/**
 * Enforces object-level authorization (BOLA / IDOR guard) whenever a browser session exists.
 * Citizens can access/modify only applications whose applicantId matches their session id.
 * Operators have cross-application queue access.
 */
export function assertApplicationAccess(
  request: Request,
  application: PassportApplication
): void {
  const session = getSessionFromRequest(request);
  if (!session) return;
  if (session.role === "OPERATOR") return;
  if (application.applicantId !== session.id) {
    throw new UnauthorizedRoleError(
      `You are not authorized to access or modify application ${application.id}.`
    );
  }
}

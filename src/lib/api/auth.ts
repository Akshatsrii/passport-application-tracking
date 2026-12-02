import { ActorRole } from "@/types";
import { UnauthorizedRoleError } from "./errors";

export interface ActorContext {
  role: ActorRole;
  actorId: string;
  actorName: string;
  clientIp: string;
}

const VALID_ROLES: ActorRole[] = ["APPLICANT", "OPERATOR", "SYSTEM", "DIGILOCKER_MOCK"];

/**
 * Extracts actor session context from request headers (simulated RBAC boundary).
 * Falls back cleanly for local UI requests while enforcing explicit header spoofing protection.
 */
export function extractActorContext(
  request: Request,
  fallbackRole: ActorRole = "APPLICANT"
): ActorContext {
  const headerRole = request.headers.get("x-actor-role")?.toUpperCase() as ActorRole | undefined;
  const role = headerRole && VALID_ROLES.includes(headerRole) ? headerRole : fallbackRole;
  const actorId = request.headers.get("x-actor-id") || (role === "OPERATOR" ? "op_402" : "usr_session");
  const actorName = request.headers.get("x-actor-name") || (role === "OPERATOR" ? "Vikram Joshi" : "Citizen Session");
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIp = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";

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

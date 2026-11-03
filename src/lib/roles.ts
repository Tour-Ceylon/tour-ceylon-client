/**
 * DATA-1: ONE role vocabulary.
 *
 * The server's `UserRole` enum (tour-ceylon-server/app/models/enum.py) is the source of truth:
 * ADMIN, VENDOR, DRIVER, TOURIST. The customer site used to type roles as
 * "admin" | "tourist" | "support", but the server has no "support" role and sends uppercase.
 * This file is the only place the two are mapped.
 */
export const SERVER_ROLES = ["ADMIN", "VENDOR", "DRIVER", "TOURIST"] as const;
export type ServerRole = (typeof SERVER_ROLES)[number];

export type ClientRole = "admin" | "vendor" | "driver" | "tourist";

export const SERVER_TO_CLIENT_ROLE: Record<ServerRole, ClientRole> = {
  ADMIN: "admin",
  VENDOR: "vendor",
  DRIVER: "driver",
  TOURIST: "tourist",
};

export function toClientRole(value: unknown): ClientRole {
  const upper = String(value ?? "").trim().toUpperCase();
  return (SERVER_ROLES as readonly string[]).includes(upper)
    ? SERVER_TO_CLIENT_ROLE[upper as ServerRole]
    : "tourist";
}

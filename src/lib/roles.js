// Role constants and access helpers for the BOT Sales Team Workspace.
//
// Sales Closers are staff, not business owners. They are confined to their
// own workspace (/sales) and can never reach admin surfaces. This module is
// the single source of truth for client-side role checks; backend functions
// enforce independently (defense in depth — never rely on the UI alone).

export const ROLES = Object.freeze({
  ADMIN: "admin",
  USER: "user",
  SALES_CLOSER: "sales_closer",
});

// The standalone Sales Closer landing route (outside the admin Layout).
export const SALES_WORKSPACE_ROUTE = "/sales";

// Admin-only routes a Sales Closer must NEVER reach. The Layout shell uses
// this to confine closers to /sales. If a new admin route is added, add it
// here too so closers stay locked out.
export const ADMIN_ONLY_ROUTES = new Set([
  "/",
  "/mission-control",
  "/dashboard",
  "/opportunities",
  "/missions",
  "/trust",
  "/proof",
  "/business-twin",
  "/approvals",
  "/tasks",
  "/report",
  "/money",
  "/safety",
  "/settings",
  "/connect",
  "/client-launch",
  "/employees",
]);

export function isAdmin(user) {
  return !!user && user.role === ROLES.ADMIN;
}

export function isSalesCloser(user) {
  return !!user && user.role === ROLES.SALES_CLOSER;
}

// True when the user may see admin surfaces. Admins and business owners
// (role "user") retain full access; only Sales Closers are confined.
export function canAccessAdmin(user) {
  if (!user) return false;
  return user.role === ROLES.ADMIN || user.role === ROLES.USER;
}
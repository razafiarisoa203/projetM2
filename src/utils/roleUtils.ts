export function getRoleNames(user: any): string[] {
  const roles = Array.isArray(user?.appUserRoles) ? user.appUserRoles : [];
  return roles
    .map((ur: any) => ur?.role?.role_slug || ur?.role?.role_name || ur?.role_slug || ur?.role_name || "")
    .filter(Boolean)
    .map((r: string) => String(r).toLowerCase());
}

export function hasRole(user: any, role: string): boolean {
  const needle = role.toLowerCase();
  return getRoleNames(user).some((r) => r === needle || r.includes(needle));
}

export function isSuperAdmin(user: any): boolean {
  const names = getRoleNames(user);
  return names.some((r) => r === "superadmin" || r === "super_admin" || r === "super-admin" || r.includes("superadmin"));
}

export function isAdmin(user: any): boolean {
  const names = getRoleNames(user);
  return names.some((r) => r === "admin" || r.includes("admin"));
}

export function getHomeRouteForUser(user: any): string {
  const names = getRoleNames(user);

  // Aucun r?le assign? -> acc?s bloqu? en attente d'assignation
  if (names.length === 0) return "/acces";

  if (names.some((r) => r === "superadmin" || r === "super_admin" || r === "super-admin" || r.includes("superadmin"))) {
    return "/superadmin/utilisateurs";
  }
  if (names.some((r) => r === "admin" || r.includes("admin"))) {
    return "/admin-dashboard";
  }
  // autres r?les (gestionnaire, slc, maire, citoyen, etc.) -> dashboard
  return "/dashboard";
}

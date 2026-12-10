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

export function isMaire(user: any): boolean {
  const names = getRoleNames(user);
  return names.some((r) => r === "maire" || r.includes("maire"));
}

export function isSlc(user: any): boolean {
  const names = getRoleNames(user);
  return names.some(
    (r) =>
      r === "slc" ||
      r.includes("slc") ||
      r === "service_local" ||
      r === "service-local" ||
      r === "service local" ||
      r.includes("service_local") ||
      r.includes("service-local") ||
      r.includes("service local"),
  );
}

export function isPartenaire(user: any): boolean {
  const names = getRoleNames(user);
  return names.some((r) => r === "partenaire" || r.includes("partenaire") || r === "partner" || r.includes("partner"));
}

export function isMontageProjet(user: any): boolean {
  const names = getRoleNames(user);
  return names.some(
    (r) =>
      r === "montage_projet" ||
      r === "montage-projet" ||
      r === "montage projet" ||
      r.includes("montage_projet") ||
      r.includes("montage-projet") ||
      r.includes("montage projet") ||
      (r.includes("montage") && r.includes("projet")),
  );
}

export function isCitoyen(user: any): boolean {
  const names = getRoleNames(user);
  return names.some((r) => r === "citoyen" || r.includes("citoyen") || r === "citizen" || r.includes("citizen"));
}

export function isGestionnaireProjet(user: any): boolean {
  const names = getRoleNames(user);
  return names.some(
    (r) =>
      r === "gestionnaire_projet" ||
      r === "gestionnaire-projet" ||
      r === "gestionnaire de projet" ||
      r === "project_manager" ||
      r === "project-manager" ||
      (r.includes("gestionnaire") && r.includes("projet")) ||
      r.includes("project_manager") ||
      r.includes("project-manager"),
  );
}

export function getHomeRouteForUser(user: any): string {
  const names = getRoleNames(user);

  // Aucun r?le assign? -> acc?s bloqu? en attente d'assignation
  if (names.length === 0) return "/acces";

  if (names.some((r) => r === "superadmin" || r === "super_admin" || r === "super-admin" || r.includes("superadmin"))) {
    return "/superadmin/utilisateurs";
  }
  if (names.some((r) => r === "admin" || r.includes("admin"))) {
    return "/admin/bdlu";
  }
  if (
    names.some(
      (r) =>
        r === "gestionnaire_projet" ||
        r === "gestionnaire-projet" ||
        r === "gestionnaire de projet" ||
        r === "project_manager" ||
        r === "project-manager" ||
        (r.includes("gestionnaire") && r.includes("projet")) ||
        r.includes("project_manager") ||
        r.includes("project-manager"),
    )
  ) {
    return "/gestionnaire-projet";
  }
  if (names.some((r) => r === "maire" || r.includes("maire"))) {
    return "/maire";
  }
  if (
    names.some(
      (r) =>
        r === "slc" ||
        r.includes("slc") ||
        r === "service_local" ||
        r === "service-local" ||
        r === "service local" ||
        r.includes("service_local") ||
        r.includes("service-local") ||
        r.includes("service local"),
    )
  ) {
    return "/slc";
  }
  if (
    names.some(
      (r) => r === "partenaire" || r.includes("partenaire") || r === "partner" || r.includes("partner"),
    )
  ) {
    return "/partenaire";
  }
  if (
    names.some(
      (r) =>
        r === "montage_projet" ||
        r === "montage-projet" ||
        r === "montage projet" ||
        r.includes("montage_projet") ||
        r.includes("montage-projet") ||
        r.includes("montage projet") ||
        (r.includes("montage") && r.includes("projet")),
    )
  ) {
    return "/montage-projet";
  }
  if (
    names.some(
      (r) => r === "citoyen" || r.includes("citoyen") || r === "citizen" || r.includes("citizen"),
    )
  ) {
    return "/citoyen";
  }
  // autres r?les -> dashboard
  return "/dashboard-client";
}

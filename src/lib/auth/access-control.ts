import type { AuthUser } from "@/lib/api/session";

type AccessRule = {
  roles?: string[];
  permissions?: string[];
  anyPermissions?: string[];
  denyRoles?: string[];
};

const ADMIN_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN"];
const STAFF_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER", "COUNSELOR"];
const ACADEMIC_STAFF_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER"];
const STUDENT_DATA_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER", "COUNSELOR"];
const STUDENT_AUDIT_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "COUNSELOR"];
const GRADE_AUDIT_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER"];

const ROUTE_RULES: Record<string, AccessRule> = {
  "/dashboard": {
    roles: ADMIN_ROLES,
    permissions: ["analytics.read", "students.read", "grades.audit"]
  },
  "/student-portal": { roles: ["STUDENT", "SUPER_ADMIN"] },
  "/parent-portal": { roles: ["PARENT", "SUPER_ADMIN"] },
  "/students": { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  "/students/:id": { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  "/student-changes": { roles: STUDENT_AUDIT_ROLES, permissions: ["academic_changes.audit"] },
  "/teachers": { roles: ACADEMIC_STAFF_ROLES, permissions: ["courses.read"] },
  "/courses": { roles: ACADEMIC_STAFF_ROLES, permissions: ["courses.read"] },
  "/course-selection": { roles: ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER", "COUNSELOR", "STUDENT", "PARENT"] },
  "/grades/input": { roles: ["SUPER_ADMIN", "ACADEMIC_ADMIN", "TEACHER"], permissions: ["grades.input"] },
  "/grades/audit": { roles: GRADE_AUDIT_ROLES, permissions: ["grades.audit"] },
  "/attendance": { roles: STAFF_ROLES, permissions: ["attendance.manage"] },
  "/analytics": { roles: ADMIN_ROLES, permissions: ["analytics.read"] },
  "/graduation": { roles: ADMIN_ROLES, permissions: ["graduation.review"] },
  "/users": { roles: ["SUPER_ADMIN"], permissions: ["users.read"] },
  "/permissions": {
    roles: ["SUPER_ADMIN", "ACADEMIC_ADMIN"],
    permissions: ["roles.read", "permissions.read"]
  }
};

const PREVIEW_RULES: Record<string, AccessRule> = {
  classes: { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  departments: { roles: ADMIN_ROLES, permissions: ["students.read"] },
  schedules: { roles: ACADEMIC_STAFF_ROLES, permissions: ["courses.read"] },
  "grade-query": { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  rewards: { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  dorms: { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  fees: { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  internships: { roles: STUDENT_DATA_ROLES, permissions: ["students.read"] },
  notices: { permissions: ["notifications.read"] },
  maintenance: { roles: ["SUPER_ADMIN", "ACADEMIC_ADMIN"] },
  logs: { roles: ["SUPER_ADMIN", "ACADEMIC_ADMIN"], permissions: ["audit_logs.read"] }
};

const HOME_CANDIDATES = [
  "/dashboard",
  "/grades/input",
  "/students",
  "/attendance",
  "/analytics",
  "/courses",
  "/student-portal",
  "/parent-portal"
];

function hasAny(values: string[], expected: string[]) {
  return values.some((value) => expected.includes(value));
}

function hasEvery(values: string[], expected: string[]) {
  return expected.every((value) => values.includes(value));
}

function normalizePath(pathname: string) {
  const path = pathname.split("?")[0].replace(/\/+$/, "");
  return path || "/";
}

export function getAccessRule(pathname: string): AccessRule | null {
  const path = normalizePath(pathname);
  if (ROUTE_RULES[path]) return ROUTE_RULES[path];
  if (/^\/student-portal\/[^/]+$/.test(path)) return ROUTE_RULES["/student-portal"];
  if (/^\/parent-portal\/[^/]+$/.test(path)) return ROUTE_RULES["/parent-portal"];
  if (/^\/students\/[^/]+$/.test(path)) return ROUTE_RULES["/students/:id"];

  const previewMatch = path.match(/^\/preview\/([^/]+)$/);
  if (previewMatch) return PREVIEW_RULES[previewMatch[1]] ?? null;

  return null;
}

export function canAccessRule(user: AuthUser | null | undefined, rule: AccessRule | null) {
  if (!user || !rule) return false;
  if (rule.denyRoles && hasAny(user.roles, rule.denyRoles)) return false;
  if (rule.roles && !hasAny(user.roles, rule.roles)) return false;
  if (rule.permissions && !hasEvery(user.permissions, rule.permissions)) return false;
  if (rule.anyPermissions && !hasAny(user.permissions, rule.anyPermissions)) return false;
  return true;
}

export function canAccessPath(user: AuthUser | null | undefined, pathname: string) {
  return canAccessRule(user, getAccessRule(pathname));
}

export function getHomePathForUser(user: AuthUser | null | undefined) {
  if (!user) return "/login";

  if (user.roles.includes("SUPER_ADMIN") || user.roles.includes("ACADEMIC_ADMIN") || user.roles.includes("COLLEGE_ADMIN")) {
    return canAccessPath(user, "/dashboard") ? "/dashboard" : firstAccessiblePath(user);
  }
  if (user.roles.includes("TEACHER")) {
    return canAccessPath(user, "/grades/input") ? "/grades/input" : firstAccessiblePath(user);
  }
  if (user.roles.includes("COUNSELOR")) {
    return canAccessPath(user, "/students") ? "/students" : firstAccessiblePath(user);
  }
  if (user.roles.includes("STUDENT")) {
    return canAccessPath(user, "/student-portal") ? "/student-portal" : firstAccessiblePath(user);
  }
  if (user.roles.includes("PARENT")) {
    return canAccessPath(user, "/parent-portal") ? "/parent-portal" : firstAccessiblePath(user);
  }

  return firstAccessiblePath(user);
}

function firstAccessiblePath(user: AuthUser) {
  return HOME_CANDIDATES.find((path) => canAccessPath(user, path)) ?? "/login";
}

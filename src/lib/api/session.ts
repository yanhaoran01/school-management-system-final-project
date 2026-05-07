export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  dataScopes?: Array<{
    roleCode: string;
    scopeType: string;
    scopeValue?: string | null;
    departmentId?: string | null;
    majorId?: string | null;
    classId?: string | null;
  }>;
  departmentId?: string | null;
  classId?: string | null;
  teacherId?: string | null;
  studentId?: string | null;
  parentStudentId?: string | null;
  avatarUrl?: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const STORAGE_KEY = "edu_admin_session_v1";

let inMemorySession: AuthSession | null = null;

function isBrowser() {
  return typeof window !== "undefined";
}

export function getSession() {
  if (inMemorySession) return inMemorySession;
  if (!isBrowser()) return null;

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthSession;
    inMemorySession = parsed;
    return parsed;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function setSession(session: AuthSession | null) {
  inMemorySession = session;
  if (!isBrowser()) return;
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  setSession(null);
}

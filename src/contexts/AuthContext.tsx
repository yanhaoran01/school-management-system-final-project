import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import { clearSession, getSession, setSession, type AuthSession, type AuthUser } from "@/lib/api/session";
import { getMe, login, logout, toSession, updateMyAvatar, type LoginPayload } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/types";

interface AuthContextValue {
  ready: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  session: AuthSession | null;
  signIn: (email: string, password: string, verification: Pick<LoginPayload, "challengeId" | "captchaAnswer">) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateAvatar: (avatarUrl: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() => getSession());
  const [ready, setReady] = useState(false);

  const signIn = useCallback(async (email: string, password: string, verification: Pick<LoginPayload, "challengeId" | "captchaAnswer">) => {
    const result = await login({ email, password, ...verification });
    const next = toSession(result);
    setSession(next);
    setSessionState(next);
    return next.user;
  }, []);

  const signOut = useCallback(async () => {
    const current = getSession();
    try {
      if (current?.refreshToken) {
        await logout({ refreshToken: current.refreshToken });
      }
    } finally {
      clearSession();
      setSessionState(null);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const current = getSession();
    if (!current) return;
    const me = await getMe();
    const next: AuthSession = { ...current, user: me };
    setSession(next);
    setSessionState(next);
  }, []);

  const updateAvatar = useCallback(async (avatarUrl: string | null) => {
    const current = getSession();
    if (!current) return;
    const user = await updateMyAvatar({ avatarUrl });
    const next: AuthSession = { ...current, user };
    setSession(next);
    setSessionState(next);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const existing = getSession();
      if (existing) {
        try {
          const me = await getMe();
          if (!active) return;
          const next: AuthSession = { ...existing, user: me };
          setSession(next);
          setSessionState(next);
          setReady(true);
          return;
        } catch (error) {
          if (!active) return;
          if (error instanceof ApiError && error.status === 401) {
            clearSession();
            setSessionState(null);
          } else {
            setSession(existing);
            setSessionState(existing);
          }
        }
      }

      if (active) setReady(true);
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      authenticated: !!session,
      user: session?.user ?? null,
      session,
      signIn,
      signOut,
      refreshMe,
      updateAvatar
    }),
    [ready, session, signIn, signOut, refreshMe, updateAvatar]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

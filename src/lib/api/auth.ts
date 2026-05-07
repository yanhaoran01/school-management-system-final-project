import { apiRequest } from "@/lib/api/client";
import type { AuthSession, AuthUser } from "@/lib/api/session";

export interface LoginPayload {
  email: string;
  password: string;
  challengeId: string;
  captchaAnswer: string;
}

export interface LoginChallenge {
  challengeId: string;
  captchaImage: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export function login(payload: LoginPayload) {
  return apiRequest<LoginResponse, LoginPayload>("/auth/login", {
    method: "POST",
    body: payload,
    auth: false
  });
}

export function getLoginChallenge() {
  return apiRequest<LoginChallenge>("/auth/login-challenge", { auth: false });
}

export function logout(payload: { refreshToken: string }) {
  return apiRequest<{ loggedOut: boolean }, { refreshToken: string }>("/auth/logout", {
    method: "POST",
    body: payload
  });
}

export function getMe() {
  return apiRequest<AuthUser>("/auth/me");
}

export function updateMyAvatar(payload: { avatarUrl?: string | null }) {
  return apiRequest<AuthUser, { avatarUrl?: string | null }>("/auth/me/avatar", {
    method: "PATCH",
    body: payload
  });
}

export function toSession(input: LoginResponse): AuthSession {
  return {
    accessToken: input.accessToken,
    refreshToken: input.refreshToken,
    user: input.user
  };
}

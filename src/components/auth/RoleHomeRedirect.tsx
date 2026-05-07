import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getHomePathForUser } from "@/lib/auth/access-control";

export function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={getHomePathForUser(user)} replace />;
}

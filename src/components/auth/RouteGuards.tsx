import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessPath, getHomePathForUser } from "@/lib/auth/access-control";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

function FullPageLoading() {
  return (
    <div className="min-h-screen bg-[#F7F7F5] px-6 py-6">
      <div className="mx-auto grid max-w-7xl gap-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const auth = useAuth();
  const location = useLocation();

  if (!auth.ready) return <FullPageLoading />;
  if (!auth.authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function RedirectIfAuthed() {
  const auth = useAuth();
  if (!auth.ready) return <FullPageLoading />;
  if (auth.authenticated) return <Navigate to="/" replace />;
  return <Outlet />;
}

export function RequireAccess({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();

  if (!auth.user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (canAccessPath(auth.user, location.pathname)) return <>{children}</>;

  const home = getHomePathForUser(auth.user);
  if (home !== "/login" && home !== location.pathname) {
    return <Navigate to={home} replace />;
  }

  return (
    <div className="grid min-h-[calc(100vh-112px)] place-items-center px-4">
      <div className="nothing-card max-w-md p-6 text-center">
        <div className="text-[11px] font-bold uppercase text-[#D71920]">Access Control</div>
        <h1 className="mt-2 text-xl font-bold text-[#111111]">当前账号无权访问此页面</h1>
        <p className="mt-2 text-[13px] leading-6 text-[#6F6F68]">
          请切换到具备相应角色或权限的账号，或联系管理员调整角色授权。
        </p>
        <Button className="mt-4" onClick={() => window.history.back()}>
          返回上一页
        </Button>
      </div>
    </div>
  );
}

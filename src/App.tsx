import { Suspense, useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AppLayout } from "@/layouts/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { RedirectIfAuthed, RequireAccess, RequireAuth } from "@/components/auth/RouteGuards";
import { RoleHomeRedirect } from "@/components/auth/RoleHomeRedirect";
import { AppErrorBoundary } from "@/components/domain/AppErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import { reportRuntimeError } from "@/lib/runtime-guard";
import { DashboardPage } from "@/pages/DashboardPage";
import { StudentDetailPage, StudentListPage } from "@/pages/StudentPages";
import {
  AttendancePage,
  CourseManagementPage,
  CourseSelectionPage,
  GradeAuditPage,
  GradeInputPage,
  StudentChangePage
} from "@/pages/AcademicPages";
import { TeacherManagementPage } from "@/pages/TeacherPages";
import {
  AnalyticsPage,
  GraduationPage,
  PermissionPage,
  PreviewPage,
  UserManagementPage
} from "@/pages/AdminPages";
import { ParentPortalPage, StudentPortalPage } from "@/pages/PortalPages";
import { PresentationPage } from "@/pages/PresentationPage";

function RouteFallback() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-24" />
      <div className="grid gap-3 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}

function RouteBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return <AppErrorBoundary resetKey={`${location.pathname}${location.search}${location.hash}`}>{children}</AppErrorBoundary>;
}

function guarded(element: ReactNode) {
  return (
    <RequireAccess>
      <Suspense fallback={<RouteFallback />}>{element}</Suspense>
    </RequireAccess>
  );
}

export default function App() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (event.error) {
        reportRuntimeError(event.error, "页面操作异常，已拦截白屏");
        event.preventDefault();
      }
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      reportRuntimeError(event.reason, "异步操作异常，已拦截白屏");
      event.preventDefault();
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return (
    <>
      <Routes>
        <Route path="/presentation" element={<PresentationPage />} />
        <Route element={<RedirectIfAuthed />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route index element={<RoleHomeRedirect />} />
              <Route
                path="/dashboard"
                element={<RouteBoundary>{guarded(<DashboardPage />)}</RouteBoundary>}
              />
              <Route
                path="/student-portal"
                element={<RouteBoundary>{guarded(<StudentPortalPage />)}</RouteBoundary>}
              />
              <Route
                path="/student-portal/:section"
                element={<RouteBoundary>{guarded(<StudentPortalPage />)}</RouteBoundary>}
              />
              <Route
                path="/parent-portal"
                element={<RouteBoundary>{guarded(<ParentPortalPage />)}</RouteBoundary>}
              />
              <Route
                path="/parent-portal/:section"
                element={<RouteBoundary>{guarded(<ParentPortalPage />)}</RouteBoundary>}
              />
              <Route path="/students" element={<RouteBoundary>{guarded(<StudentListPage />)}</RouteBoundary>} />
              <Route path="/students/:id" element={<RouteBoundary>{guarded(<StudentDetailPage />)}</RouteBoundary>} />
              <Route path="/student-changes" element={<RouteBoundary>{guarded(<StudentChangePage />)}</RouteBoundary>} />
              <Route path="/teachers" element={<RouteBoundary>{guarded(<TeacherManagementPage />)}</RouteBoundary>} />
              <Route path="/courses" element={<RouteBoundary>{guarded(<CourseManagementPage />)}</RouteBoundary>} />
              <Route path="/course-selection" element={<RouteBoundary>{guarded(<CourseSelectionPage />)}</RouteBoundary>} />
              <Route path="/grades/input" element={<RouteBoundary>{guarded(<GradeInputPage />)}</RouteBoundary>} />
              <Route path="/grades/audit" element={<RouteBoundary>{guarded(<GradeAuditPage />)}</RouteBoundary>} />
              <Route path="/attendance" element={<RouteBoundary>{guarded(<AttendancePage />)}</RouteBoundary>} />
              <Route path="/analytics" element={<RouteBoundary>{guarded(<AnalyticsPage />)}</RouteBoundary>} />
              <Route path="/graduation" element={<RouteBoundary>{guarded(<GraduationPage />)}</RouteBoundary>} />
              <Route path="/users" element={<RouteBoundary>{guarded(<UserManagementPage />)}</RouteBoundary>} />
              <Route path="/permissions" element={<RouteBoundary>{guarded(<PermissionPage />)}</RouteBoundary>} />
              <Route path="/preview/:module" element={<RouteBoundary>{guarded(<PreviewPage />)}</RouteBoundary>} />
            </Route>
          </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-right" toastOptions={{ style: { border: "1px solid #E5E5E0", borderRadius: 8 } }} />
    </>
  );
}

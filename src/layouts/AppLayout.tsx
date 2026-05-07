import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  Bell,
  BookUser,
  ArrowRight,
  Camera,
  ChevronsLeft,
  ChevronsRight,
  Command,
  Expand,
  HeartHandshake,
  ImagePlus,
  ListChecks,
  LogOut,
  Minimize,
  Menu,
  Palette,
  Search,
  Settings2,
  UserRound
} from "lucide-react";
import { navItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { AppErrorBoundary } from "@/components/domain/AppErrorBoundary";
import { DetailDrawer, KeyValueGrid } from "@/components/domain/CoreComponents";
import { NothingDivider, NothingStatusRail, ThemeToggle } from "@/components/domain/NothingPrimitives";
import { canAccessPath, getHomePathForUser } from "@/lib/auth/access-control";
import { COPYRIGHT_NOTICE } from "@/lib/copyright";
import { listNotifications, markNotificationRead, type NotificationItem } from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import { formatDateTime, localizeRole, localizeStatus } from "@/lib/display";
import { useTheme } from "@/contexts/ThemeContext";
import { isPlainNavigationClick, runRouteTransition, runViewTransition } from "@/lib/view-transition";
import { preloadAllRoutes, preloadRoute } from "@/lib/route-preload";
import type { AuthUser } from "@/lib/api/session";
import type { NavItem } from "@/types";

const PORTAL_ONLY_ROLES = ["STUDENT", "PARENT"];
const STAFF_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER", "COUNSELOR"];
const AVATAR_PRESETS = ["#111111", "#D71920", "#2563EB", "#0F766E", "#7C2D12", "#6D28D9", "#B45309", "#475569"];
type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};
const THEME_OPTIONS = [
  { value: "light" as const, title: "日间模式", meta: "高对比白底，适合办公录入" },
  { value: "dark" as const, title: "夜间模式", meta: "暗色底面，适合低光环境" }
];
const APPEARANCE_OPTIONS = [
  {
    value: "classic" as const,
    title: "经典业务",
    meta: "清爽边框、稳定留白，适合长时间管理操作。",
    sample: "bg-[var(--card)]"
  },
  {
    value: "glass" as const,
    title: "清瓷墨白",
    meta: "低饱和清瓷底色、墨绿色点睛、柔和圆角与克制层次。",
    sample: "bg-[linear-gradient(135deg,rgba(39,88,79,.18),rgba(255,254,250,.92),rgba(152,132,91,.16))]"
  }
];

type GlobalSearchItem = {
  id: string;
  title: string;
  meta: string;
  path?: string;
  notice?: NotificationItem;
};

function hasRole(user: AuthUser | null | undefined, roles: string[]) {
  return !!user?.roles.some((role) => roles.includes(role));
}

function isPortalOnlyUser(user: AuthUser | null | undefined) {
  return hasRole(user, PORTAL_ONLY_ROLES) && !hasRole(user, STAFF_ROLES);
}

function shouldMatchNavExactly(path: string) {
  return path === "/student-portal" || path === "/parent-portal";
}

function getVisibleNavItems(user: AuthUser | null | undefined) {
  const sourceItems = isPortalOnlyUser(user) ? navItems.filter((item) => item.path === "/preview/notices") : navItems;

  return sourceItems.reduce<NavItem[]>((result, item) => {
    if (item.path) {
      if (canAccessPath(user, item.path)) result.push(item);
      return result;
    }

    const children = item.children?.filter((child) => canAccessPath(user, child.path)) ?? [];
    if (children.length) result.push({ ...item, children });
    return result;
  }, []);
}

function getPortalNavGroups(user: AuthUser | null | undefined): NavItem[] {
  const groups: NavItem[] = [];

  if (canAccessPath(user, "/student-portal")) {
    groups.push({
      title: "学生端",
      icon: BookUser,
      children: [
        { title: "学生工作台", path: "/student-portal" },
        { title: "个人档案", path: "/student-portal/profile" },
        { title: "我的选课", path: "/student-portal/selection" },
        { title: "我的课表", path: "/student-portal/schedule" },
        { title: "成绩查询", path: "/student-portal/grades" },
        { title: "考勤记录", path: "/student-portal/attendance" },
        { title: "宿舍查询", path: "/student-portal/dorm" },
        { title: "在线缴费", path: "/student-portal/fees" },
        { title: "评教意见", path: "/student-portal/evaluation" },
        { title: "证明申请", path: "/student-portal/proof" }
      ].filter((item) => canAccessPath(user, item.path))
    });
  }

  if (canAccessPath(user, "/parent-portal")) {
    groups.push({
      title: "家长端",
      icon: HeartHandshake,
      children: [
        { title: "家长看板", path: "/parent-portal" },
        { title: "成绩查询", path: "/parent-portal/grades" },
        { title: "考勤记录", path: "/parent-portal/attendance" },
        { title: "课表查询", path: "/parent-portal/schedule" },
        { title: "宿舍信息", path: "/parent-portal/dorm" },
        { title: "在线缴费", path: "/parent-portal/fees" },
        { title: "联系辅导员", path: "/parent-portal/contact" }
      ].filter((item) => canAccessPath(user, item.path))
    });
  }

  return groups.filter((group) => group.children?.length);
}

function getInitials(name: string | null | undefined) {
  const trimmed = name?.trim();
  if (!trimmed) return "U";
  return trimmed.slice(0, 1).toUpperCase();
}

function isColorAvatar(value: string | null | undefined) {
  return !!value && value.startsWith("#");
}

function AccountAvatar({
  user,
  size = "md"
}: {
  user: AuthUser | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const avatarUrl = user?.avatarUrl ?? null;
  const sizeClass = size === "lg" ? "h-20 w-20 rounded-[12px]" : size === "sm" ? "h-8 w-8 rounded-[7px]" : "h-9 w-9 rounded-[7px]";
  const iconClass = size === "lg" ? "h-7 w-7" : "h-4 w-4";
  const initial = getInitials(user?.name);

  if (avatarUrl && !isColorAvatar(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        alt={user?.name ? `${user.name}头像` : "账号头像"}
        className={cn(sizeClass, "shrink-0 border border-[var(--border)] object-cover")}
      />
    );
  }

  return (
    <div
      className={cn(sizeClass, "grid shrink-0 place-items-center text-white shadow-sm")}
      style={{ background: avatarUrl || "#111111" }}
    >
      {initial ? <span className="text-[15px] font-black">{initial}</span> : <UserRound className={iconClass} />}
    </div>
  );
}

function PreferenceRow({
  title,
  description,
  active,
  onToggle
}: {
  title: string;
  description: string;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-left transition hover:border-[var(--foreground)]"
    >
      <span className="min-w-0">
        <b className="block text-[13px] text-[var(--foreground)]">{title}</b>
        <span className="mt-1 block text-[11px] leading-5 text-[var(--muted)]">{description}</span>
      </span>
      <span
        className={cn(
          "relative h-6 w-11 rounded-full border transition-colors",
          active ? "border-[var(--foreground)] bg-[var(--foreground)]" : "border-[var(--border)] bg-[var(--card)]"
        )}
      >
        <span
          className={cn(
            "absolute top-1 h-3.5 w-3.5 rounded-full bg-[var(--card)] shadow-sm transition-transform",
            active ? "translate-x-5" : "translate-x-1"
          )}
        />
      </span>
    </button>
  );
}

export function AppLayout() {
  const auth = useAuth();
  const navigate = useNavigate();
  const {
    theme,
    appearance,
    density,
    motion: motionMode,
    background,
    setTheme,
    setAppearance,
    setDensity,
    setMotion,
    setBackground,
    resetAppearance
  } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [activeNotice, setActiveNotice] = useState<NotificationItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const location = useLocation();
  const visibleNavItems = useMemo(() => getVisibleNavItems(auth.user), [auth.user]);
  const portalNavGroups = useMemo(() => getPortalNavGroups(auth.user), [auth.user]);
  const noticesReq = useRequest<NotificationItem[]>(
    async () =>
      auth.user?.permissions.includes("notifications.read")
        ? (await listNotifications({ page: 1, pageSize: 8 })).items
        : [],
    [auth.user?.id, auth.user?.permissions.join("|")]
  );
  const visibleNotices = noticesReq.data ?? [];
  const portalNoticeView = isPortalOnlyUser(auth.user);
  const unreadNoticeCount = visibleNotices.filter((notice) => !notice.hasRead).length;

  useEffect(() => {
    const preload = () => {
      void preloadAllRoutes();
    };

    const currentWindow = typeof globalThis.window === "undefined" ? null : (globalThis.window as IdleWindow);
    if (!currentWindow) return;

    if (currentWindow.requestIdleCallback && currentWindow.cancelIdleCallback) {
      const idleId = currentWindow.requestIdleCallback(preload, { timeout: 1800 });
      return () => currentWindow.cancelIdleCallback(idleId);
    }

    const timeoutId = currentWindow.setTimeout(preload, 600);
    return () => currentWindow.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    updateFullscreen();
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await document.documentElement.requestFullscreen();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "无法切换全屏");
    }
  };

  const openNotice = async (notice: NotificationItem) => {
    setActiveNotice({ ...notice, hasRead: true });
    noticesReq.setData((current) =>
      current?.map((item) => (item.id === notice.id ? { ...item, hasRead: true } : item)) ?? current
    );
    try {
      await markNotificationRead(notice.id);
      await noticesReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "公告阅读留痕保存失败");
    }
  };

  const saveAvatar = async (avatarUrl: string | null) => {
    setAvatarSaving(true);
    try {
      await auth.updateAvatar(avatarUrl);
      toast.success(avatarUrl ? "头像已更新" : "头像已恢复默认");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "头像保存失败");
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleAvatarFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("请选择图片文件");
      return;
    }
    if (file.size > 180 * 1024) {
      toast.error("头像图片请控制在 180KB 以内");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (result) void saveAvatar(result);
    };
    reader.onerror = () => toast.error("读取图片失败");
    reader.readAsDataURL(file);
  };

  const currentTitle = useMemo(() => {
    for (const item of [...visibleNavItems, ...portalNavGroups]) {
      if (item.path === location.pathname) return item.title;
      const child = item.children?.find((entry) => entry.path === location.pathname);
      if (child) return child.title;
    }
    if (location.pathname === "/student-portal") return "学生端";
    if (location.pathname === "/parent-portal") return "家长端";
    if (location.pathname.startsWith("/students/")) return "学生详情";
    return "模块预览";
  }, [location.pathname, portalNavGroups, visibleNavItems]);

  const globalSearchItems = useMemo<GlobalSearchItem[]>(() => {
    const items: GlobalSearchItem[] = [];
    const collectNavItems = (source: NavItem[], groupLabel: string) => {
      for (const item of source) {
        if (item.path) {
          items.push({ id: `route:${item.path}`, title: item.title, meta: groupLabel, path: item.path });
        }
        for (const child of item.children ?? []) {
          items.push({ id: `route:${child.path}`, title: child.title, meta: item.title, path: child.path });
        }
      }
    };

    collectNavItems(visibleNavItems, "后台模块");
    collectNavItems(portalNavGroups, "业务门户");
    for (const notice of visibleNotices.slice(0, 8)) {
      items.push({
        id: `notice:${notice.id}`,
        title: notice.title,
        meta: `${notice.scope} / ${formatDateTime(notice.publishedAt)}`,
        notice
      });
    }
    return items;
  }, [portalNavGroups, visibleNavItems, visibleNotices]);

  const filteredSearchItems = useMemo(() => {
    const keyword = globalSearch.trim().toLowerCase();
    if (!keyword) return globalSearchItems.slice(0, 6);
    return globalSearchItems
      .filter((item) => `${item.title} ${item.meta}`.toLowerCase().includes(keyword))
      .slice(0, 8);
  }, [globalSearch, globalSearchItems]);

  const openSearchItem = (item: GlobalSearchItem) => {
    setGlobalSearch("");
    setSearchFocused(false);
    if (item.notice) {
      setNoticeOpen(true);
      void openNotice(item.notice);
      return;
    }
    if (item.path) void runRouteTransition(item.path, () => navigate(item.path!));
  };

  const submitGlobalSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstResult = filteredSearchItems[0];
    if (firstResult) openSearchItem(firstResult);
  };

  return (
    <div className="app-shell min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {mobileNavOpen ? (
        <button
          type="button"
          aria-label="关闭导航"
          className="fixed inset-0 z-[35] bg-[#111111]/35 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileNavOpen}
        items={visibleNavItems}
        portalGroups={portalNavGroups}
        notices={visibleNotices}
        onToggle={() => setCollapsed((value) => !value)}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className={cn("app-content transition-[padding] duration-200", collapsed ? "lg:pl-[72px]" : "lg:pl-[248px]")}>
        <header className="app-topbar sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--background)]/95 px-3 backdrop-blur-sm sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="secondary"
              size="icon"
              aria-label="打开导航"
              className="shrink-0 lg:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold text-[#D71920]">
                <Command className="h-3.5 w-3.5" />
                高校综合管理
              </div>
              <h2 className="mt-1 truncate text-sm font-bold">{currentTitle}</h2>
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:gap-3">
            <form className="app-search relative hidden w-[320px] lg:block" onSubmit={submitGlobalSearch}>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F68]" />
              <Input
                className="pl-9"
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                placeholder={portalNoticeView ? "搜索公告、课程、成绩..." : "搜索学生、课程、审批单号..."}
              />
              {searchFocused && filteredSearchItems.length ? (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--card)] p-1 shadow-xl">
                  {filteredSearchItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openSearchItem(item)}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] px-3 py-2 text-left transition hover:bg-[var(--surface-2)]"
                    >
                      <span className="min-w-0">
                        <b className="block truncate text-[12px] text-[var(--foreground)]">{item.title}</b>
                        <span className="mt-0.5 block truncate text-[11px] text-[var(--muted)]">{item.meta}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                    </button>
                  ))}
                </div>
              ) : null}
            </form>
            <ThemeToggle />
            <Button variant="secondary" size="icon" aria-label="打开通知中心" onClick={() => setNoticeOpen(true)}>
              <Bell className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="icon" aria-label="打开界面设置" onClick={() => setSettingsOpen(true)}>
              <Settings2 className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label={fullscreen ? "退出全屏" : "进入全屏"}
              title={fullscreen ? "退出全屏" : "进入全屏"}
              onClick={() => void toggleFullscreen()}
            >
              {fullscreen ? <Minimize className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="退出登录"
              onClick={() => {
                void auth.signOut();
              }}
            >
              <LogOut className="h-4 w-4" />
            </Button>
            <button
              type="button"
              aria-label="打开账号资料"
              className="flex shrink-0 items-center gap-2 border-l border-[var(--border)] pl-2 text-left md:pl-3"
              onClick={() => setAccountOpen(true)}
            >
              <AccountAvatar user={auth.user} />
              <div className="hidden leading-tight md:block">
                <div className="text-[12px] font-bold">{auth.user?.name ?? "管理员"}</div>
                <div className="text-[11px] text-[#6F6F68]">{auth.user?.email ?? ""}</div>
              </div>
            </button>
          </div>
        </header>

        <main className="app-main px-3 py-3 sm:px-4 sm:py-4 lg:px-5 lg:py-4 xl:px-6">
          <AnimatePresence initial={false}>
            <motion.div
              className="route-frame"
              initial={false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <AppErrorBoundary resetKey={`${location.pathname}${location.search}${location.hash}`}>
                <Outlet />
              </AppErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <DetailDrawer
        open={noticeOpen}
        onOpenChange={(open) => {
          setNoticeOpen(open);
          if (!open) setActiveNotice(null);
        }}
        title="通知中心"
        description={portalNoticeView ? "系统公告与服务通知" : "系统公告、审批提醒与异常预警"}
      >
        <div className="grid gap-3">
          <NothingStatusRail
            items={[
              { label: "来源", value: "数据库" },
              { label: "可见", value: visibleNotices.length },
              { label: "未读", value: unreadNoticeCount, red: unreadNoticeCount > 0 }
            ]}
          />
          {activeNotice ? (
            <article className="nothing-card p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-num text-[11px] font-bold text-[var(--accent)]">{activeNotice.noticeNo}</p>
                  <h3 className="mt-1 text-[18px] font-black text-[var(--foreground)]">{activeNotice.title}</h3>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">
                    {activeNotice.scope} / {activeNotice.publisher || "系统"} / {formatDateTime(activeNotice.publishedAt)}
                  </p>
                </div>
                <Badge variant={activeNotice.priority === "URGENT" ? "red" : activeNotice.priority === "IMPORTANT" ? "warning" : "muted"}>
                  {localizeStatus(activeNotice.priority)}
                </Badge>
              </div>
              <p className="whitespace-pre-wrap rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[13px] leading-6 text-[var(--ink-soft)]">
                {activeNotice.content}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                <span>阅读留痕已写入通知阅读记录</span>
                <Button variant="secondary" size="sm" onClick={() => setActiveNotice(null)}>
                  返回列表
                </Button>
              </div>
            </article>
          ) : null}
          {!activeNotice
            ? visibleNotices.slice(0, 8).map((notice) => (
                <button
                  key={notice.id}
                  type="button"
                  onClick={() => void openNotice(notice)}
                  className={cn(
                    "rounded-[7px] border bg-[var(--surface-2)] p-3 text-left transition hover:border-[var(--foreground)]",
                    notice.hasRead ? "border-[var(--border)] opacity-80" : "border-[var(--foreground)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <b className="min-w-0 truncate text-[13px]">{notice.title}</b>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!notice.hasRead ? <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-label="未读" /> : null}
                      <Badge variant={notice.priority === "URGENT" ? "red" : notice.priority === "IMPORTANT" ? "warning" : "muted"}>
                        {localizeStatus(notice.priority)}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">
                    {notice.scope} / {notice.publisher || "系统"} / {formatDateTime(notice.publishedAt)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-5 text-[var(--ink-soft)]">{notice.content}</p>
                </button>
              ))
            : null}
          {!visibleNotices.length && !noticesReq.loading ? (
            <div className="rounded-[7px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[12px] text-[var(--muted)]">
              暂无可查看通知
            </div>
          ) : null}
        </div>
      </DetailDrawer>

      <DetailDrawer
        open={accountOpen}
        onOpenChange={setAccountOpen}
        title="账号资料"
        description={auth.user ? `${auth.user.name} / ${auth.user.email}` : undefined}
      >
        <div className="grid gap-4">
          <section className="nothing-card flex items-center gap-4 p-4">
            <AccountAvatar user={auth.user} size="lg" />
            <div className="min-w-0">
              <div className="text-[16px] font-black text-[var(--foreground)]">{auth.user?.name ?? "--"}</div>
              <div className="mt-1 truncate text-[12px] text-[var(--muted)]">{auth.user?.email ?? "--"}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(auth.user?.roles ?? []).map((role) => (
                  <Badge key={role} variant="muted">{localizeRole(role)}</Badge>
                ))}
              </div>
            </div>
          </section>

          <section className="nothing-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#D71920]" />
              <h3 className="text-[15px] font-bold">头像</h3>
            </div>
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">
                {AVATAR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`选择头像色 ${color}`}
                    disabled={avatarSaving}
                    onClick={() => void saveAvatar(color)}
                    className={cn(
                      "h-9 w-9 rounded-[8px] border border-[var(--border)] transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#D71920]/25",
                      auth.user?.avatarUrl === color && "ring-2 ring-[#D71920]"
                    )}
                    style={{ background: color }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={avatarInputRef} className="hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleAvatarFile} />
                <Button variant="secondary" onClick={() => avatarInputRef.current?.click()} disabled={avatarSaving}>
                  <ImagePlus className="h-4 w-4" />
                  上传图片
                </Button>
                <Button variant="secondary" onClick={() => void saveAvatar(null)} disabled={avatarSaving || !auth.user?.avatarUrl}>
                  <Camera className="h-4 w-4" />
                  恢复默认
                </Button>
              </div>
            </div>
          </section>

          <KeyValueGrid
            rows={[
              ["当前账号", auth.user?.email ?? "--"],
              ["账号角色", auth.user?.roles.map(localizeRole).join(" / ") || "--"],
              ["绑定教师", auth.user?.teacherId ? "已绑定" : "--"],
              ["绑定学生", auth.user?.studentId || auth.user?.parentStudentId ? "已绑定" : "--"]
            ]}
          />
        </div>
      </DetailDrawer>

      <DetailDrawer
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="界面设置"
        description="真实保存到本机的主题、风格、密度、动效与背景偏好"
      >
        <div className="grid gap-4">
          <NothingStatusRail
            items={[
              { label: "主题", value: theme === "dark" ? "夜间" : "日间" },
              { label: "风格", value: appearance === "glass" ? "清瓷" : "经典", red: appearance === "glass" },
              { label: "密度", value: density === "compact" ? "紧凑" : "舒展" },
              { label: "动效", value: motionMode === "reduced" ? "减少" : "标准" },
              { label: "背景", value: background === "clean" ? "纯净" : "点阵" }
            ]}
          />
          <section className="nothing-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <Palette className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="text-[15px] font-bold">显示主题</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme === option.value}
                  onClick={() => runViewTransition(() => setTheme(option.value))}
                  className={cn(
                    "rounded-[8px] border p-3 text-left transition hover:border-[var(--foreground)]",
                    theme === option.value ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--card)]" : "border-[var(--border)] bg-[var(--surface-2)]"
                  )}
                >
                  <b className="block text-[13px]">{option.title}</b>
                  <span className={cn("mt-1 block text-[11px]", theme === option.value ? "text-[var(--card)]/70" : "text-[var(--muted)]")}>{option.meta}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="nothing-card overflow-hidden p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-[var(--accent)]" />
                <h3 className="text-[15px] font-bold">主题风格</h3>
              </div>
              <Badge variant={appearance === "glass" ? "red" : "muted"}>{appearance === "glass" ? "清瓷启用" : "经典启用"}</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {APPEARANCE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={appearance === option.value}
                  onClick={() => runViewTransition(() => setAppearance(option.value))}
                  className={cn(
                    "group overflow-hidden rounded-[10px] border p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--foreground)]",
                    appearance === option.value ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--card)]" : "border-[var(--border)] bg-[var(--surface-2)]"
                  )}
                >
                  <span className="mb-3 grid h-16 grid-cols-[1fr_.65fr] gap-2 rounded-[8px] border border-current/15 bg-[var(--card)]/70 p-2">
                    <span className={cn("rounded-[6px] border border-current/15", option.sample)} />
                    <span className="grid gap-1">
                      <span className="rounded-full bg-current/20" />
                      <span className="rounded-full bg-current/14" />
                      <span className="rounded-full bg-current/10" />
                    </span>
                  </span>
                  <b className="block text-[13px]">{option.title}</b>
                  <span className={cn("mt-1 block text-[11px] leading-5", appearance === option.value ? "text-[var(--card)]/72" : "text-[var(--muted)]")}>{option.meta}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <div className="text-[11px] font-bold text-[var(--muted)]">实时预览</div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <div className="font-mono-num text-[18px] font-black text-[var(--foreground)]">{appearance === "glass" ? "清瓷墨白" : "经典业务"}</div>
                  <p className="mt-1 text-[12px] leading-5 text-[var(--muted)]">选择后立即保存到本机偏好，字体、圆角、色调和密度会同步生效。</p>
                </div>
                <div className="grid h-14 w-full place-items-center rounded-[8px] border border-[var(--border)] bg-[var(--card)] px-4 text-[12px] font-bold sm:w-32">
                  {theme === "dark" ? "夜间" : "日间"} · {background === "clean" ? "纯净" : "点阵"}
                </div>
              </div>
            </div>
          </section>

          <section className="nothing-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="text-[15px] font-bold">界面偏好</h3>
            </div>
            <div className="grid gap-2">
              <PreferenceRow
                title="紧凑密度"
                description="压缩列表与表格间距，关键信息尽量留在同一屏内。"
                active={density === "compact"}
                onToggle={() => runViewTransition(() => setDensity(density === "compact" ? "comfortable" : "compact"))}
              />
              <PreferenceRow
                title="减少动效"
                description="降低页面、抽屉、悬停动画；默认模式保留丝滑但克制的过渡。"
                active={motionMode === "reduced"}
                onToggle={() => runViewTransition(() => setMotion(motionMode === "reduced" ? "standard" : "reduced"))}
              />
              <PreferenceRow
                title="纯净背景"
                description="关闭细微点阵纹理，获得更安静、留白更充足的背景。"
                active={background === "clean"}
                onToggle={() => runViewTransition(() => setBackground(background === "clean" ? "grid" : "clean"))}
              />
            </div>
          </section>

          <KeyValueGrid
            rows={[
              ["当前账号", auth.user?.email ?? "--"],
              ["保存位置", "浏览器本机偏好，刷新后仍保留"],
              ["生效范围", "主题、清瓷墨白风格、布局密度、动效和背景立即生效"],
              ["系统公告", "来自后端通知公告表，并记录阅读留痕"]
            ]}
          />
            <Button variant="secondary" onClick={() => runViewTransition(resetAppearance)}>
            恢复默认界面
          </Button>
        </div>
      </DetailDrawer>
    </div>
  );
}

function Sidebar({
  collapsed,
  mobileOpen,
  items,
  portalGroups,
  notices,
  onToggle,
  onCloseMobile
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  items: NavItem[];
  portalGroups: NavItem[];
  notices: NotificationItem[];
  onToggle: () => void;
  onCloseMobile: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();

  const importantNoticeCount = notices.filter((notice) => notice.priority !== "NORMAL").length;
  const navigateWithTransition = (event: MouseEvent<HTMLElement>, path: string) => {
    onCloseMobile();
    if (!isPlainNavigationClick(event)) return;
    event.preventDefault();
    if (path === location.pathname) return;
    void runRouteTransition(path, () => navigate(path));
  };

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border)] bg-[var(--card)] transition-[transform,width] duration-200",
        "w-[min(86vw,288px)] lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed ? "lg:w-[72px]" : "lg:w-[248px]"
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
        <Link
          to={getHomePathForUser(auth.user)}
          className="flex min-w-0 items-center gap-3"
          onMouseEnter={() => void preloadRoute(getHomePathForUser(auth.user))}
          onFocus={() => void preloadRoute(getHomePathForUser(auth.user))}
          onClick={(event) => navigateWithTransition(event, getHomePathForUser(auth.user))}
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[7px] bg-[#111111] text-white">
            <span className="font-mono-num text-sm font-bold">N</span>
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <div className="truncate text-[13px] font-black">高校综合管理</div>
              <div className="truncate text-[10px] text-[#6F6F68]">{COPYRIGHT_NOTICE}</div>
            </div>
          ) : null}
        </Link>
        <button type="button" onClick={onToggle} className="rounded-[6px] p-1.5 hover:bg-[var(--surface-2)]" aria-label="切换侧栏">
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 scrollbar-thin">
        <div className="grid gap-1">
          {items.map((item) => {
            const active =
              item.path === location.pathname || item.children?.some((child) => location.pathname === child.path) || false;
            const Icon = item.icon;
            return (
              <div key={item.title}>
                {item.path ? (
                  <NavLink
                    to={item.path}
                    onMouseEnter={() => void preloadRoute(item.path!)}
                    onFocus={() => void preloadRoute(item.path!)}
                    onClick={(event) => navigateWithTransition(event, item.path!)}
                    className={cn(
                      "flex h-9 items-center gap-3 rounded-[7px] px-2 text-[13px] font-semibold text-[#2E2E2A] transition hover:bg-[#F4F4F0]",
                      active && "bg-[#111111] text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span className="truncate">{item.title}</span> : null}
                  </NavLink>
                ) : (
                  <div
                    className={cn(
                      "mb-1 flex h-9 items-center gap-3 rounded-[7px] px-2 text-[13px] font-bold text-[#111111]",
                      active && "bg-[#F7F7F5]"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active && "text-[#D71920]")} />
                    {!collapsed ? <span className="truncate">{item.title}</span> : null}
                  </div>
                )}

                {!collapsed && item.children ? (
                  <div className="mb-2 ml-5 grid gap-1 border-l border-[#E5E5E0] pl-2">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.path}
                        to={child.path}
                        end={shouldMatchNavExactly(child.path)}
                        onMouseEnter={() => void preloadRoute(child.path)}
                        onFocus={() => void preloadRoute(child.path)}
                        onClick={(event) => navigateWithTransition(event, child.path)}
                        className={({ isActive }) =>
                          cn(
                            "flex h-8 items-center justify-between rounded-[6px] px-2 text-[12px] font-medium text-[#6F6F68] transition hover:bg-[#F4F4F0] hover:text-[#111111]",
                            isActive && "bg-[#D71920]/8 text-[#D71920]"
                          )
                        }
                      >
                        <span className="truncate">{child.title}</span>
                      </NavLink>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          {portalGroups.length ? (
            <>
              {!collapsed ? <NothingDivider label="业务门户" /> : null}
              {portalGroups.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === location.pathname || item.children?.some((child) => location.pathname === child.path) || false;
                return (
                  <div key={item.title}>
                    {item.path ? (
                      <NavLink
                          to={item.path}
                          onMouseEnter={() => void preloadRoute(item.path!)}
                          onFocus={() => void preloadRoute(item.path!)}
                          onClick={(event) => navigateWithTransition(event, item.path!)}
                        className={cn(
                          "flex h-9 items-center gap-3 rounded-[7px] px-2 text-[13px] font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--surface-2)]",
                          active && "bg-[var(--foreground)] text-[var(--card)]"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed ? <span className="truncate">{item.title}</span> : null}
                      </NavLink>
                    ) : (
                      <div
                        className={cn(
                          "mb-1 flex h-9 items-center gap-3 rounded-[7px] px-2 text-[13px] font-bold text-[#111111]",
                          active && "bg-[#F7F7F5]"
                        )}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", active && "text-[#D71920]")} />
                        {!collapsed ? <span className="truncate">{item.title}</span> : null}
                      </div>
                    )}
                    {!collapsed && item.children ? (
                      <div className="mb-2 ml-5 grid gap-1 border-l border-[#E5E5E0] pl-2">
                        {item.children.map((child) => (
                          <NavLink
                            key={child.path}
                            to={child.path}
                            end={shouldMatchNavExactly(child.path)}
                            onMouseEnter={() => void preloadRoute(child.path)}
                            onFocus={() => void preloadRoute(child.path)}
                            onClick={(event) => navigateWithTransition(event, child.path)}
                            className={({ isActive }) =>
                              cn(
                                "flex h-8 items-center justify-between rounded-[6px] px-2 text-[12px] font-medium text-[#6F6F68] transition hover:bg-[#F4F4F0] hover:text-[#111111]",
                                isActive && "bg-[#D71920]/8 text-[#D71920]"
                              )
                            }
                          >
                            <span className="truncate">{child.title}</span>
                          </NavLink>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </>
          ) : null}
        </div>
      </nav>

      {!collapsed ? (
        <div className="border-t border-[var(--border)] p-3">
          <div className="nothing-panel p-3">
            <div className="flex items-center justify-between">
              <b className="text-[12px]">系统公告</b>
              <Badge variant="red">{importantNoticeCount}</Badge>
            </div>
            <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-[#6F6F68]">
              {notices[0] ? `${notices[0].title} / ${formatDateTime(notices[0].publishedAt)}` : "暂无可查看通知"}
            </p>
          </div>
          <p className="mt-2 truncate text-center text-[10px] text-[#6F6F68]">{COPYRIGHT_NOTICE}</p>
        </div>
      ) : null}
    </aside>
  );
}

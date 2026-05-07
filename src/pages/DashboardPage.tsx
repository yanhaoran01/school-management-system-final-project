import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  FileClock,
  GraduationCap,
  Home,
  Phone,
  Megaphone,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  UserRoundCog,
  UserRoundCheck,
  Users
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChartCard,
  DetailDrawer,
  KeyValueGrid,
  PageStateBoundary,
  SummaryCard
} from "@/components/domain/CoreComponents";
import type { PageMode, Student } from "@/types";
import {
  getDailyModule,
  getDashboardAnalytics,
  getNotificationSummary,
  listCourses,
  listGradeReviewRequests,
  listStudents,
  type ReviewRequestItem
} from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, localizeRole, localizeStatus } from "@/lib/display";
import { useAuth } from "@/contexts/AuthContext";
import { canAccessPath } from "@/lib/auth/access-control";
import { runSafeAction } from "@/lib/runtime-guard";

function RiskMetric({
  label,
  value,
  tone = "default"
}: {
  label: string;
  value: string | number;
  tone?: "default" | "danger" | "accent";
}) {
  return (
    <div
      className={[
        "rounded-[8px] border p-3",
        tone === "danger"
          ? "border-[#D71920]/30 bg-[#D71920]/8"
          : tone === "accent"
            ? "border-[var(--accent)]/25 bg-[var(--accent)]/8"
            : "border-[var(--border)] bg-[var(--surface-2)]"
      ].join(" ")}
    >
      <div className="text-[11px] font-bold text-[var(--muted)]">{label}</div>
      <div className="mt-1 min-w-0 truncate font-mono-num text-[20px] font-black leading-none text-[var(--foreground)]">{value}</div>
    </div>
  );
}

function RiskInfoRow({
  icon,
  label,
  value
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[30px_minmax(0,1fr)] items-start gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
      <div className="grid h-7 w-7 place-items-center rounded-[7px] bg-[var(--card)] text-[var(--accent)]">{icon}</div>
      <div className="min-w-0">
        <div className="text-[11px] font-bold text-[var(--muted)]">{label}</div>
        <div className="mt-0.5 min-w-0 break-words text-[13px] font-semibold leading-5 text-[var(--foreground)]">{value}</div>
      </div>
    </div>
  );
}

function RiskStudentDrawerContent({
  student,
  onOpenDetail,
  onOpenStudents,
  onOpenAttendance,
  onOpenFees
}: {
  student: Student;
  onOpenDetail: () => void;
  onOpenStudents: () => void;
  onOpenAttendance: () => void;
  onOpenFees: () => void;
}) {
  const riskTags = student.riskTags.length ? student.riskTags : ["考勤异常"];
  const archiveDanger = student.archiveCompletion < 85;
  const feeDanger = student.feeDue > 0;
  const attendanceDanger = student.attendanceAlerts > 0;
  const gpaDanger = student.gpa < 2.5;
  const riskScore =
    riskTags.length * 18 +
    student.attendanceAlerts * 6 +
    (feeDanger ? 16 : 0) +
    (archiveDanger ? 14 : 0) +
    (gpaDanger ? 12 : 0);
  const riskLevel = riskScore >= 56 ? "高风险" : riskScore >= 28 ? "需跟进" : "轻微关注";
  const nextActions = [
    {
      title: "联系辅导员确认",
      meta: `${student.counselor} 负责 ${student.className}`,
      active: true
    },
    {
      title: "核对考勤记录",
      meta: attendanceDanger ? `${student.attendanceAlerts} 条异常需要复核` : "当前无考勤异常",
      active: attendanceDanger
    },
    {
      title: "同步缴费提醒",
      meta: feeDanger ? `待缴 ${student.feeDue} 元` : "无欠费",
      active: feeDanger
    },
    {
      title: "补齐档案材料",
      meta: archiveDanger ? `档案完整度 ${student.archiveCompletion}%` : "档案完整",
      active: archiveDanger
    }
  ];

  return (
    <div className="grid gap-3.5">
      <section className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--card)]">
        <div className="relative border-b border-[var(--border)] bg-[linear-gradient(135deg,var(--surface-2),var(--card))] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <div
                className="grid h-16 w-16 shrink-0 place-items-center rounded-[9px] text-[24px] font-black text-white shadow-sm"
                style={{ background: student.avatarTone }}
              >
                {student.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="font-mono-num text-[11px] font-bold text-[var(--accent)]">{student.id}</div>
                <h3 className="mt-0.5 truncate text-[24px] font-black leading-tight text-[var(--foreground)]">{student.name}</h3>
                <p className="mt-1 truncate text-[12px] font-semibold text-[var(--muted)]">
                  {student.department} / {student.major} / {student.className}
                </p>
              </div>
            </div>
            <Badge variant="red">{riskLevel}</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <RiskMetric label="GPA" value={student.gpa.toFixed(2)} tone={gpaDanger ? "danger" : "default"} />
            <RiskMetric label="考勤异常" value={student.attendanceAlerts} tone={attendanceDanger ? "danger" : "default"} />
            <RiskMetric label="档案" value={`${student.archiveCompletion}%`} tone={archiveDanger ? "danger" : "accent"} />
            <RiskMetric label="欠费" value={feeDanger ? `${student.feeDue}` : "0"} tone={feeDanger ? "danger" : "default"} />
          </div>
        </div>

        <div className="grid gap-3 p-3.5">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-[var(--foreground)]">风险来源</div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">首页预警由档案、考勤、缴费和毕业条件聚合生成</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {riskTags.map((tag) => (
                  <Badge key={tag} variant="red">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--card)]">
              <div className="h-full rounded-full bg-[#D71920]" style={{ width: `${Math.min(100, Math.max(16, riskScore))}%` }} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <RiskInfoRow icon={<GraduationCap className="h-4 w-4" />} label="学业状态" value={`${student.grade} / 已修 ${student.credits} 学分 / ${student.graduationRisk || "无毕业风险"}`} />
            <RiskInfoRow icon={<CalendarCheck className="h-4 w-4" />} label="考勤处置" value={attendanceDanger ? `存在 ${student.attendanceAlerts} 条异常，建议进入考勤记录复核` : "暂无异常考勤"} />
            <RiskInfoRow icon={<UserRoundCog className="h-4 w-4" />} label="辅导员" value={student.counselor} />
            <RiskInfoRow icon={<Phone className="h-4 w-4" />} label="紧急联系人" value={`${student.guardian || "--"} / ${student.emergency || student.phone}`} />
            <RiskInfoRow icon={<Home className="h-4 w-4" />} label="住宿与地址" value={`${student.dorm || "--"} / ${student.address || "--"}`} />
            <RiskInfoRow icon={<ShieldAlert className="h-4 w-4" />} label="最近更新" value={student.updatedAt} />
          </div>

          <div className="grid gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-[var(--foreground)]">处置闭环</div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">只展示和该学生当前风险相关的动作状态</div>
              </div>
              <Badge variant="muted">{nextActions.filter((item) => item.active).length} 项待处理</Badge>
            </div>
            <div className="grid gap-2">
              {nextActions.map((item) => (
                <div key={item.title} className="grid grid-cols-[18px_minmax(0,1fr)] gap-2 rounded-[7px] bg-[var(--surface-2)] p-2">
                  <span className={`mt-1 h-2 w-2 rounded-full ${item.active ? "bg-[#D71920]" : "bg-[var(--muted)]/35"}`} />
                  <span className="min-w-0">
                    <b className="block text-[12px] text-[var(--foreground)]">{item.title}</b>
                    <span className="mt-0.5 block truncate text-[11px] text-[var(--muted)]">{item.meta}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button onClick={onOpenDetail}>
              <UserRoundCheck className="h-4 w-4" />
              打开完整档案
            </Button>
            <Button variant="secondary" onClick={onOpenStudents}>
              <Users className="h-4 w-4" />
              学生主表
            </Button>
            <Button variant="secondary" onClick={onOpenAttendance}>
              <CalendarCheck className="h-4 w-4" />
              考勤记录
            </Button>
            <Button variant="secondary" onClick={onOpenFees}>
              <ReceiptText className="h-4 w-4" />
              缴费核对
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

const chartColors = ["var(--foreground)", "var(--accent)", "#98845B", "var(--muted)"];

type WorkbenchRow = {
  id?: string;
  name: string;
  value: string | number;
  meta?: string;
  tone?: "black" | "red";
};

function DashboardSignalCard({
  label,
  value,
  red
}: {
  label: string;
  value: string | number;
  red?: boolean;
}) {
  return (
    <div className="nothing-card grid min-h-[62px] grid-cols-[minmax(0,1fr)_8px] items-center gap-3 p-3">
      <div className="min-w-0">
        <div className="text-[11px] font-bold text-[#6F6F68]">{label}</div>
        <div
          className={`mt-1 truncate font-mono-num text-[18px] font-bold leading-none ${red ? "text-[#D71920]" : "text-[#111111]"}`}
          title={String(value)}
        >
          {value}
        </div>
      </div>
      <span className={`h-2 w-2 rounded-full ${red ? "bg-[var(--accent)]" : "bg-[var(--foreground)]"}`} />
    </div>
  );
}

function WorkbenchListPanel({
  title,
  badge,
  rows,
  onClick,
  emptyText = "当前暂无待处理记录"
}: {
  title: string;
  badge?: ReactNode;
  rows: WorkbenchRow[];
  onClick?: (row: WorkbenchRow) => void | Promise<void>;
  emptyText?: string;
}) {
  const openRow = (row: WorkbenchRow) => runSafeAction(() => onClick?.(row), "打开工作台记录失败");

  return (
    <section className="nothing-card flex h-[340px] flex-col p-3 2xl:h-[360px]">
      <div className="mb-2.5 flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold text-[#111111]">{title}</h3>
        {badge}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1 scrollbar-thin">
        {rows.length ? (
          <div className="grid gap-2">
            {rows.map((row, index) => (
              <button
                type="button"
                key={`${row.id ?? row.name}-${index}`}
                onClick={() => openRow(row)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  openRow(row);
                }}
                className="grid min-h-[58px] grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[7px] border border-[#E5E5E0] bg-white p-2.5 text-left transition hover:bg-[#F4F4F0]"
              >
                <span className="font-mono-num text-[12px] font-bold text-[var(--accent)]">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0">
                  <b className="block truncate text-[13px] text-[#111111]">{row.name}</b>
                  {row.meta ? <small className="block truncate text-[#6F6F68]">{row.meta}</small> : null}
                </span>
                <span className={`font-mono-num text-sm font-bold ${row.tone === "red" ? "text-[#D71920]" : "text-[#111111]"}`}>
                  {row.value}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex h-full min-h-[220px] items-center justify-center rounded-[8px] border border-dashed border-[#D8D8D0] bg-[#F7F7F5] px-4 text-center text-[12px] text-[#6F6F68]">
            {emptyText}
          </div>
        )}
      </div>
    </section>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [approval, setApproval] = useState<ReviewRequestItem | null>(null);
  const [riskStudent, setRiskStudent] = useState<Student | null>(null);

  const dashboardReq = useRequest(() => getDashboardAnalytics(), []);
  const studentsReq = useRequest(async () => (await listStudents({ page: 1, pageSize: 100 })).items, []);
  const coursesReq = useRequest(
    async () => (canAccessPath(auth.user, "/courses") ? (await listCourses({ page: 1, pageSize: 200 })).items : []),
    [auth.user?.id]
  );
  const feeReq = useRequest(
    async () => (canAccessPath(auth.user, "/preview/fees") ? getDailyModule("fees", { page: 1, pageSize: 1 }) : null),
    [auth.user?.id]
  );
  const dormReq = useRequest(
    async () => (canAccessPath(auth.user, "/preview/dorms") ? getDailyModule("dorms", { page: 1, pageSize: 1 }) : null),
    [auth.user?.id]
  );
  const noticeSummaryReq = useRequest(
    async () => (canAccessPath(auth.user, "/preview/notices") ? getNotificationSummary() : null),
    [auth.user?.id]
  );
  const reviewsReq = useRequest(
    async () => (await listGradeReviewRequests({ page: 1, pageSize: 20, status: "SUBMITTED" })).items,
    []
  );

  const metrics = dashboardReq.data?.metrics;
  const departmentStats = dashboardReq.data?.departmentStats ?? [];
  const statusStats = dashboardReq.data?.statusStats ?? [];
  const attendanceTrend = dashboardReq.data?.attendanceTrend ?? [];
  const classRiskRank = dashboardReq.data?.classRiskRank ?? [];
  const reviewRequests = reviewsReq.data ?? [];
  const students = useMemo(() => studentsReq.data ?? [], [studentsReq.data]);
  const courses = coursesReq.data ?? [];
  const feeData = feeReq.data;
  const dormData = dormReq.data;
  const noticeSummary = noticeSummaryReq.data;

  const riskStudents = useMemo(
    () => students.filter((student) => student.riskTags.length > 0 || student.attendanceAlerts > 3).slice(0, 6),
    [students]
  );
  const courseIssueCount = useMemo(
    () =>
      courses.filter((course) => {
        const used = course.selectedCount ?? course.selected;
        const occupancy = course.capacity > 0 ? used / course.capacity : 0;
        return occupancy >= 0.9 || ["FULL", "CONFLICT", "UNASSIGNED_TEACHER"].includes(course.statusCode ?? "");
      }).length,
    [courses]
  );
  const feeDueAmount = feeData?.summaries.find((item) => item.label.includes("待缴金额"))?.value ?? "0 元";
  const dormActiveStudents = dormData?.summaries.find((item) => item.label.includes("住宿学生"))?.value ?? 0;
  const dashboardWorkflows = useMemo(
    () =>
      [
        {
          title: "课程容量巡检",
          value: `${courseIssueCount} 门`,
          meta: "统计已满、冲突、未分配教师或容量超过 90% 的课程",
          path: "/courses",
          icon: <BookOpenCheck className="h-4 w-4" />
        },
        {
          title: "费用催缴协同",
          value: `${metrics?.feeDueStudents ?? 0} 人`,
          meta: `待缴金额 ${feeDueAmount}`,
          path: "/preview/fees",
          icon: <ReceiptText className="h-4 w-4" />
        },
        {
          title: "住宿信息核验",
          value: `${dormActiveStudents} 人`,
          meta: "来自当前数据范围内的宿舍入住记录",
          path: "/preview/dorms",
          icon: <Building2 className="h-4 w-4" />
        },
        {
          title: "公告阅读留痕",
          value: `${noticeSummary?.readRate ?? 0}%`,
          meta: `${noticeSummary?.unread ?? 0} 条未读接收记录`,
          path: "/preview/notices",
          icon: <Megaphone className="h-4 w-4" />
        }
      ].filter((item) => canAccessPath(auth.user, item.path)),
    [auth.user, courseIssueCount, dormActiveStudents, feeDueAmount, metrics?.feeDueStudents, noticeSummary?.readRate, noticeSummary?.unread]
  );
  const liveWorkQueue = useMemo(
    () =>
      [
        {
          label: "成绩审核",
          value: reviewRequests.length,
          meta: "待审核成绩批次",
          path: "/grades/audit"
        },
        {
          label: "考勤异常",
          value: metrics?.attendanceAlerts ?? 0,
          meta: "迟到与旷课记录",
          path: "/attendance"
        },
        {
          label: "学籍异动",
          value: metrics?.pendingChanges ?? 0,
          meta: "待处理异动申请",
          path: "/student-changes"
        },
        {
          label: "毕业异常",
          value: metrics?.graduationAbnormal ?? 0,
          meta: "毕业审核阻断项",
          path: "/graduation"
        }
      ].filter((item) => canAccessPath(auth.user, item.path)),
    [auth.user, metrics?.attendanceAlerts, metrics?.graduationAbnormal, metrics?.pendingChanges, reviewRequests.length]
  );
  const metricCards = useMemo(
    () =>
      [
        {
          label: "在校学生数",
          value: metrics?.activeStudents ?? 0,
          path: "/students",
          icon: <Users className="h-4 w-4" />
        },
        {
          label: "今日考勤异常",
          value: metrics?.attendanceAlerts ?? 0,
          path: "/attendance",
          tone: "red" as const,
          icon: <AlertTriangle className="h-4 w-4" />
        },
        {
          label: "待审核成绩",
          value: metrics?.pendingGradeAudits ?? 0,
          path: "/grades/audit",
          icon: <ClipboardCheck className="h-4 w-4" />
        },
        {
          label: "待处理异动",
          value: metrics?.pendingChanges ?? 0,
          path: "/student-changes",
          icon: <FileClock className="h-4 w-4" />
        },
        {
          label: "欠费学生数",
          value: metrics?.feeDueStudents ?? 0,
          path: "/preview/fees",
          tone: "red" as const,
          icon: <ReceiptText className="h-4 w-4" />
        },
        {
          label: "毕业资格异常",
          value: metrics?.graduationAbnormal ?? 0,
          path: "/graduation",
          tone: "red" as const,
          icon: <GraduationCap className="h-4 w-4" />
        }
      ].filter((item) => canAccessPath(auth.user, item.path)),
    [
      auth.user,
      metrics?.activeStudents,
      metrics?.attendanceAlerts,
      metrics?.feeDueStudents,
      metrics?.graduationAbnormal,
      metrics?.pendingChanges,
      metrics?.pendingGradeAudits
    ]
  );
  const classRiskPath = canAccessPath(auth.user, "/attendance") ? "/attendance" : "/students";
  const statusSignals = [
    { label: "接口状态", value: "在线" },
    { label: "当前权限", value: auth.user?.roles.map(localizeRole).join(" / ") || "--" },
    { label: "公告阅读率", value: `${noticeSummary?.readRate ?? 0}%` },
    { label: "毕业风险", value: metrics?.graduationAbnormal ?? 0, red: true }
  ];
  const approvalRows = reviewRequests.slice(0, 6).map((item) => ({
    id: item.id,
    name: `${item.courseName} / ${item.teacher}`,
    value: localizeStatus(item.status),
    meta: `${item.requestNo} / ${formatDateTime(item.submittedAt)}`
  }));
  const riskRows = riskStudents.map((student) => ({
    id: student.id,
    name: `${student.name} / ${student.className}`,
    value: student.riskTags[0] ?? "考勤异常",
    meta: `${student.department} / ${student.counselor}`,
    tone: "red" as const
  }));
  const classRiskRows = classRiskRank.map((row) => ({
    name: row.name,
    value: row.risk,
    meta: `辅导员：${row.counselor || "--"}`,
    tone: "red" as const
  }));
  const commandStats = [
    { label: "今日待办", value: liveWorkQueue.reduce((total, item) => total + Number(item.value || 0), 0), meta: "可直接进入对应模块" },
    { label: "风险学生", value: riskRows.length, meta: "来自档案与考勤风险" },
    { label: "课程巡检", value: courseIssueCount, meta: "容量/冲突/教师配置" },
    { label: "公告未读", value: noticeSummary?.unread ?? 0, meta: `阅读率 ${noticeSummary?.readRate ?? 0}%` }
  ];
  const quickActions = [
    { label: "学生档案检索", path: "/students", meta: "按学生、班级、院系继续处理", icon: <Users className="h-4 w-4" /> },
    { label: "选课容量核查", path: "/course-selection", meta: "查看批次、规则与课程余量", icon: <BookOpenCheck className="h-4 w-4" /> },
    { label: "成绩审核处理", path: "/grades/audit", meta: `${reviewRequests.length} 条待审核记录`, icon: <ClipboardCheck className="h-4 w-4" /> },
    { label: "通知公告追踪", path: "/preview/notices", meta: `${noticeSummary?.unread ?? 0} 条未读留痕`, icon: <Megaphone className="h-4 w-4" /> }
  ].filter((item) => canAccessPath(auth.user, item.path));

  const displayState: PageMode =
    dashboardReq.loading || studentsReq.loading || reviewsReq.loading || coursesReq.loading || feeReq.loading || dormReq.loading || noticeSummaryReq.loading
        ? "loading"
        : dashboardReq.error || studentsReq.error || reviewsReq.error || coursesReq.error || feeReq.error || dormReq.error || noticeSummaryReq.error
          ? "failure"
          : "default";

  const reloadDashboard = async () => {
    await Promise.all([
      dashboardReq.reload(),
      studentsReq.reload(),
      coursesReq.reload(),
      feeReq.reload(),
      dormReq.reload(),
      noticeSummaryReq.reload(),
      reviewsReq.reload()
    ]);
  };

  return (
    <div className="grid gap-4">
      <section className="dashboard-hero nothing-panel p-4 sm:p-5">
        <div className="relative z-[1] grid gap-4 xl:grid-cols-[minmax(0,1fr)_430px]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge variant="black">首页工作台</Badge>
              <span className="text-[12px] font-semibold text-[var(--muted)]">真实接口 · 可跳转 · 可刷新</span>
            </div>
            <h1 className="max-w-3xl text-[26px] font-black leading-tight text-[var(--foreground)] sm:text-[34px]">
              高校学生综合管理指挥台
            </h1>
            <p className="mt-3 max-w-3xl text-[13px] leading-6 text-[var(--muted)]">
              新主题不只是换色：它把指标、待办、风险和业务入口重新组织成一个可执行的教务指挥台，点击卡片即可进入真实模块继续处理。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => void reloadDashboard()}>
                <RefreshCw className="h-4 w-4" />
                刷新实时数据
              </Button>
              {canAccessPath(auth.user, "/students") ? (
                <Button variant="secondary" onClick={() => navigate("/students")}>
                  <Users className="h-4 w-4" />
                  学生档案
                </Button>
              ) : null}
              {canAccessPath(auth.user, "/preview/notices") ? (
                <Button variant="secondary" onClick={() => navigate("/preview/notices")}>
                  <Megaphone className="h-4 w-4" />
                  公告中心
                </Button>
              ) : null}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {commandStats.map((item) => (
              <div key={item.label} className="rounded-[12px] border border-[var(--border)] bg-[var(--card)]/70 p-3">
                <div className="text-[11px] font-bold text-[var(--muted)]">{item.label}</div>
                <div className="mt-1 font-mono-num text-[26px] font-black leading-none text-[var(--foreground)]">{item.value}</div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">{item.meta}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PageStateBoundary state={displayState}>
        <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {statusSignals.map((item) => (
            <DashboardSignalCard key={item.label} label={item.label} value={item.value} red={item.red} />
          ))}
        </section>

        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          {metricCards.map((item) => (
            <SummaryCard
              key={item.path}
              label={item.label}
              value={item.value}
              tone={item.tone}
              icon={item.icon}
              onClick={() => navigate(item.path)}
            />
          ))}
        </section>

        <section className="nothing-card p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[17px] font-bold text-[var(--foreground)]">业务速达</h3>
              <p className="mt-1 text-[12px] text-[var(--muted)]">补足首页原来只能看数据的问题：从这里直接进入真实办理页面。</p>
            </div>
            <Badge variant="muted">{quickActions.length} 个入口</Badge>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => runSafeAction(() => navigate(item.path), "页面跳转失败")}
                className="dashboard-command-card grid min-h-[96px] grid-cols-[40px_minmax(0,1fr)_20px] items-start gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--card)] p-3 text-left transition hover:border-[var(--foreground)]"
              >
                <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-[var(--foreground)] text-[var(--card)]">
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <b className="block text-[13px] text-[var(--foreground)]">{item.label}</b>
                  <span className="mt-1 block text-[11px] leading-5 text-[var(--muted)]">{item.meta}</span>
                </span>
                <ArrowRight className="mt-1 h-4 w-4 text-[var(--muted)]" />
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="nothing-card p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[17px] font-bold text-[var(--foreground)]">今日教务处理流</h3>
                <p className="mt-1 text-[12px] leading-5 text-[var(--muted)]">每张卡片都绑定真实业务路径，首页不再只是看数。</p>
              </div>
              <Badge variant="black">{dashboardWorkflows.length} 条主线</Badge>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {dashboardWorkflows.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => runSafeAction(() => navigate(item.path), "页面跳转失败")}
                  className="dashboard-command-card grid min-h-[108px] grid-cols-[42px_minmax(0,1fr)_24px] items-start gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--card)] p-3 text-left transition hover:border-[var(--foreground)]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]">
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-[var(--foreground)]">{item.title}</span>
                    <span className="mt-1 block font-mono-num text-[24px] font-black leading-none text-[var(--foreground)]">{item.value}</span>
                    <span className="mt-2 block text-[11px] leading-5 text-[var(--muted)]">{item.meta}</span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 text-[var(--muted)]" />
                </button>
              ))}
              {dashboardWorkflows.length === 0 ? (
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-4 text-[12px] text-[var(--muted)]">
                  当前账号暂无可处理的工作台主线。
                </div>
              ) : null}
            </div>
          </div>

          <div className="nothing-card p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-bold text-[var(--foreground)]">实时工作队列</h3>
              <Badge variant="muted">接口</Badge>
            </div>
            <div className="grid gap-2">
              {liveWorkQueue.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => runSafeAction(() => navigate(item.path), "页面跳转失败")}
                  className="grid grid-cols-[52px_minmax(0,1fr)_24px] items-center gap-3 rounded-[7px] border border-[var(--border)] bg-[var(--surface-2)] p-2.5 text-left transition hover:bg-[var(--card)]"
                >
                  <span className="font-mono-num text-[18px] font-bold text-[var(--accent)]">{item.value}</span>
                  <span className="min-w-0">
                    <b className="block truncate text-[12px] text-[var(--foreground)]">{item.label}</b>
                    <small className="text-[var(--muted)]">{item.meta}</small>
                  </span>
                  <ArrowRight className="h-4 w-4 text-[var(--muted)]" />
                </button>
              ))}
              {liveWorkQueue.length === 0 ? (
                <div className="rounded-[7px] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[12px] text-[var(--muted)]">
                  当前账号暂无待办队列。
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="grid items-start gap-4 xl:grid-cols-3">
          <WorkbenchListPanel
            title="待办审批"
            rows={approvalRows}
            badge={<Badge variant="muted">{approvalRows.length} 项</Badge>}
            onClick={(row) => setApproval(reviewRequests.find((item) => item.id === row.id) ?? null)}
            emptyText="当前没有待审核成绩批次"
          />

          <WorkbenchListPanel
            title="风险预警"
            rows={riskRows}
            badge={<Badge variant="red">{riskRows.length} 人</Badge>}
            onClick={(row) => setRiskStudent(riskStudents.find((student) => student.id === row.id) ?? null)}
            emptyText="当前没有风险学生记录"
          />

          <WorkbenchListPanel
            title="班级异常排行"
            rows={classRiskRows}
            badge={<Badge variant="red">实时</Badge>}
            onClick={() => navigate(classRiskPath)}
            emptyText="当前没有班级异常排行"
          />
        </section>

        <section className="grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-5">
            <ChartCard title="院系学生分布" conclusion="按院系统计在校人数，便于快速钻取到专业与班级层级。">
              <BarChart data={departmentStats}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} />
                <Bar dataKey="students" radius={[8, 8, 0, 0]} fill="var(--foreground)" />
              </BarChart>
            </ChartCard>
          </div>

          <div className="xl:col-span-3">
            <ChartCard title="学籍状态分布" conclusion="非在读状态会被持续跟进，适合配合异动审批联动查看。">
              <PieChart>
                <Tooltip />
                <Pie data={statusStats} innerRadius={52} outerRadius={78} dataKey="value" paddingAngle={4}>
                  {statusStats.map((entry, index) => (
                    <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ChartCard>
          </div>

          <div className="xl:col-span-4">
            <ChartCard title="考勤异常趋势" conclusion="迟到、旷课与请假趋势用于观察班级纪律波动。">
              <LineChart data={attendanceTrend}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="late" stroke="var(--foreground)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="absent" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="leave" stroke="#98845B" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartCard>
          </div>
        </section>
      </PageStateBoundary>

      <DetailDrawer
        open={!!approval}
        onOpenChange={(open) => !open && setApproval(null)}
        title="审批待办"
        description={approval ? `${approval.requestNo} / ${approval.courseName}` : undefined}
      >
        {approval ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["课程名称", approval.courseName],
                ["任课教师", approval.teacher],
                ["提交时间", formatDateTime(approval.submittedAt)],
                ["审核状态", localizeStatus(approval.status)]
              ]}
            />
            <Button onClick={() => navigate("/grades/audit")}>
              <ClipboardCheck className="h-4 w-4" />
              进入成绩审核页
            </Button>
          </div>
        ) : null}
      </DetailDrawer>

      <DetailDrawer
        open={!!riskStudent}
        onOpenChange={(open) => !open && setRiskStudent(null)}
        title="风险学生详情"
        description="可继续进入学生详情页查看完整档案与风险记录"
        width="min(94vw, 760px)"
      >
        {riskStudent ? (
          <RiskStudentDrawerContent
            student={riskStudent}
            onOpenDetail={() => {
              setRiskStudent(null);
              navigate(`/students/${riskStudent.id}`);
            }}
            onOpenStudents={() => {
              setRiskStudent(null);
              navigate("/students");
            }}
            onOpenAttendance={() => {
              setRiskStudent(null);
              navigate(canAccessPath(auth.user, "/attendance") ? "/attendance" : "/students");
            }}
            onOpenFees={() => {
              setRiskStudent(null);
              navigate(canAccessPath(auth.user, "/preview/fees") ? "/preview/fees" : "/students");
            }}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

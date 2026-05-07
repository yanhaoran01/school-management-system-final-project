import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Award,
  BriefcaseBusiness,
  Building2,
  Clock3,
  CreditCard,
  Download,
  Eye,
  LockKeyhole,
  MessageSquareText,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  SplitSquareVertical,
  Trash2,
  UserRoundCog,
  Wrench
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  ActionToolbar,
  ChartCard,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  FilterPanel,
  KeyValueGrid,
  MetricList,
  PageHeader,
  PageStateBoundary,
  PermissionTree,
  ScheduleGrid,
  StateSwitcher,
  StatusTag,
  SummaryCard
} from "@/components/domain/CoreComponents";
import type { Column, Course, PageMode, PermissionNode, Student, Teacher } from "@/types";
import {
  getDashboardAnalytics,
  getDrilldownAnalytics,
  getGradesAnalytics,
  getGraduationAnalytics,
  getGraduationReviews,
  getNotificationSummary,
  listNotifications,
  publishNotification,
  pushNotification,
  exportNotificationReads,
  getDailyModule,
  exportDailyModule,
  listStudents,
  listTeachers,
  listCourses,
  listGrades,
  listOrgClasses,
  listOrgDepartments,
  listOrgMajors,
  createRole,
  createUser,
  deleteRole,
  deleteUser,
  getUserAccessPreview,
  listPermissions,
  listRoles,
  listUsers,
  listAuditLogs,
  updateRole,
  updateRolePermissions,
  updateUser,
  type AuditLogRecord,
  type PermissionItem,
  type RoleItem,
  type SaveRolePayload,
  type SaveUserPayload,
  type UserAccessPreview,
  type UserItem,
  type NotificationItem,
  type NotificationPriorityCode,
  type DailyModuleKey,
  type GradeItem,
  type OrgClassItem,
  type OrgDepartmentItem,
  type OrgMajorItem
} from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import { useAuth } from "@/contexts/AuthContext";
import { formatDateTime, localizeStatus } from "@/lib/display";
import { cn } from "@/lib/utils";
import { runViewTransition } from "@/lib/view-transition";

const chartColors = ["#111111", "#D71920", "#6F6F68", "#B5B5AD"];
const PORTAL_NOTICE_ROLES = ["STUDENT", "PARENT"];
const STAFF_NOTICE_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN", "COLLEGE_ADMIN", "TEACHER", "COUNSELOR"];

function hasAnyRole(user: { roles: string[] } | null | undefined, roles: string[]) {
  return !!user?.roles.some((role) => roles.includes(role));
}

function isPortalNoticeViewer(user: { roles: string[] } | null | undefined) {
  return hasAnyRole(user, PORTAL_NOTICE_ROLES) && !hasAnyRole(user, STAFF_NOTICE_ROLES);
}

export function AnalyticsPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [drawer, setDrawer] = useState<string | null>(null);

  const dashboardReq = useRequest(() => getDashboardAnalytics(), []);
  const gradesReq = useRequest(() => getGradesAnalytics(), []);
  const graduationReq = useRequest(() => getGraduationAnalytics(), []);
  const drilldownReq = useRequest(() => getDrilldownAnalytics(drawer ?? "students"), [drawer]);

  const metrics = dashboardReq.data?.metrics;
  const departmentStats = dashboardReq.data?.departmentStats ?? [];
  const statusStats = dashboardReq.data?.statusStats ?? [];
  const attendanceTrend = dashboardReq.data?.attendanceTrend ?? [];
  const classRiskRows = dashboardReq.data?.classRiskRank ?? [];

  const gradeDistribution = useMemo(
    () => (gradesReq.data ?? []).map((item) => ({ range: item.range, value: item.value })),
    [gradesReq.data]
  );
  const graduationDistribution = useMemo(
    () => (graduationReq.data ?? []).map((item) => ({ status: item.status, value: item.value })),
    [graduationReq.data]
  );

  const displayState: PageMode =
    mode !== "default"
      ? mode
      : dashboardReq.loading || gradesReq.loading || graduationReq.loading
        ? "loading"
        : dashboardReq.error
          ? "failure"
          : "default";

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="数据分析"
        title="数据分析看板"
        description="已接入真实分析接口，支持学生结构、成绩、考勤与毕业趋势展示。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          <SummaryCard label="在校生数" value={metrics?.activeStudents ?? 0} />
          <SummaryCard label="毕业率" value={`${metrics?.graduationRate ?? 0}%`} />
          <SummaryCard label="就业率" value={`${metrics?.employmentRate ?? 0}%`} />
          <SummaryCard label="平均 GPA" value={metrics?.avgGpa ?? 0} />
          <SummaryCard label="出勤率" value={`${metrics?.attendanceRate ?? 0}%`} />
          <SummaryCard label="欠费率" value={`${((metrics?.feeDueStudents ?? 0) / Math.max(metrics?.activeStudents ?? 1, 1) * 100).toFixed(1)}%`} tone="red" />
          <SummaryCard label="学籍异常率" value={`${((metrics?.pendingChanges ?? 0) / Math.max(metrics?.activeStudents ?? 1, 1) * 100).toFixed(1)}%`} tone="red" />
        </section>
        <section className="grid gap-5 xl:grid-cols-12">
          <div className="xl:col-span-5">
            <ChartCard title="学生结构分析" conclusion="可按院系/专业/班级下钻。" onClick={() => setDrawer("students")}>
              <BarChart data={departmentStats}>
                <CartesianGrid stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="active" fill="#111111" radius={[4, 4, 0, 0]} />
                <Bar dataKey="abnormal" fill="#D71920" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>
          </div>
          <div className="xl:col-span-4">
            <ChartCard title="成绩分析" conclusion="异常成绩自动汇总，便于审核复核。" onClick={() => setDrawer("grades")}>
              <BarChart data={gradeDistribution}>
                <CartesianGrid stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {gradeDistribution.map((entry) => <Cell key={entry.range} fill={entry.range === "<60" ? "#D71920" : "#111111"} />)}
                </Bar>
              </BarChart>
            </ChartCard>
          </div>
          <div className="xl:col-span-3">
            <ChartCard title="学籍状态" conclusion="在读为主，异常状态可快速定位。">
              <PieChart>
                <Tooltip />
                <Pie data={statusStats} dataKey="value" innerRadius={56} outerRadius={82} paddingAngle={4}>
                  {statusStats.map((entry, index) => <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />)}
                </Pie>
              </PieChart>
            </ChartCard>
          </div>
          <div className="xl:col-span-5">
            <ChartCard title="考勤分析" conclusion="迟到、旷课趋势用于班级风险预警。" onClick={() => setDrawer("attendance")}>
              <LineChart data={attendanceTrend}>
                <CartesianGrid stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="late" stroke="#111111" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="absent" stroke="#D71920" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ChartCard>
          </div>
          <div className="xl:col-span-4">
            <ChartCard title="毕业分析" conclusion="毕业资格异常可从审核任务快速进入处理。" onClick={() => setDrawer("graduation")}>
              <BarChart data={graduationDistribution}>
                <CartesianGrid stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#111111" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>
          </div>
          <div className="nothing-card p-4 xl:col-span-3">
            <h3 className="mb-3 text-[15px] font-bold">毕业分布</h3>
            <div className="grid gap-2">
              {graduationDistribution.map((item) => (
                <div key={item.status} className="flex items-center justify-between rounded-[6px] border border-[#E5E5E0] p-2 text-[12px]">
                  <span>{item.status}</span>
                  <b className="font-mono-num">{item.value}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <MetricList title="异常排行列表" rows={classRiskRows.map((row) => ({ name: row.name, value: row.risk, meta: row.counselor }))} onClick={setDrawer} />
      </PageStateBoundary>
      <DetailDrawer open={!!drawer} onOpenChange={(open) => !open && setDrawer(null)} title="钻取明细" description={drawer ?? undefined}>
        <KeyValueGrid
          rows={[
            ["钻取主题", drawer],
            ["明细口径", "院系 / 专业 / 班级三级钻取"],
            ["返回条数", drilldownReq.data?.items.length ?? 0],
            ["建议动作", "导出名单并推送相关责任人处理"]
          ]}
        />
      </DetailDrawer>
    </div>
  );
}

interface GraduationRow {
  id: string;
  reviewId: string;
  batchName: string;
  name: string;
  department: string;
  major: string;
  className: string;
  credit: boolean;
  required: boolean;
  gpa: boolean;
  punishment: boolean;
  fee: boolean;
  dorm: boolean;
  library: boolean;
  internship: boolean;
  employment: boolean;
  status: string;
  updatedAt: string;
}

export function GraduationPage() {
  const auth = useAuth();
  const canExport = auth.user?.permissions.includes("exports.create") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [selected, setSelected] = useState<GraduationRow | null>(null);
  const [batch, setBatch] = useState("全部批次");
  const [keyword, setKeyword] = useState("");
  const reviewsReq = useRequest(() => getGraduationReviews(keyword || undefined), [keyword]);
  const graduationRows = (reviewsReq.data ?? []) as GraduationRow[];
  const batchOptions = useMemo(
    () => ["全部批次", ...Array.from(new Set(graduationRows.map((row) => row.batchName))).sort()],
    [graduationRows]
  );
  const filteredGraduationChecks = useMemo(
    () =>
      graduationRows.filter(
        (row) =>
          batch === "全部批次" ||
          row.batchName === batch
      ),
    [batch, graduationRows]
  );
  const exportAbnormal = () => {
    const abnormalRows = filteredGraduationChecks.filter(
      (row) => row.status === "ABNORMAL" || (["credit", "required", "gpa", "punishment", "fee", "dorm", "library", "internship", "employment"] as const).some((key) => !row[key])
    );
    downloadCsv("graduation-abnormal.csv", [
      ["学号", "姓名", "批次", "院系", "专业", "班级", "状态", "更新时间"],
      ...abnormalRows.map((row) => [
        row.id,
        row.name,
        row.batchName,
        row.department,
        row.major,
        row.className,
        localizeStatus(row.status),
        formatDateTime(row.updatedAt)
      ])
    ]);
    toast.success(`已导出 ${abnormalRows.length} 条异常名单`);
  };
  const columns: Column<GraduationRow>[] = [
    { key: "id", header: "学号", render: (row) => <span className="font-mono-num">{row.id}</span> },
    { key: "name", header: "姓名", render: (row) => row.name },
    { key: "department", header: "院系", render: (row) => row.department },
    { key: "major", header: "专业", render: (row) => row.major },
    { key: "className", header: "班级", render: (row) => row.className },
    ...(["credit", "required", "gpa", "punishment", "fee", "dorm", "library", "internship", "employment"] as const).map((key) => ({
      key,
      header:
        {
          credit: "学分达标",
          required: "必修通过",
          gpa: "GPA 达标",
          punishment: "处分状态",
          fee: "欠费状态",
          dorm: "宿舍状态",
          library: "图书归还",
          internship: "实习报告",
          employment: "就业登记"
        }[key],
      render: (row: GraduationRow) => <StatusTag value={row[key] ? "通过" : "异常"} />
    })),
    { key: "status", header: "总审核状态", render: (row) => <StatusTag value={row.status} /> },
    { key: "updatedAt", header: "更新时间", render: (row) => formatDateTime(row.updatedAt) },
    {
      key: "action",
      header: "操作",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setSelected(row)}>
          详情
        </Button>
      )
    }
  ];
  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="毕业离校"
        title="毕业资格审核"
        description="毕业资格审核表、汇总数字和异常导出均来自后端毕业审核数据。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={mode !== "default" ? mode : reviewsReq.loading ? "loading" : reviewsReq.error ? "failure" : filteredGraduationChecks.length ? "default" : "empty"}>
        <FilterPanel title="毕业批次">
          <Select
            value={batch}
            onChange={setBatch}
            aria-label="毕业批次"
            options={batchOptions.map((label) => ({ label, value: label }))}
          />
          <Input placeholder="学号 / 姓名 / 专业" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </FilterPanel>
        <section className="grid gap-3 md:grid-cols-5">
          <SummaryCard label="总人数" value={filteredGraduationChecks.length} />
          <SummaryCard label="符合毕业资格" value={filteredGraduationChecks.filter((row) => row.status === "QUALIFIED").length} />
          <SummaryCard label="异常人数" value={filteredGraduationChecks.filter((row) => row.status === "ABNORMAL").length} tone="red" />
          <SummaryCard label="待复核" value={filteredGraduationChecks.filter((row) => row.status === "PENDING_REVIEW").length} />
          <SummaryCard label="已确认" value={filteredGraduationChecks.filter((row) => row.status === "QUALIFIED").length} />
        </section>
        <ActionToolbar>
          <div className="flex gap-2">
            {canExport ? (
            <Button variant="secondary" onClick={exportAbnormal}>
              <Download className="h-4 w-4" />
              导出异常名单
            </Button>
            ) : null}
          </div>
          <span className="text-[12px] font-semibold text-[#6F6F68]">点击异常条件查看详情</span>
        </ActionToolbar>
        <DataTable data={filteredGraduationChecks} columns={columns} title="毕业资格审核表" onRowClick={setSelected} />
      </PageStateBoundary>
      <DetailDrawer open={!!selected} onOpenChange={(open) => !open && setSelected(null)} title="异常条件详情" description={selected?.name}>
        {selected ? (
          <KeyValueGrid
            rows={Object.entries(selected)
              .filter(([, value]) => typeof value === "boolean" && !value)
              .map(([key]) => [key, "未通过，需要提交补充材料或人工复核"])}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

interface UserFormState {
  email: string;
  name: string;
  password: string;
  isActive: string;
  roleId: string;
  departmentId: string;
  classId: string;
  teacherId: string;
  studentId: string;
  parentStudentId: string;
}

const USER_EMPTY_SELECT = "__none__";
const USER_PORTAL_ROLE_CODES = ["STUDENT", "PARENT"];
const USER_STAFF_ROLE_CODES = ["TEACHER", "COUNSELOR"];

interface UserIdentityOptions {
  students: Student[];
  teachers: Teacher[];
  departments: OrgDepartmentItem[];
  classes: OrgClassItem[];
}

function roleLabel(role?: RoleItem) {
  return role ? `${role.name} / ${role.code}` : "--";
}

function selectValue(value: string | null | undefined) {
  return value || USER_EMPTY_SELECT;
}

function valueOrNull(value: string | null | undefined) {
  return value && value !== USER_EMPTY_SELECT ? value : null;
}

function studentRecordId(student: Student) {
  return student.uuid ?? student.id;
}

function studentOptionLabel(student: Student) {
  return `${student.name} / ${student.studentNo ?? student.id} / ${student.className}`;
}

function teacherOptionLabel(teacher: Teacher) {
  return `${teacher.name} / ${teacher.employeeNo} / ${teacher.department}`;
}

function buildUserForm(user: UserItem | null | undefined, roles: RoleItem[]): UserFormState {
  return {
    email: user?.email ?? "",
    name: user?.name ?? "",
    password: "",
    isActive: user?.isActive === false ? "false" : "true",
    roleId: user?.roles[0]?.id ?? roles[0]?.id ?? "",
    departmentId: user?.departmentId ?? "",
    classId: user?.classId ?? "",
    teacherId: user?.teacherId ?? "",
    studentId: user?.studentId ?? "",
    parentStudentId: user?.parentStudentId ?? ""
  };
}

function userBindingSummary(user: UserItem) {
  const roleCodes = user.roles.map((role) => role.code);
  if (roleCodes.includes("STUDENT")) {
    return user.student ? `${user.student.name} / ${user.student.studentNo}` : "学生档案未绑定";
  }
  if (roleCodes.includes("PARENT")) {
    return user.parentStudent ? `${user.parentStudent.name} / ${user.parentStudent.studentNo}` : "家长绑定学生缺失";
  }
  if (roleCodes.includes("COUNSELOR")) {
    const teacher = user.teacher ? `${user.teacher.name} / ${user.teacher.employeeNo}` : "教师档案未绑定";
    const className = user.class ? user.class.name : "负责班级未绑定";
    return `${teacher}，${className}`;
  }
  if (roleCodes.includes("TEACHER")) {
    return user.teacher ? `${user.teacher.name} / ${user.teacher.employeeNo}` : "教师档案未绑定";
  }
  if (roleCodes.includes("COLLEGE_ADMIN")) {
    return user.department ? `${user.department.name} / ${user.department.code}` : "院系未绑定";
  }
  return "系统账号";
}

function UserForm({
  user,
  roles,
  identities,
  submitLabel,
  onSubmit
}: {
  user?: UserItem | null;
  roles: RoleItem[];
  identities: UserIdentityOptions;
  submitLabel: string;
  onSubmit: (payload: SaveUserPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<UserFormState>(() => buildUserForm(user, roles));
  const [saving, setSaving] = useState(false);
  const selectedRole = roles.find((role) => role.id === form.roleId);
  const roleCode = selectedRole?.code ?? "";
  const selectedTeacher = identities.teachers.find((teacher) => teacher.id === form.teacherId);
  const selectedStudent = identities.students.find((student) => studentRecordId(student) === form.studentId);
  const selectedParentStudent = identities.students.find((student) => studentRecordId(student) === form.parentStudentId);
  const filteredClasses = selectedTeacher
    ? identities.classes.filter((item) => item.departmentId === selectedTeacher.departmentId)
    : identities.classes;
  const needsStudent = roleCode === "STUDENT";
  const needsParentStudent = roleCode === "PARENT";
  const needsTeacher = USER_STAFF_ROLE_CODES.includes(roleCode);
  const needsClass = roleCode === "COUNSELOR";
  const needsDepartment = roleCode === "COLLEGE_ADMIN";

  useEffect(() => {
    setForm(buildUserForm(user, roles));
  }, [roles, user]);

  const patchForm = (patch: Partial<UserFormState>) => setForm((value) => ({ ...value, ...patch }));
  const onRoleChange = (roleId: string) => {
    setForm((value) => ({
      ...value,
      roleId,
      departmentId: "",
      classId: "",
      teacherId: "",
      studentId: "",
      parentStudentId: ""
    }));
  };

  const submit = async () => {
    const trimmedPassword = form.password.trim();
    const payload: SaveUserPayload = {
      email: form.email.trim(),
      name: form.name.trim(),
      isActive: form.isActive === "true",
      roleIds: form.roleId ? [form.roleId] : [],
      departmentId: null,
      classId: null,
      teacherId: null,
      studentId: null,
      parentStudentId: null
    };
    if (!user || trimmedPassword) payload.password = trimmedPassword;

    if (roleCode === "STUDENT") {
      payload.studentId = valueOrNull(form.studentId);
    } else if (roleCode === "PARENT") {
      payload.parentStudentId = valueOrNull(form.parentStudentId);
    } else if (roleCode === "TEACHER") {
      payload.teacherId = valueOrNull(form.teacherId);
    } else if (roleCode === "COUNSELOR") {
      payload.teacherId = valueOrNull(form.teacherId);
      payload.classId = valueOrNull(form.classId);
    } else if (roleCode === "COLLEGE_ADMIN") {
      payload.departmentId = valueOrNull(form.departmentId);
    }

    if (!payload.email || !payload.name || !form.roleId) {
      toast.error("请补全邮箱、姓名和角色");
      return;
    }
    if (!user && (!payload.password || payload.password.length < 8)) {
      toast.error("新增用户需要设置至少 8 位密码");
      return;
    }
    if (trimmedPassword && trimmedPassword.length < 8) {
      toast.error("密码至少需要 8 位");
      return;
    }
    if (needsStudent && !payload.studentId) {
      toast.error("学生账号必须绑定学生档案");
      return;
    }
    if (needsParentStudent && !payload.parentStudentId) {
      toast.error("家长账号必须绑定学生档案");
      return;
    }
    if (needsTeacher && !payload.teacherId) {
      toast.error("教师或辅导员账号必须绑定教师档案");
      return;
    }
    if (needsClass && !payload.classId) {
      toast.error("辅导员账号必须绑定负责班级");
      return;
    }
    if (needsDepartment && !payload.departmentId) {
      toast.error("院系管理员账号必须绑定院系");
      return;
    }

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4">
      <section className="grid gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">账号基础</p>
          <h3 className="mt-1 text-[15px] font-black text-[#111111]">登录身份与账号状态</h3>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input value={form.email} onChange={(event) => patchForm({ email: event.target.value })} placeholder="邮箱" />
          <Input value={form.name} onChange={(event) => patchForm({ name: event.target.value })} placeholder="姓名" />
          <Input
            value={form.password}
            onChange={(event) => patchForm({ password: event.target.value })}
            placeholder={user ? "新密码，留空不修改" : "初始密码"}
            type="password"
          />
          <Select
            value={form.roleId}
            onChange={onRoleChange}
            aria-label="角色"
            options={roles.map((role) => ({ value: role.id, label: roleLabel(role) }))}
          />
          <Select
            value={form.isActive}
            onChange={(value) => patchForm({ isActive: value })}
            aria-label="账号状态"
            options={[
              { value: "true", label: "启用" },
              { value: "false", label: "停用" }
            ]}
          />
        </div>
      </section>

      <section className="grid gap-3 rounded-[8px] border border-[#E5E5E0] bg-white p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-[#D71920]">身份绑定</p>
            <h3 className="mt-1 text-[15px] font-black text-[#111111]">{roleLabel(selectedRole)}</h3>
            <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">
              学生、家长、教师、辅导员和院系管理员必须绑定对应业务档案，登录后才会进入正确的数据范围。
            </p>
          </div>
          <StatusTag value={USER_PORTAL_ROLE_CODES.includes(roleCode) ? "业务门户" : USER_STAFF_ROLE_CODES.includes(roleCode) ? "教职工" : "后台账号"} />
        </div>

        <div className={cn("grid gap-2", (needsStudent || needsParentStudent || needsTeacher || needsClass || needsDepartment) && "sm:grid-cols-2")}>
          {needsStudent ? (
            <Select
              value={selectValue(form.studentId)}
              onChange={(value) => {
                const nextStudent = identities.students.find((student) => studentRecordId(student) === value);
                patchForm({
                  studentId: valueOrNull(value) ?? "",
                  departmentId: nextStudent?.departmentId ?? "",
                  classId: nextStudent?.classId ?? ""
                });
              }}
              aria-label="绑定学生档案"
              options={[
                { value: USER_EMPTY_SELECT, label: "请选择学生档案" },
                ...identities.students.map((student) => ({ value: studentRecordId(student), label: studentOptionLabel(student) }))
              ]}
            />
          ) : null}

          {needsParentStudent ? (
            <Select
              value={selectValue(form.parentStudentId)}
              onChange={(value) => {
                const nextStudent = identities.students.find((student) => studentRecordId(student) === value);
                patchForm({
                  parentStudentId: valueOrNull(value) ?? "",
                  departmentId: nextStudent?.departmentId ?? "",
                  classId: nextStudent?.classId ?? ""
                });
              }}
              aria-label="家长绑定学生"
              options={[
                { value: USER_EMPTY_SELECT, label: "请选择绑定学生" },
                ...identities.students.map((student) => ({ value: studentRecordId(student), label: studentOptionLabel(student) }))
              ]}
            />
          ) : null}

          {needsTeacher ? (
            <Select
              value={selectValue(form.teacherId)}
              onChange={(value) => {
                const nextTeacher = identities.teachers.find((teacher) => teacher.id === value);
                patchForm({
                  teacherId: valueOrNull(value) ?? "",
                  departmentId: nextTeacher?.departmentId ?? "",
                  classId: ""
                });
              }}
              aria-label="绑定教师档案"
              options={[
                { value: USER_EMPTY_SELECT, label: "请选择教师档案" },
                ...identities.teachers.map((teacher) => ({ value: teacher.id, label: teacherOptionLabel(teacher) }))
              ]}
            />
          ) : null}

          {needsClass ? (
            <Select
              value={selectValue(form.classId)}
              onChange={(value) => {
                const nextClass = identities.classes.find((item) => item.id === value);
                patchForm({
                  classId: valueOrNull(value) ?? "",
                  departmentId: nextClass?.departmentId ?? form.departmentId
                });
              }}
              aria-label="负责班级"
              options={[
                { value: USER_EMPTY_SELECT, label: "请选择负责班级" },
                ...filteredClasses.map((item) => ({ value: item.id, label: `${item.name} / ${item.departmentName}` }))
              ]}
            />
          ) : null}

          {needsDepartment ? (
            <Select
              value={selectValue(form.departmentId)}
              onChange={(value) => patchForm({ departmentId: valueOrNull(value) ?? "" })}
              aria-label="绑定院系"
              options={[
                { value: USER_EMPTY_SELECT, label: "请选择院系" },
                ...identities.departments.map((item) => ({ value: item.id, label: `${item.name} / ${item.code}` }))
              ]}
            />
          ) : null}

          {!needsStudent && !needsParentStudent && !needsTeacher && !needsClass && !needsDepartment ? (
            <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] leading-5 text-[#6F6F68]">
              该角色不需要绑定具体学生或教师档案；登录后按角色权限进入后台工作台。
            </div>
          ) : null}
        </div>

        {(selectedStudent || selectedParentStudent || selectedTeacher || form.departmentId || form.classId) ? (
          <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] leading-5 text-[#6F6F68]">
            <b className="text-[#111111]">当前绑定：</b>
            {selectedStudent ? studentOptionLabel(selectedStudent) : null}
            {selectedParentStudent ? studentOptionLabel(selectedParentStudent) : null}
            {selectedTeacher ? teacherOptionLabel(selectedTeacher) : null}
            {!selectedStudent && !selectedParentStudent && !selectedTeacher
              ? identities.departments.find((item) => item.id === form.departmentId)?.name ?? identities.classes.find((item) => item.id === form.classId)?.name ?? "已选择"
              : null}
          </div>
        ) : null}
      </section>
      <Button onClick={() => void submit()} disabled={saving}>
        <Save className="h-4 w-4" />
        {saving ? "保存中..." : submitLabel}
      </Button>
    </div>
  );
}

export function UserManagementPage() {
  const auth = useAuth();
  const canCreate = auth.user?.permissions.includes("users.create") ?? false;
  const canUpdate = auth.user?.permissions.includes("users.update") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<UserItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserItem | null>(null);

  const usersReq = useRequest(async () => (await listUsers({ page: 1, pageSize: 100, q: keyword || undefined })).items, [keyword]);
  const rolesReq = useRequest(async () => (await listRoles({ page: 1, pageSize: 100 })).items, []);
  const identityReq = useRequest<UserIdentityOptions>(
    async () => {
      const [studentsPayload, teachersPayload, departmentsPayload, classesPayload] = await Promise.all([
        listStudents({ page: 1, pageSize: 200 }),
        listTeachers({ page: 1, pageSize: 200 }),
        listOrgDepartments({ page: 1, pageSize: 200 }),
        listOrgClasses({ page: 1, pageSize: 200 })
      ]);
      return {
        students: studentsPayload.items,
        teachers: teachersPayload.items,
        departments: departmentsPayload.items,
        classes: classesPayload.items
      };
    },
    []
  );

  const users = usersReq.data ?? [];
  const roles = rolesReq.data ?? [];
  const identities = identityReq.data ?? { students: [], teachers: [], departments: [], classes: [] };
  const activeUsers = users.filter((user) => user.isActive).length;
  const portalUsers = users.filter((user) => user.roles.some((role) => USER_PORTAL_ROLE_CODES.includes(role.code))).length;
  const boundUsers = users.filter((user) => user.studentId || user.parentStudentId || user.teacherId || user.departmentId || user.classId).length;
  const displayState: PageMode =
    mode !== "default"
      ? mode
      : usersReq.loading || rolesReq.loading || identityReq.loading
        ? "loading"
        : usersReq.error || rolesReq.error || identityReq.error
          ? "failure"
          : users.length === 0
            ? "empty"
            : "default";

  const saveNewUser = async (payload: SaveUserPayload) => {
    await createUser(payload);
    toast.success("新增用户已保存");
    setCreateOpen(false);
    await usersReq.reload();
  };

  const saveUserEdit = async (payload: SaveUserPayload) => {
    if (!editUser) return;
    const updated = await updateUser(editUser.id, payload);
    toast.success("用户信息已修改");
    setEditUser(null);
    setSelected((current) => (current?.id === updated.id ? { ...current, ...updated } : current));
    await usersReq.reload();
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await deleteUser(deleteTarget.id);
      toast.success(`已删除用户 ${deleteTarget.name}`);
      setDeleteTarget(null);
      setSelected(null);
      await usersReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const columns: Column<UserItem>[] = [
    { key: "email", header: "邮箱", render: (row) => <span className="font-mono-num">{row.email}</span> },
    { key: "name", header: "姓名", render: (row) => <b>{row.name}</b> },
    { key: "roles", header: "角色", render: (row) => row.roles.map((role) => role.name).join(" / ") || "--" },
    { key: "binding", header: "业务绑定", render: (row) => <span className="text-[12px] font-semibold text-[#6F6F68]">{userBindingSummary(row)}</span> },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.isActive ? "启用" : "停用"} /> },
    { key: "lastLoginAt", header: "最近登录", render: (row) => (row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString("zh-CN", { hour12: false }) : "--") },
    {
      key: "actions",
      header: "操作",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setSelected(row)}>
            详情
          </Button>
          {canUpdate ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setEditUser(row)}>
                编辑
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setDeleteTarget(row)} disabled={row.id === auth.user?.id}>
                删除
              </Button>
            </>
          ) : null}
        </div>
      )
    }
  ];

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="系统管理"
        title="用户管理"
        description="按账号类型绑定学生、家长、教师、辅导员或院系身份，确保登录后进入正确门户和数据范围。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4">
          <SummaryCard label="用户总数" value={users.length} icon={<UserRoundCog className="h-4 w-4" />} />
          <SummaryCard label="启用账号" value={activeUsers} />
          <SummaryCard label="门户账号" value={portalUsers} icon={<SplitSquareVertical className="h-4 w-4" />} />
          <SummaryCard label="已绑定身份" value={boundUsers} tone={boundUsers < users.length ? "red" : undefined} />
        </section>
        <FilterPanel>
          <Input placeholder="邮箱 / 姓名" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </FilterPanel>
        <ActionToolbar>
          <div className="flex flex-wrap gap-2">
            {canCreate ? (
              <Button size="sm" onClick={() => setCreateOpen(true)} disabled={rolesReq.loading || identityReq.loading}>
                <Plus className="h-4 w-4" />
                新增用户
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => void usersReq.reload()}>
              刷新列表
            </Button>
          </div>
          <span className="text-[12px] font-semibold text-[#6F6F68]">当前显示 {users.length} 个用户</span>
        </ActionToolbar>
        <DataTable data={users} columns={columns} title="用户主表" pageSize={10} onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer open={!!selected} onOpenChange={(open) => !open && setSelected(null)} title="用户详情" description={selected?.email}>
        {selected ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["邮箱", selected.email],
                ["姓名", selected.name],
                ["状态", selected.isActive ? "启用" : "停用"],
                ["角色", selected.roles.map((role) => role.name).join(" / ") || "--"],
                ["业务绑定", userBindingSummary(selected)],
                ["绑定院系", selected.department ? `${selected.department.name} / ${selected.department.code}` : "--"],
                ["绑定班级", selected.class ? `${selected.class.name} / ${selected.class.code}` : "--"],
                ["最近登录", selected.lastLoginAt ? new Date(selected.lastLoginAt).toLocaleString("zh-CN", { hour12: false }) : "--"]
              ]}
            />
            {canUpdate ? (
              <ActionToolbar>
                <div className="flex gap-2">
                  <Button onClick={() => setEditUser(selected)}>
                    <Pencil className="h-4 w-4" />
                    编辑用户
                  </Button>
                  <Button variant="destructive" onClick={() => setDeleteTarget(selected)} disabled={selected.id === auth.user?.id}>
                    <Trash2 className="h-4 w-4" />
                    删除用户
                  </Button>
                </div>
              </ActionToolbar>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>
      <DetailDrawer open={createOpen} onOpenChange={setCreateOpen} title="新增用户" description="保存后写入用户主库" width="min(92vw, 680px)">
        <UserForm roles={roles} identities={identities} submitLabel="保存用户" onSubmit={saveNewUser} />
      </DetailDrawer>
      <DetailDrawer
        open={!!editUser}
        onOpenChange={(open) => !open && setEditUser(null)}
        title="编辑用户"
        description={editUser ? `${editUser.name} / ${editUser.email}` : undefined}
        width="min(92vw, 680px)"
      >
        <UserForm user={editUser} roles={roles} identities={identities} submitLabel="保存修改" onSubmit={saveUserEdit} />
      </DetailDrawer>
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="确认删除用户"
        description={deleteTarget ? `将删除 ${deleteTarget.name}（${deleteTarget.email}），并使其登录会话失效。` : ""}
        confirmText="确认删除"
        onConfirm={() => void confirmDeleteUser()}
        danger
      />
    </div>
  );
}

function buildPermissionTree(permissions: PermissionItem[]): PermissionNode[] {
  const grouped = permissions.reduce<Record<string, PermissionItem[]>>((acc, permission) => {
    const key = permission.module || "common";
    if (!acc[key]) acc[key] = [];
    acc[key].push(permission);
    return acc;
  }, {});

  return Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, items]) => ({
      id: module,
      label: module,
      children: items.map((item) => ({
        id: item.id,
        label: `${item.code} / ${item.name}`,
        highRisk: item.riskLevel >= 3
      }))
    }));
}

interface RoleFormState {
  code: string;
  name: string;
  description: string;
}

function buildRoleForm(role?: RoleItem | null): RoleFormState {
  return {
    code: role?.code ?? "",
    name: role?.name ?? "",
    description: role?.description ?? ""
  };
}

function RoleForm({
  role,
  submitLabel,
  onSubmit
}: {
  role?: RoleItem | null;
  submitLabel: string;
  onSubmit: (payload: SaveRolePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<RoleFormState>(() => buildRoleForm(role));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildRoleForm(role));
  }, [role]);

  const patchForm = (patch: Partial<RoleFormState>) => setForm((value) => ({ ...value, ...patch }));

  const submit = async () => {
    const payload: SaveRolePayload = {
      code: role ? undefined : form.code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || undefined
    };
    if (!payload.name || (!role && !payload.code)) {
      toast.error("请补全角色编码和名称");
      return;
    }

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={form.code} onChange={(event) => patchForm({ code: event.target.value })} placeholder="角色编码" disabled={!!role} />
        <Input value={form.name} onChange={(event) => patchForm({ name: event.target.value })} placeholder="角色名称" />
      </div>
      <Input value={form.description} onChange={(event) => patchForm({ description: event.target.value })} placeholder="角色说明" />
      <Button onClick={() => void submit()} disabled={saving}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function PermissionPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [activeRoleId, setActiveRoleId] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [editRole, setEditRole] = useState<RoleItem | null>(null);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<RoleItem | null>(null);

  const rolesReq = useRequest(async () => (await listRoles({ page: 1, pageSize: 100 })).items, []);
  const permissionsReq = useRequest(async () => (await listPermissions({ page: 1, pageSize: 100 })).items, []);

  const roles = useMemo(() => rolesReq.data ?? [], [rolesReq.data]);
  const permissions = useMemo(() => permissionsReq.data ?? [], [permissionsReq.data]);
  const permissionTree = useMemo(() => buildPermissionTree(permissions), [permissions]);

  const activeRole: RoleItem | null = useMemo(() => {
    if (!roles.length) return null;
    if (!activeRoleId) return roles[0];
    return roles.find((role) => role.id === activeRoleId) ?? roles[0];
  }, [activeRoleId, roles]);

  useEffect(() => {
    if (activeRole) {
      setChecked(activeRole.permissions.map((item) => item.id));
    }
  }, [activeRole]);

  const highRisk = useMemo(() => {
    const index = new Map(permissions.map((item) => [item.id, item]));
    return checked
      .map((id) => index.get(id))
      .filter((item): item is PermissionItem => Boolean(item) && (item?.riskLevel ?? 0) >= 3);
  }, [checked, permissions]);

  const displayState: PageMode =
    mode !== "default"
      ? mode
      : rolesReq.loading || permissionsReq.loading
        ? "loading"
        : rolesReq.error || permissionsReq.error
          ? "failure"
          : "default";

  const onSave = async () => {
    if (!activeRole) return;
    try {
      await updateRolePermissions(activeRole.id, checked);
      toast.success("权限变更已保存");
      await rolesReq.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败";
      toast.error(message);
    }
  };

  const saveNewRole = async (payload: SaveRolePayload) => {
    await createRole({ ...payload, permissionIds: checked });
    toast.success("新增角色已保存");
    setCreateRoleOpen(false);
    await rolesReq.reload();
  };

  const saveRoleEdit = async (payload: SaveRolePayload) => {
    if (!editRole) return;
    await updateRole(editRole.id, payload);
    toast.success("角色信息已修改");
    setEditRole(null);
    await rolesReq.reload();
  };

  const confirmDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    try {
      await deleteRole(deleteRoleTarget.id);
      toast.success(`已删除角色 ${deleteRoleTarget.name}`);
      setDeleteRoleTarget(null);
      if (activeRoleId === deleteRoleTarget.id) {
        setActiveRoleId(null);
        setChecked([]);
      }
      await rolesReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="权限管理"
        title="权限管理"
        description="已接入角色与权限真实接口，支持实时预览和高危权限二次确认。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)_380px]">
          <aside className="nothing-card h-fit p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="text-[15px] font-bold">角色列表</h3>
              <Button size="sm" onClick={() => setCreateRoleOpen(true)}>
                <Plus className="h-4 w-4" />
                新增
              </Button>
            </div>
            <div className="grid gap-2">
              {roles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    setActiveRoleId(role.id);
                    setChecked(role.permissions.map((item) => item.id));
                  }}
                  className={`rounded-[7px] border p-3 text-left transition ${
                    activeRole?.id === role.id
                      ? "border-[#111111] bg-[#111111] text-white"
                      : "border-[#E5E5E0] bg-white hover:bg-[#F4F4F0]"
                  }`}
                >
                  <b className="block text-[13px]">{role.name}</b>
                  <span className={activeRole?.id === role.id ? "text-[11px] text-white/70" : "text-[11px] text-[#6F6F68]"}>
                    {role.code}
                  </span>
                </button>
              ))}
            </div>
          </aside>
          <section className="nothing-card permissions-workbench p-4">
            <Tabs defaultValue="菜单权限">
              <TabsList className="permissions-tabs">
                {["菜单权限", "按钮权限", "数据权限", "字段权限", "导出权限", "审批权限"].map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {tab}
                  </TabsTrigger>
                ))}
              </TabsList>
              {["菜单权限", "按钮权限", "数据权限", "字段权限", "导出权限", "审批权限"].map((tab) => (
                <TabsContent key={tab} value={tab}>
                  <PermissionTree nodes={permissionTree} checked={checked} onChange={setChecked} />
                </TabsContent>
              ))}
            </Tabs>
            <ActionToolbar>
              <span className="text-[12px] text-[#6F6F68]">已选择 {checked.length} 个权限节点</span>
              <Button onClick={() => setConfirm(true)}>
                <Save className="h-4 w-4" />
                保存权限
              </Button>
            </ActionToolbar>
          </section>
          <aside className="nothing-card permissions-preview h-fit p-4">
            <div className="mb-3 flex items-center gap-2">
              <LockKeyhole className="h-4 w-4 text-[#D71920]" />
              <h3 className="text-[15px] font-bold">权限预览</h3>
            </div>
            <KeyValueGrid
              rows={[
                ["角色", activeRole?.name ?? "--"],
                ["角色编码", activeRole?.code ?? "--"],
                ["说明", activeRole?.description ?? "--"],
                ["权限数量", checked.length],
                [
                  "高危权限",
                  highRisk.length ? (
                    <div className="grid max-h-44 gap-1.5 overflow-y-auto pr-1 scrollbar-thin">
                      {highRisk.map((item) => (
                        <div key={item.id} className="permission-risk-item rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-2.5 py-2">
                          <div className="text-[12px] font-bold text-[var(--foreground)]">{item.name}</div>
                          <div className="mt-0.5 font-mono-num text-[10px] leading-4 text-[var(--muted)]">{item.code}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    "无"
                  )
                ]
              ]}
            />
            {activeRole ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditRole(activeRole)}>
                  <Pencil className="h-4 w-4" />
                  编辑角色
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteRoleTarget(activeRole)}
                  disabled={activeRole.isSystem}
                >
                  <Trash2 className="h-4 w-4" />
                  删除角色
                </Button>
              </div>
            ) : null}
          </aside>
        </div>
      </PageStateBoundary>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={highRisk.length ? "高危权限二次确认" : "保存权限变更"}
        description={`将为 ${activeRole?.name ?? "当前角色"} 保存 ${checked.length} 个权限节点，新增高危权限 ${highRisk.length} 个。`}
        confirmText="确认保存"
        danger={highRisk.length > 0}
        onConfirm={() => void onSave()}
      />
      <DetailDrawer open={createRoleOpen} onOpenChange={setCreateRoleOpen} title="新增角色" description="保存后写入角色主库">
        <RoleForm submitLabel="保存角色" onSubmit={saveNewRole} />
      </DetailDrawer>
      <DetailDrawer
        open={!!editRole}
        onOpenChange={(open) => !open && setEditRole(null)}
        title="编辑角色"
        description={editRole ? `${editRole.code} / ${editRole.name}` : undefined}
      >
        <RoleForm role={editRole} submitLabel="保存修改" onSubmit={saveRoleEdit} />
      </DetailDrawer>
      <ConfirmDialog
        open={!!deleteRoleTarget}
        onOpenChange={(open) => !open && setDeleteRoleTarget(null)}
        title="确认删除角色"
        description={deleteRoleTarget ? `将删除 ${deleteRoleTarget.name}，并同步移除该角色的用户关联和权限关联。` : ""}
        confirmText="确认删除"
        danger
        onConfirm={() => void confirmDeleteRole()}
      />
    </div>
  );
}

interface DailyRecord {
  id: string;
  title: string;
  owner: string;
  target: string;
  status: string;
  amount?: string;
  updatedAt: string;
  note: string;
}

interface DailyModuleConfig {
  eyebrow: string;
  title: string;
  description: string;
  icon: ReactNode;
  rows: DailyRecord[];
  summaries: Array<{ label: string; value: string | number; tone?: "black" | "red" | "muted"; icon?: ReactNode }>;
  actions: string[];
  metricTitle: string;
}

const dailyModuleConfigs: Record<string, DailyModuleConfig> = {
  rewards: {
    eyebrow: "日常管理",
    title: "奖惩管理",
    description: "面向辅导员与学院管理员维护学生奖励、处分、撤销与证明材料状态。",
    icon: <Award className="h-4 w-4" />,
    summaries: [
      { label: "奖励记录", value: 42, icon: <Award className="h-4 w-4" /> },
      { label: "处分记录", value: 8, tone: "red", icon: <ShieldAlert className="h-4 w-4" /> },
      { label: "待复核", value: 6, icon: <SplitSquareVertical className="h-4 w-4" /> },
      { label: "已归档", value: 38, icon: <Save className="h-4 w-4" /> }
    ],
    actions: ["新增奖惩", "批量导入", "导出公示名单"],
    metricTitle: "奖惩类型分布",
    rows: [
      { id: "RP202604001", title: "校级优秀学生干部", owner: "魏承安", target: "英语2023级1班", status: "待复核", updatedAt: "2026-04-25 10:30", note: "材料齐全，等待学院确认" },
      { id: "RP202604002", title: "学业警示谈话记录", owner: "叶听澜", target: "法语2023级1班", status: "处理中", updatedAt: "2026-04-24 16:20", note: "需补充谈话纪要" },
      { id: "RP202604003", title: "融媒体作品一等奖", owner: "余思齐", target: "网络与新媒体2023级1班", status: "已通过", updatedAt: "2026-04-23 09:12", note: "已同步综测加分" }
    ]
  },
  dorms: {
    eyebrow: "日常管理",
    title: "宿舍管理",
    description: "集中处理住宿信息、调宿申请、维修工单与离校退宿核验。",
    icon: <Building2 className="h-4 w-4" />,
    summaries: [
      { label: "住宿学生", value: 1268, icon: <Building2 className="h-4 w-4" /> },
      { label: "待调宿", value: 14, tone: "red", icon: <SplitSquareVertical className="h-4 w-4" /> },
      { label: "维修工单", value: 27, icon: <Wrench className="h-4 w-4" /> },
      { label: "空余床位", value: 96, icon: <UserRoundCog className="h-4 w-4" /> }
    ],
    actions: ["分配宿舍", "调宿审核", "维修派单"],
    metricTitle: "宿舍楼栋状态",
    rows: [
      { id: "DM202604001", title: "兰苑门锁维修", owner: "后勤服务中心", target: "兰苑-301-1床", status: "处理中", updatedAt: "2026-04-26 11:05", note: "学生端已提交报修" },
      { id: "DM202604002", title: "松苑调宿申请", owner: "辅导员：许嘉言", target: "松苑-404-2床", status: "待复核", updatedAt: "2026-04-25 14:40", note: "需确认空床位" },
      { id: "DM202604003", title: "毕业退宿材料核验", owner: "宿管：梁秋宜", target: "松苑-407-3床", status: "已通过", updatedAt: "2026-04-24 15:26", note: "已同步离校审核" }
    ]
  },
  fees: {
    eyebrow: "日常管理",
    title: "费用管理",
    description: "管理学费、住宿费、教材费等待缴项目，并同步学生端与家长端缴费入口。",
    icon: <CreditCard className="h-4 w-4" />,
    summaries: [
      { label: "待缴人数", value: 63, tone: "red", icon: <ReceiptText className="h-4 w-4" /> },
      { label: "待缴金额", value: "18.6万", tone: "red", icon: <CreditCard className="h-4 w-4" /> },
      { label: "今日到账", value: "6.8万", icon: <Save className="h-4 w-4" /> },
      { label: "票据待开", value: 21, icon: <Download className="h-4 w-4" /> }
    ],
    actions: ["生成账单", "发送缴费提醒", "导出欠费名单"],
    metricTitle: "费用项目分布",
    rows: [
      { id: "FEE202604001", title: "2025-2026 春季学费", owner: "财务中心", target: "方若棠", status: "待缴费", amount: "3200 元", updatedAt: "2026-04-26 09:30", note: "已推送学生端与家长端" },
      { id: "FEE202604002", title: "住宿费补缴", owner: "财务中心", target: "杜明珩", status: "待缴费", amount: "1200 元", updatedAt: "2026-04-25 13:18", note: "关联宿舍退补差额" },
      { id: "FEE202604003", title: "教材费结算", owner: "教务处", target: "翻译2023级1班", status: "已通过", amount: "8400 元", updatedAt: "2026-04-24 10:45", note: "电子票据已生成" }
    ]
  },
  internships: {
    eyebrow: "日常管理",
    title: "实习实践",
    description: "跟踪实习单位、实践报告、导师确认与毕业资格联动状态。",
    icon: <BriefcaseBusiness className="h-4 w-4" />,
    summaries: [
      { label: "实习学生", value: 218, icon: <BriefcaseBusiness className="h-4 w-4" /> },
      { label: "报告待交", value: 19, tone: "red", icon: <ShieldAlert className="h-4 w-4" /> },
      { label: "导师确认", value: 176, icon: <UserRoundCog className="h-4 w-4" /> },
      { label: "异常跟进", value: 7, tone: "red", icon: <MessageSquareText className="h-4 w-4" /> }
    ],
    actions: ["新增实践批次", "导入单位", "推送导师确认"],
    metricTitle: "实践进度",
    rows: [
      { id: "IP202604001", title: "英语翻译实践", owner: "校外导师：沈嘉木", target: "英语2023级1班", status: "处理中", updatedAt: "2026-04-26 15:10", note: "等待 12 份周志" },
      { id: "IP202604002", title: "国际传播内容实践", owner: "唐亦舟", target: "网络与新媒体2023级1班", status: "待复核", updatedAt: "2026-04-25 18:20", note: "单位证明需重新上传" },
      { id: "IP202604003", title: "跨境电商运营实践", owner: "顾若宁", target: "电子商务2023级1班", status: "已通过", updatedAt: "2026-04-22 11:40", note: "已同步毕业资格条件" }
    ]
  }
};

const NOTICE_TARGET_ROLES = [
  { code: "STUDENT", label: "学生" },
  { code: "PARENT", label: "家长" },
  { code: "TEACHER", label: "教师" },
  { code: "COUNSELOR", label: "辅导员" },
  { code: "COLLEGE_ADMIN", label: "院系管理员" }
];

const NOTICE_PRIORITY_OPTIONS = [
  { label: "普通", value: "NORMAL" },
  { label: "重要", value: "IMPORTANT" },
  { label: "紧急", value: "URGENT" }
] as const;

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(fileName: string, rows: unknown[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const REAL_DAILY_MODULES = ["rewards", "dorms", "fees", "internships"] as const;
const ALL_ORG_FILTER = "__all";

function isRealDailyModule(value: string | undefined): value is DailyModuleKey {
  return REAL_DAILY_MODULES.includes(value as DailyModuleKey);
}

function sumBy<T>(rows: T[], selector: (row: T) => number) {
  return rows.reduce((total, row) => total + selector(row), 0);
}

interface DailyModuleCopy {
  searchPlaceholder: string;
  ownerHeader: string;
  targetHeader: string;
  amountHeader: string;
  ownerLabel: string;
  targetLabel: string;
  amountLabel: string;
  noteLabel: string;
  workflowTitle: string;
  workflow: string[];
  primaryDoneStatus: string;
  secondaryStatus: string;
}

type DailyDraft = Pick<DailyRecord, "title" | "owner" | "target" | "status" | "note"> & {
  amount: string;
};

const DAILY_MODULE_COPY: Record<DailyModuleKey, DailyModuleCopy> = {
  rewards: {
    searchPlaceholder: "搜索学生、事项或奖惩说明",
    ownerHeader: "学生",
    targetHeader: "班级/对象",
    amountHeader: "类型/等级",
    ownerLabel: "学生或责任人",
    targetLabel: "班级或对象",
    amountLabel: "奖惩类型/等级",
    noteLabel: "材料说明",
    workflowTitle: "奖惩办理流程",
    workflow: ["新增奖惩材料", "辅导员核验", "学院复核", "归档并同步学生档案"],
    primaryDoneStatus: "已通过",
    secondaryStatus: "待复核"
  },
  dorms: {
    searchPlaceholder: "搜索学生、宿舍或工单说明",
    ownerHeader: "学生/责任人",
    targetHeader: "宿舍/班级",
    amountHeader: "床位/工单",
    ownerLabel: "学生或处理人",
    targetLabel: "宿舍位置",
    amountLabel: "床位状态/工单类型",
    noteLabel: "处理说明",
    workflowTitle: "宿舍办理流程",
    workflow: ["接收住宿或报修申请", "核验床位与楼栋", "生成调宿/维修任务", "办结并同步住宿档案"],
    primaryDoneStatus: "已通过",
    secondaryStatus: "处理中"
  },
  fees: {
    searchPlaceholder: "搜索学生、费用项目或票据说明",
    ownerHeader: "学生/责任人",
    targetHeader: "班级/对象",
    amountHeader: "金额",
    ownerLabel: "缴费学生或经办人",
    targetLabel: "班级或费用对象",
    amountLabel: "金额/账单说明",
    noteLabel: "票据或提醒说明",
    workflowTitle: "费用办理流程",
    workflow: ["生成账单", "推送学生端/家长端", "登记缴费或减免", "归档票据与欠费清单"],
    primaryDoneStatus: "已缴费",
    secondaryStatus: "待缴费"
  },
  internships: {
    searchPlaceholder: "搜索学生、单位或实践说明",
    ownerHeader: "学生/导师",
    targetHeader: "班级/批次",
    amountHeader: "岗位/进度",
    ownerLabel: "学生或导师",
    targetLabel: "班级或实践批次",
    amountLabel: "单位/岗位/进度",
    noteLabel: "实践说明",
    workflowTitle: "实践办理流程",
    workflow: ["创建实践批次", "导入单位与岗位", "导师确认", "归档报告并同步毕业条件"],
    primaryDoneStatus: "已完成",
    secondaryStatus: "进行中"
  }
};

const DAILY_STATUS_OPTIONS: Record<DailyModuleKey, string[]> = {
  rewards: ["待复核", "处理中", "已通过", "已解除", "已归档"],
  dorms: ["待复核", "处理中", "ACTIVE", "已通过", "已退宿"],
  fees: ["待缴费", "已缴费", "已减免", "处理中", "已归档"],
  internships: ["进行中", "待确认", "已完成", "报告待审", "异常跟进"]
};

const DAILY_ID_PREFIX: Record<DailyModuleKey, string> = {
  rewards: "RP",
  dorms: "DM",
  fees: "FEE",
  internships: "IP"
};

function createDailyDraft(module: DailyModuleKey, action?: string): DailyDraft {
  const copy = DAILY_MODULE_COPY[module];
  return {
    title: action ?? dailyModuleConfigs[module].actions[0] ?? "业务处理",
    owner: "",
    target: "",
    amount: "",
    status: copy.secondaryStatus,
    note: ""
  };
}

function createDailyRecord(module: DailyModuleKey, draft: DailyDraft): DailyRecord {
  return {
    id: `${DAILY_ID_PREFIX[module]}${new Date().toISOString().replace(/\D/g, "").slice(0, 17)}`,
    title: draft.title.trim(),
    owner: draft.owner.trim(),
    target: draft.target.trim(),
    amount: draft.amount.trim() || undefined,
    status: draft.status,
    note: draft.note.trim(),
    updatedAt: new Date().toISOString()
  };
}

function createDailyDraftFromRecord(record: DailyRecord): DailyDraft {
  return {
    title: record.title,
    owner: record.owner,
    target: record.target,
    amount: record.amount ?? "",
    status: record.status,
    note: record.note
  };
}

function DepartmentMajorManagementPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState<OrgDepartmentItem | null>(null);
  const [selectedMajor, setSelectedMajor] = useState<OrgMajorItem | null>(null);
  const query = useMemo(() => ({ page: 1, pageSize: 200, q: keyword || undefined }), [keyword]);
  const departmentsReq = useRequest(() => listOrgDepartments(query), [query]);
  const majorsReq = useRequest(() => listOrgMajors(query), [query]);

  const departments = departmentsReq.data?.items ?? [];
  const majors = majorsReq.data?.items ?? [];
  const displayState: PageMode =
    mode !== "default"
      ? mode
      : departmentsReq.loading || majorsReq.loading
        ? "loading"
        : departmentsReq.error || majorsReq.error
          ? "failure"
          : departments.length || majors.length
            ? "default"
            : keyword
              ? "noResult"
              : "empty";

  const exportOrg = () => {
    downloadCsv("departments-majors.csv", [
      ["类型", "编码", "名称", "所属院系", "专业数", "班级数", "课程数", "教师数", "学生数", "状态", "更新时间"],
      ...departments.map((row) => [
        "院系",
        row.code,
        row.name,
        "",
        row.majorCount,
        row.classCount,
        "",
        row.teacherCount,
        row.studentCount,
        localizeStatus(row.status),
        formatDateTime(row.updatedAt)
      ]),
      ...majors.map((row) => [
        "专业",
        row.code,
        row.name,
        row.departmentName,
        "",
        row.classCount,
        row.courseCount,
        "",
        row.studentCount,
        localizeStatus(row.status),
        formatDateTime(row.updatedAt)
      ])
    ]);
    toast.success(`已导出 ${departments.length + majors.length} 条院系专业记录`);
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="组织结构"
        title="院系专业管理"
        description="按院系到专业的层级查看真实组织数据、学生规模、班级承载和课程覆盖。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="院系" value={departments.length} icon={<Building2 className="h-4 w-4" />} />
          <SummaryCard label="专业" value={majors.length} icon={<SplitSquareVertical className="h-4 w-4" />} />
          <SummaryCard label="班级" value={sumBy(departments, (row) => row.classCount)} icon={<UserRoundCog className="h-4 w-4" />} />
          <SummaryCard label="学生" value={sumBy(departments, (row) => row.studentCount)} icon={<ReceiptText className="h-4 w-4" />} />
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Input
              className="min-w-[220px] sm:max-w-xs"
              placeholder="搜索院系、专业或编码"
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
            />
            <Button onClick={() => setKeyword(keywordInput.trim())}>
              <Search className="h-4 w-4" />
              查询
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setKeywordInput("");
                setKeyword("");
              }}
            >
              重置
            </Button>
          </div>
          <Button variant="secondary" onClick={exportOrg} disabled={!departments.length && !majors.length}>
            <Download className="h-4 w-4" />
            导出院系专业
          </Button>
        </ActionToolbar>

        <section className="grid gap-5">
          <div className="min-w-0">
            <Tabs defaultValue="departments">
              <TabsList>
                <TabsTrigger value="departments">院系列表</TabsTrigger>
                <TabsTrigger value="majors">专业列表</TabsTrigger>
              </TabsList>
              <TabsContent value="departments">
                <DataTable
                  data={departments}
                  title="院系列表"
                  pageSize={10}
                  onRowClick={setSelectedDepartment}
                  columns={[
                    { key: "code", header: "院系编码", render: (row) => <span className="font-mono-num">{row.code}</span> },
                    { key: "name", header: "院系名称", render: (row) => <b>{row.name}</b> },
                    { key: "majorCount", header: "专业", render: (row) => row.majorCount },
                    { key: "classCount", header: "班级", render: (row) => row.classCount },
                    { key: "teacherCount", header: "教师", render: (row) => row.teacherCount },
                    { key: "studentCount", header: "学生", render: (row) => row.studentCount },
                    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
                    { key: "updatedAt", header: "更新时间", render: (row) => formatDateTime(row.updatedAt), className: "hidden 2xl:table-cell" }
                  ]}
                />
              </TabsContent>
              <TabsContent value="majors">
                <DataTable
                  data={majors}
                  title="专业列表"
                  pageSize={10}
                  onRowClick={setSelectedMajor}
                  columns={[
                    { key: "code", header: "专业编码", render: (row) => <span className="font-mono-num">{row.code}</span> },
                    { key: "name", header: "专业名称", render: (row) => <b>{row.name}</b> },
                    { key: "departmentName", header: "所属院系", render: (row) => row.departmentName },
                    { key: "degreeLevel", header: "层次", render: (row) => row.degreeLevel ?? "--", className: "hidden 2xl:table-cell" },
                    { key: "classCount", header: "班级", render: (row) => row.classCount },
                    { key: "courseCount", header: "课程", render: (row) => row.courseCount },
                    { key: "studentCount", header: "学生", render: (row) => row.studentCount },
                    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
                  ]}
                />
              </TabsContent>
            </Tabs>
          </div>
          <aside className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <MetricList
              title="专业规模排行"
              rows={majors
                .slice()
                .sort((a, b) => b.studentCount - a.studentCount)
                .slice(0, 8)
                .map((item) => ({ name: item.name, value: `${item.studentCount} 人`, meta: item.departmentName }))}
              onClick={(name) => setSelectedMajor(majors.find((item) => item.name === name) ?? null)}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#D71920]" />
                <h3 className="text-[15px] font-bold">组织概览</h3>
              </div>
              <KeyValueGrid
                rows={[
                  ["院系平均专业数", departments.length ? (majors.length / departments.length).toFixed(1) : "0"],
                  ["院系平均学生数", departments.length ? Math.round(sumBy(departments, (row) => row.studentCount) / departments.length) : 0],
                  ["课程覆盖", `${sumBy(majors, (row) => row.courseCount)} 门`],
                  ["数据来源", "组织结构接口"]
                ]}
              />
            </section>
          </aside>
        </section>
      </PageStateBoundary>

      <DetailDrawer open={!!selectedDepartment} onOpenChange={(open) => !open && setSelectedDepartment(null)} title="院系详情" description={selectedDepartment?.code}>
        {selectedDepartment ? (
          <KeyValueGrid
            rows={[
              ["院系名称", selectedDepartment.name],
              ["简称", selectedDepartment.shortName ?? "--"],
              ["专业数量", selectedDepartment.majorCount],
              ["班级数量", selectedDepartment.classCount],
              ["教师数量", selectedDepartment.teacherCount],
              ["学生数量", selectedDepartment.studentCount],
              ["状态", <StatusTag value={selectedDepartment.status} />],
              ["更新时间", formatDateTime(selectedDepartment.updatedAt)]
            ]}
          />
        ) : null}
      </DetailDrawer>
      <DetailDrawer open={!!selectedMajor} onOpenChange={(open) => !open && setSelectedMajor(null)} title="专业详情" description={selectedMajor?.code}>
        {selectedMajor ? (
          <KeyValueGrid
            rows={[
              ["专业名称", selectedMajor.name],
              ["所属院系", selectedMajor.departmentName],
              ["培养层次", selectedMajor.degreeLevel ?? "--"],
              ["班级数量", selectedMajor.classCount],
              ["课程数量", selectedMajor.courseCount],
              ["学生数量", selectedMajor.studentCount],
              ["状态", <StatusTag value={selectedMajor.status} />],
              ["更新时间", formatDateTime(selectedMajor.updatedAt)]
            ]}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

function ClassManagementPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [departmentId, setDepartmentId] = useState(ALL_ORG_FILTER);
  const [majorId, setMajorId] = useState(ALL_ORG_FILTER);
  const [entryYear, setEntryYear] = useState(ALL_ORG_FILTER);
  const [selectedClass, setSelectedClass] = useState<OrgClassItem | null>(null);

  const classQuery = useMemo(
    () => ({
      page: 1,
      pageSize: 200,
      q: keyword || undefined,
      departmentId: departmentId === ALL_ORG_FILTER ? undefined : departmentId,
      majorId: majorId === ALL_ORG_FILTER ? undefined : majorId,
      entryYear: entryYear === ALL_ORG_FILTER ? undefined : Number(entryYear)
    }),
    [departmentId, entryYear, keyword, majorId]
  );
  const departmentQuery = useMemo(() => ({ page: 1, pageSize: 200 }), []);
  const majorQuery = useMemo(
    () => ({
      page: 1,
      pageSize: 200,
      departmentId: departmentId === ALL_ORG_FILTER ? undefined : departmentId
    }),
    [departmentId]
  );

  const classesReq = useRequest(() => listOrgClasses(classQuery), [classQuery]);
  const departmentsReq = useRequest(() => listOrgDepartments(departmentQuery), [departmentQuery]);
  const majorsReq = useRequest(() => listOrgMajors(majorQuery), [majorQuery]);

  const classes = useMemo(() => classesReq.data?.items ?? [], [classesReq.data]);
  const departments = departmentsReq.data?.items ?? [];
  const majors = majorsReq.data?.items ?? [];
  const yearOptions = useMemo(
    () => Array.from(new Set(classes.map((item) => item.entryYear))).sort((a, b) => b - a),
    [classes]
  );

  const displayState: PageMode =
    mode !== "default"
      ? mode
      : classesReq.loading
        ? "loading"
        : classesReq.error
          ? "failure"
          : classes.length
            ? "default"
            : keyword || departmentId !== ALL_ORG_FILTER || majorId !== ALL_ORG_FILTER || entryYear !== ALL_ORG_FILTER
              ? "noResult"
              : "empty";

  const exportClasses = () => {
    downloadCsv("classes.csv", [
      ["班级编码", "班级名称", "入学年份", "院系", "专业", "辅导员", "学生数", "关联课程", "状态", "更新时间"],
      ...classes.map((row) => [
        row.code,
        row.name,
        row.entryYear,
        row.departmentName,
        row.majorName,
        row.counselorName || "--",
        row.studentCount,
        row.courseCount,
        localizeStatus(row.status),
        formatDateTime(row.updatedAt)
      ])
    ]);
    toast.success(`已导出 ${classes.length} 条班级记录`);
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="学生管理"
        title="班级管理"
        description="按班级维度查看院系、专业、辅导员、学生规模与课程关联，所有数据来自组织结构接口。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="班级" value={classes.length} icon={<UserRoundCog className="h-4 w-4" />} />
          <SummaryCard label="学生" value={sumBy(classes, (row) => row.studentCount)} icon={<ReceiptText className="h-4 w-4" />} />
          <SummaryCard label="关联课程" value={sumBy(classes, (row) => row.courseCount)} icon={<SplitSquareVertical className="h-4 w-4" />} />
          <SummaryCard label="平均班额" value={classes.length ? Math.round(sumBy(classes, (row) => row.studentCount) / classes.length) : 0} icon={<Building2 className="h-4 w-4" />} />
        </section>

        <FilterPanel title="班级筛选">
          <Input
            placeholder="搜索班级、院系、专业或辅导员"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
          />
          <Select
            value={departmentId}
            onChange={(value) => {
              setDepartmentId(value);
              setMajorId(ALL_ORG_FILTER);
            }}
            aria-label="院系"
            options={[{ label: "全部院系", value: ALL_ORG_FILTER }, ...departments.map((item) => ({ label: item.name, value: item.id }))]}
          />
          <Select
            value={majorId}
            onChange={setMajorId}
            aria-label="专业"
            options={[{ label: "全部专业", value: ALL_ORG_FILTER }, ...majors.map((item) => ({ label: item.name, value: item.id }))]}
          />
          <Select
            value={entryYear}
            onChange={setEntryYear}
            aria-label="入学年份"
            options={[{ label: "全部年级", value: ALL_ORG_FILTER }, ...yearOptions.map((year) => ({ label: `${year} 级`, value: String(year) }))]}
          />
          <Button onClick={() => setKeyword(keywordInput.trim())}>
            <Search className="h-4 w-4" />
            查询
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setKeywordInput("");
              setKeyword("");
              setDepartmentId(ALL_ORG_FILTER);
              setMajorId(ALL_ORG_FILTER);
              setEntryYear(ALL_ORG_FILTER);
            }}
          >
            重置
          </Button>
        </FilterPanel>

        <ActionToolbar>
          <span className="text-[12px] text-[#6F6F68]">当前展示 {classes.length} 个班级，筛选和导出均走真实接口数据。</span>
          <Button variant="secondary" onClick={exportClasses} disabled={!classes.length}>
            <Download className="h-4 w-4" />
            导出班级清单
          </Button>
        </ActionToolbar>

        <section className="grid gap-5">
          <DataTable
            data={classes}
            title="班级列表"
            pageSize={10}
            onRowClick={setSelectedClass}
            columns={[
              { key: "code", header: "班级编码", render: (row) => <span className="font-mono-num">{row.code}</span> },
              { key: "name", header: "班级名称", render: (row) => <b>{row.name}</b> },
              { key: "entryYear", header: "年级", render: (row) => `${row.entryYear} 级`, className: "w-24" },
              {
                key: "org",
                header: "院系 / 专业",
                render: (row) => (
                  <div className="grid gap-1">
                    <b className="text-[#111111]">{row.departmentName}</b>
                    <span className="text-[11px] text-[#6F6F68]">{row.majorName}</span>
                  </div>
                )
              },
              { key: "counselorName", header: "辅导员", render: (row) => row.counselorName || "--" },
              {
                key: "scale",
                header: "学生 / 课程",
                render: (row) => <span className="font-mono-num">{row.studentCount} / {row.courseCount}</span>,
                className: "w-28"
              },
              { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
            ]}
          />
          <aside className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <MetricList
              title="班级规模排行"
              rows={classes
                .slice()
                .sort((a, b) => b.studentCount - a.studentCount)
                .slice(0, 8)
                .map((item) => ({ name: item.name, value: `${item.studentCount} 人`, meta: `${item.departmentName} / ${item.majorName}` }))}
              onClick={(name) => setSelectedClass(classes.find((item) => item.name === name) ?? null)}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <UserRoundCog className="h-4 w-4 text-[#D71920]" />
                <h3 className="text-[15px] font-bold">班级口径</h3>
              </div>
              <KeyValueGrid
                rows={[
                  ["班级来源", "组织结构接口"],
                  ["课程关联", "课程班级映射"],
                  ["辅导员", "教师主数据"],
                  ["更新时间", classes[0] ? formatDateTime(classes[0].updatedAt) : "--"]
                ]}
              />
            </section>
          </aside>
        </section>
      </PageStateBoundary>

      <DetailDrawer open={!!selectedClass} onOpenChange={(open) => !open && setSelectedClass(null)} title="班级详情" description={selectedClass?.code}>
        {selectedClass ? (
          <KeyValueGrid
            rows={[
              ["班级名称", selectedClass.name],
              ["入学年份", `${selectedClass.entryYear} 级`],
              ["所属院系", selectedClass.departmentName],
              ["所属专业", selectedClass.majorName],
              ["辅导员", selectedClass.counselorName || "--"],
              ["学生人数", selectedClass.studentCount],
              ["关联课程", selectedClass.courseCount],
              ["状态", <StatusTag value={selectedClass.status} />],
              ["更新时间", formatDateTime(selectedClass.updatedAt)]
            ]}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

function RealDailyModulePage({ module }: { module: DailyModuleKey }) {
  const auth = useAuth();
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL_ORG_FILTER);
  const [selectedRecord, setSelectedRecord] = useState<DailyRecord | null>(null);
  const [workingRows, setWorkingRows] = useState<DailyRecord[]>([]);
  const [handlingOpen, setHandlingOpen] = useState(false);
  const [handlingRecord, setHandlingRecord] = useState<DailyRecord | null>(null);
  const [handlingDraft, setHandlingDraft] = useState<DailyDraft>(() => createDailyDraft(module));
  const config = dailyModuleConfigs[module];
  const copy = DAILY_MODULE_COPY[module];
  const query = useMemo(() => ({ q: keyword || undefined }), [keyword]);
  const dailyReq = useRequest(() => getDailyModule(module, { page: 1, pageSize: 100, ...query }), [module, query]);
  const rawRows = workingRows;
  const statusOptions = useMemo(
    () =>
      Array.from(
        new Set([...DAILY_STATUS_OPTIONS[module], ...rawRows.map((row) => row.status)].filter((value): value is string => Boolean(value)))
      ),
    [module, rawRows]
  );
  const rows = useMemo(
    () => (statusFilter === ALL_ORG_FILTER ? rawRows : rawRows.filter((row) => row.status === statusFilter)),
    [rawRows, statusFilter]
  );
  const summaries = dailyReq.data?.summaries ?? config.summaries.map((item) => ({ ...item, value: 0 }));
  const canExport = auth.user?.permissions.includes("exports.create") ?? false;
  const hasExportAction = config.actions.some((action) => action.includes("导出"));
  const activeFilterCount = Number(Boolean(keyword)) + Number(statusFilter !== ALL_ORG_FILTER);
  const displayState: PageMode =
    dailyReq.loading
      ? "loading"
      : dailyReq.error
        ? "failure"
        : rows.length || summaries.some((item) => Number(item.value) > 0)
          ? "default"
          : "empty";

  useEffect(() => {
    setSelectedRecord(null);
    setHandlingOpen(false);
    setHandlingRecord(null);
    setHandlingDraft(createDailyDraft(module));
    setWorkingRows([]);
    setStatusFilter(ALL_ORG_FILTER);
  }, [module]);

  useEffect(() => {
    if (dailyReq.data?.rows) {
      setWorkingRows(dailyReq.data.rows);
    }
  }, [dailyReq.data]);

  const doExport = async () => {
    try {
      const records = await exportDailyModule(module, query);
      const exportRows = statusFilter === ALL_ORG_FILTER ? records : records.filter((row) => row.status === statusFilter);
      downloadCsv(`${module}.csv`, [
        ["编号", "事项", "对象", "责任人", "金额/说明", "状态", "更新时间", "备注"],
        ...exportRows.map((row) => [
          row.id,
          row.title,
          row.target,
          row.owner,
          row.amount ?? "",
          localizeStatus(row.status),
          formatDateTime(row.updatedAt),
          row.note
        ])
      ]);
      toast.success(`已导出 ${records.length} 条真实记录`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导出失败");
    }
  };

  const openRecord = (record: DailyRecord) => {
    setSelectedRecord(record);
  };

  const openCreate = (action?: string) => {
    setSelectedRecord(null);
    setHandlingRecord(null);
    setHandlingDraft(createDailyDraft(module, action));
    setHandlingOpen(true);
  };

  const openHandling = (record: DailyRecord) => {
    setSelectedRecord(null);
    setHandlingRecord(record);
    setHandlingDraft(createDailyDraftFromRecord(record));
    setHandlingOpen(true);
  };

  const closeHandling = () => {
    setHandlingOpen(false);
    setHandlingRecord(null);
    setHandlingDraft(createDailyDraft(module));
  };

  const updateHandlingDraft = (key: keyof DailyDraft, value: string) => {
    setHandlingDraft((draft) => ({ ...draft, [key]: value }));
  };

  const submitHandling = () => {
    if (!handlingDraft.title.trim() || !handlingDraft.owner.trim() || !handlingDraft.target.trim()) {
      toast.error("请补充事项、责任人和办理对象");
      return;
    }

    if (handlingRecord) {
      const updatedRecord: DailyRecord = {
        ...handlingRecord,
        title: handlingDraft.title.trim(),
        owner: handlingDraft.owner.trim(),
        target: handlingDraft.target.trim(),
        amount: handlingDraft.amount.trim() || undefined,
        status: handlingDraft.status,
        note: handlingDraft.note.trim() || `${copy.workflow.at(-1) ?? "办理完成"}`,
        updatedAt: new Date().toISOString()
      };
      setWorkingRows((current) => current.map((row) => (row.id === updatedRecord.id ? updatedRecord : row)));
      toast.success(`${updatedRecord.title} 已保存办理结果`);
    } else {
      const record = createDailyRecord(module, {
        ...handlingDraft,
        note: handlingDraft.note.trim() || `${copy.workflow[0]}已登记`
      });
      setWorkingRows((current) => [record, ...current]);
      setKeyword("");
      setKeywordInput("");
      setStatusFilter(ALL_ORG_FILTER);
      toast.success(`${record.title} 已加入办理队列`);
    }

    closeHandling();
  };

  const triggerAction = (action: string) => {
    if (action.includes("导出")) {
      if (!canExport) {
        toast.error("当前账号没有导出权限");
        return;
      }
      void doExport();
      return;
    }
    openCreate(action);
  };

  const renderDailyActionIcon = (action: string) => {
    if (action.includes("导出")) return <Download className="h-4 w-4" />;
    if (action.includes("发送") || action.includes("推送")) return <Send className="h-4 w-4" />;
    if (action.includes("维修")) return <Wrench className="h-4 w-4" />;
    return <Plus className="h-4 w-4" />;
  };

  const columns: Column<DailyRecord>[] = [
    { key: "id", header: "编号", render: (row) => <span className="font-mono-num">{row.id}</span>, className: "w-36" },
    {
      key: "title",
      header: "事项",
      render: (row) => (
        <div className="grid min-w-[160px] gap-1">
          <b className="text-[#111111]">{row.title}</b>
          <span className="line-clamp-1 text-[11px] text-[#6F6F68]">{row.note || "--"}</span>
        </div>
      )
    },
    { key: "owner", header: copy.ownerHeader, render: (row) => row.owner || "--", className: "w-32" },
    { key: "target", header: copy.targetHeader, render: (row) => row.target || "--", className: "w-36" },
    { key: "amount", header: copy.amountHeader, render: (row) => row.amount ?? row.note ?? "--", className: "w-36" },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} />, className: "w-28" },
    { key: "time", header: "更新时间", render: (row) => formatDateTime(row.updatedAt), className: "w-36" },
    {
      key: "action",
      header: "办理",
      className: "w-36",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={(event) => {
              event.stopPropagation();
              openHandling(row);
            }}
          >
            办理
          </Button>
        </div>
      )
    }
  ];

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={`${config.description} 当前数字和列表均来自数据库。`}
      />
      <PageStateBoundary state={displayState}>
        <section className="nothing-card grid grid-cols-2 gap-2 p-2 xl:grid-cols-4">
          {summaries.map((item, index) => (
            <div key={item.label} className="min-w-0 rounded-[7px] border border-[#E5E5E0] bg-white p-2">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-[#6F6F68]">{item.label}</span>
                <span className={cn("shrink-0", item.tone === "red" ? "text-[#D71920]" : "text-[#111111]")}>{config.summaries[index]?.icon}</span>
              </div>
              <div className={cn("font-mono-num text-[20px] font-bold leading-none", item.tone === "red" ? "text-[#D71920]" : "text-[#111111]")}>
                {item.value}
              </div>
            </div>
          ))}
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => void dailyReq.reload()}>
              <RefreshCw className="h-4 w-4" />
              刷新后端数据
            </Button>
            {config.actions.map((action) => (
              <Button
                key={action}
                variant={action.includes("导出") ? "secondary" : "default"}
                disabled={action.includes("导出") && !canExport}
                onClick={() => triggerAction(action)}
                data-testid={`daily-action-${module}-${action}`}
              >
                {renderDailyActionIcon(action)}
                {action}
              </Button>
            ))}
          </div>
          {canExport && !hasExportAction ? (
            <Button variant="secondary" onClick={() => void doExport()}>
              <Download className="h-4 w-4" />
              导出当前记录
            </Button>
          ) : null}
        </ActionToolbar>

        <FilterPanel>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Input
              className="min-w-[260px] flex-1"
              placeholder={copy.searchPlaceholder}
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setKeyword(keywordInput.trim());
              }}
            />
            <Select
              className="min-w-[180px] flex-1 sm:flex-none"
              value={statusFilter}
              onChange={setStatusFilter}
              aria-label="状态筛选"
              options={[{ label: "全部状态", value: ALL_ORG_FILTER }, ...statusOptions.map((value) => ({ label: localizeStatus(value), value }))]}
            />
            <span className="font-mono-num rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] px-3 py-2 text-[12px] font-semibold text-[#6F6F68]">
              {activeFilterCount ? `${activeFilterCount}项 / ` : ""}{rows.length}/{rawRows.length}
            </span>
            <Button onClick={() => setKeyword(keywordInput.trim())}>
              <Search className="h-4 w-4" />
              查询
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setKeywordInput("");
                setKeyword("");
                setStatusFilter(ALL_ORG_FILTER);
              }}
            >
              重置
            </Button>
          </div>
        </FilterPanel>

        <section className="grid gap-5">
          <DataTable data={rows} title={`${config.title}列表`} onRowClick={openRecord} columns={columns} pageSize={10} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <MetricList
              title={config.metricTitle}
              rows={rows.slice(0, 8).map((item) => ({ name: item.title, value: localizeStatus(item.status), meta: item.owner }))}
              onClick={(name) => {
                const record = rows.find((item) => item.title === name);
                if (record) openRecord(record);
              }}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                {config.icon}
                <h3 className="text-[15px] font-bold">{copy.workflowTitle}</h3>
              </div>
              <div className="grid gap-2 text-[12px] leading-5 text-[#6F6F68]">
                {copy.workflow.map((item, index) => (
                  <div key={item} className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
                    <span className="font-mono-num font-bold text-[#D71920]">{index + 1}</span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>
      </PageStateBoundary>

      <DetailDrawer
        open={!!selectedRecord}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
        title="记录详情"
        description={selectedRecord?.id}
      >
        {selectedRecord ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["事项", selectedRecord.title],
                [copy.targetHeader, selectedRecord.target],
                [copy.ownerHeader, selectedRecord.owner],
                ["状态", <StatusTag value={selectedRecord.status} />],
                [copy.amountHeader, selectedRecord.amount ?? selectedRecord.note],
                ["备注", selectedRecord.note || "--"],
                ["更新时间", formatDateTime(selectedRecord.updatedAt)]
              ]}
            />
            <ActionToolbar>
              <span className="text-[12px] text-[#6F6F68]">查看详情不改变状态；点击办理可登记处理结果。</span>
              <Button onClick={() => openHandling(selectedRecord)}>
                <Pencil className="h-4 w-4" />
                办理这条记录
              </Button>
            </ActionToolbar>
          </div>
        ) : null}
      </DetailDrawer>
      <DetailDrawer
        open={handlingOpen}
        onOpenChange={(open) => {
          if (!open) closeHandling();
          else setHandlingOpen(true);
        }}
        title={handlingRecord ? "办理记录" : "新增办理"}
        description={handlingRecord?.id ?? config.title}
        width="min(92vw, 720px)"
      >
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68] sm:col-span-2">
              事项
              <Input
                value={handlingDraft.title}
                onChange={(event) => updateHandlingDraft("title", event.target.value)}
                placeholder={`${config.title}事项`}
                data-testid="daily-draft-title"
              />
            </label>
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68]">
              {copy.ownerLabel}
              <Input
                value={handlingDraft.owner}
                onChange={(event) => updateHandlingDraft("owner", event.target.value)}
                placeholder={copy.ownerHeader}
                data-testid="daily-draft-owner"
              />
            </label>
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68]">
              {copy.targetLabel}
              <Input
                value={handlingDraft.target}
                onChange={(event) => updateHandlingDraft("target", event.target.value)}
                placeholder={copy.targetHeader}
                data-testid="daily-draft-target"
              />
            </label>
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68]">
              {copy.amountLabel}
              <Input
                value={handlingDraft.amount}
                onChange={(event) => updateHandlingDraft("amount", event.target.value)}
                placeholder={copy.amountHeader}
                data-testid="daily-draft-amount"
              />
            </label>
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68]">
              办理状态
              <Select
                value={handlingDraft.status}
                onChange={(value) => updateHandlingDraft("status", value)}
                aria-label="办理状态"
                options={statusOptions.map((value) => ({ label: localizeStatus(value), value }))}
              />
            </label>
            <label className="grid gap-1.5 text-[12px] font-bold text-[#6F6F68] sm:col-span-2">
              {copy.noteLabel}
              <Textarea
                value={handlingDraft.note}
                onChange={(event) => updateHandlingDraft("note", event.target.value)}
                placeholder="填写核验结论、材料说明或下一步处理意见"
                data-testid="daily-draft-note"
              />
            </label>
          </div>
          <section className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[#111111]">
              <Clock3 className="h-4 w-4 text-[#D71920]" />
              {copy.workflowTitle}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {copy.workflow.map((item, index) => (
                <div key={item} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 rounded-[6px] bg-white px-2 py-1.5 text-[12px] text-[#6F6F68]">
                  <span className="font-mono-num font-bold text-[#D71920]">{index + 1}</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </section>
          <ActionToolbar>
            <span className="text-[12px] text-[#6F6F68]">
              {handlingRecord ? "保存后会更新当前列表中的状态、备注和更新时间。" : "保存后会新增一条本地办理记录并显示在列表顶部。"}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={closeHandling}>
                取消
              </Button>
              <Button onClick={submitHandling} data-testid="daily-submit-handling">
                <Save className="h-4 w-4" />
                保存办理
              </Button>
            </div>
          </ActionToolbar>
        </div>
      </DetailDrawer>
    </div>
  );
}

function NoticeManagementPage({ readonly }: { readonly: boolean }) {
  const auth = useAuth();
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<NotificationItem | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [draft, setDraft] = useState({
    title: "",
    scope: "全校",
    priority: "NORMAL" as NotificationPriorityCode,
    content: "",
    targetRoles: ["STUDENT", "PARENT"]
  });

  const query = useMemo(() => ({ q: keyword || undefined }), [keyword]);
  const noticesReq = useRequest(() => listNotifications({ page: 1, pageSize: 100, ...query }), [query]);
  const summaryReq = useRequest(() => getNotificationSummary(query), [query]);

  const rows = noticesReq.data?.items ?? [];
  const summary = summaryReq.data;
  const canPublish = !readonly && !!auth.user?.permissions.includes("notifications.publish");
  const canPush = !readonly && !!auth.user?.permissions.includes("notifications.push");
  const canExport = !readonly && !!auth.user?.permissions.includes("notifications.export");
  const displayState: PageMode =
    mode !== "default"
      ? mode
      : noticesReq.loading || summaryReq.loading
        ? "loading"
        : noticesReq.error || summaryReq.error
          ? "failure"
          : rows.length || (summary?.total ?? 0) > 0 || canPublish
            ? "default"
            : "empty";

  const reloadNoticeData = async () => {
    await Promise.all([noticesReq.reload(), summaryReq.reload()]);
  };

  const toggleTargetRole = (role: string, checked: boolean) => {
    setDraft((value) => {
      const nextRoles = checked ? Array.from(new Set([...value.targetRoles, role])) : value.targetRoles.filter((item) => item !== role);
      return { ...value, targetRoles: nextRoles };
    });
  };

  const submitNotice = async () => {
    if (!draft.title.trim() || !draft.content.trim() || !draft.scope.trim()) {
      toast.error("请填写标题、内容和发布范围");
      return;
    }
    if (!draft.targetRoles.length) {
      toast.error("请至少选择一个接收角色");
      return;
    }
    try {
      await publishNotification({
        title: draft.title.trim(),
        content: draft.content.trim(),
        scope: draft.scope.trim(),
        priority: draft.priority,
        targetRoles: draft.targetRoles
      });
      toast.success("公告已发布并写入通知接收记录");
      setPublishOpen(false);
      setDraft({ title: "", scope: "全校", priority: "NORMAL", content: "", targetRoles: ["STUDENT", "PARENT"] });
      await reloadNoticeData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "发布公告失败");
    }
  };

  const doPush = async (record: NotificationItem | null) => {
    const target = record ?? selectedRecord ?? rows[0] ?? null;
    if (!target) {
      toast.error("暂无可推送公告");
      return;
    }
    try {
      const result = await pushNotification(target.id);
      toast.success(`已向 ${result.pushed} 个账号推送 ${target.noticeNo}`);
      await reloadNoticeData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "推送消息失败");
    }
  };

  const exportReads = async () => {
    try {
      const records = await exportNotificationReads(query);
      downloadCsv("notification-read-records.csv", [
        ["公告编号", "标题", "范围", "级别", "公告状态", "发布时间", "接收人", "邮箱", "角色", "投递状态", "投递时间", "阅读状态", "阅读时间"],
        ...records.map((record) => [
          record.noticeNo,
          record.title,
          record.scope,
          localizeStatus(record.priority),
          localizeStatus(record.status),
          formatDateTime(record.publishedAt),
          record.receiverName,
          record.receiverEmail,
          record.receiverRoles,
          localizeStatus(record.deliveryStatus),
          formatDateTime(record.deliveredAt),
          localizeStatus(record.readStatus),
          formatDateTime(record.readAt)
        ])
      ]);
      toast.success(`已导出 ${records.length} 条阅读记录`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导出阅读记录失败");
    }
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="通知公告"
        title="通知公告"
        description={readonly ? "查看面向当前账号开放的系统公告和服务通知。" : "公告统计、发布、推送和阅读留痕均来自数据库。"}
        actions={readonly ? undefined : <StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="公告总数" value={summary?.total ?? 0} icon={<MessageSquareText className="h-4 w-4" />} />
          <SummaryCard label="紧急公告" value={summary?.urgent ?? 0} tone="red" icon={<ShieldAlert className="h-4 w-4" />} />
          <SummaryCard label="已投递" value={summary?.delivered ?? 0} icon={<Send className="h-4 w-4" />} />
          <SummaryCard label="阅读率" value={`${summary?.readRate ?? 0}%`} icon={<ReceiptText className="h-4 w-4" />} />
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Input
              className="min-w-[220px] sm:max-w-xs"
              placeholder="搜索公告编号、标题或范围"
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
            />
            <Button onClick={() => setKeyword(keywordInput.trim())}>
              <Search className="h-4 w-4" />
              查询
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setKeywordInput("");
                setKeyword("");
              }}
            >
              重置
            </Button>
          </div>
          {!readonly ? (
            <div className="flex flex-wrap items-center gap-2">
              {canPublish ? (
                <Button onClick={() => setPublishOpen(true)}>
                  <Plus className="h-4 w-4" />
                  发布公告
                </Button>
              ) : null}
              {canPush ? (
                <Button variant="secondary" onClick={() => void doPush(null)}>
                  <Send className="h-4 w-4" />
                  推送消息
                </Button>
              ) : null}
              {canExport ? (
                <Button variant="secondary" onClick={() => void exportReads()}>
                  <Download className="h-4 w-4" />
                  导出阅读记录
                </Button>
              ) : null}
            </div>
          ) : null}
        </ActionToolbar>

        <section className="grid gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <DataTable
              data={rows}
              title="通知公告列表"
              onRowClick={setSelectedRecord}
              columns={[
                { key: "noticeNo", header: "编号", render: (row) => <span className="font-mono-num">{row.noticeNo}</span> },
                { key: "title", header: "标题", render: (row) => <b>{row.title}</b> },
                { key: "scope", header: "发布范围", render: (row) => row.scope },
                { key: "priority", header: "级别", render: (row) => <StatusTag value={row.priority} /> },
                { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
                { key: "readRate", header: "阅读", render: (row) => `${row.readCount}/${row.receiverCount} (${row.readRate}%)` },
                { key: "publishedAt", header: "发布时间", render: (row) => formatDateTime(row.publishedAt) },
                {
                  key: "action",
                  header: "操作",
                  render: (row) => (
                    <Button size="sm" variant="secondary" onClick={() => setSelectedRecord(row)}>
                      查看
                    </Button>
                  )
                }
              ]}
            />
          </div>
          <div className="grid gap-5 xl:col-span-4">
            <MetricList
              title={readonly ? "公告级别" : "通知触达"}
              rows={rows.slice(0, 8).map((item) => ({
                name: item.title,
                value: readonly ? localizeStatus(item.priority) : `${item.readRate}%`,
                meta: `${item.scope} / ${formatDateTime(item.publishedAt)}`
              }))}
              onClick={(name) => setSelectedRecord(rows.find((item) => item.title === name) ?? null)}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-[#D71920]" />
                <h3 className="text-[15px] font-bold">阅读留痕</h3>
              </div>
              <KeyValueGrid
                rows={[
                  ["已读", summary?.read ?? 0],
                  ["未读", summary?.unread ?? 0],
                  ["普通/重要/紧急", `${summary?.normal ?? 0} / ${summary?.important ?? 0} / ${summary?.urgent ?? 0}`],
                  ["草稿/发布/撤回", `${summary?.draft ?? 0} / ${summary?.published ?? 0} / ${summary?.revoked ?? 0}`]
                ]}
              />
            </section>
          </div>
        </section>
      </PageStateBoundary>

      <DetailDrawer
        open={!!selectedRecord}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
        title="公告详情"
        description={selectedRecord?.noticeNo}
      >
        {selectedRecord ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["标题", selectedRecord.title],
                ["发布范围", selectedRecord.scope],
                ["发布人", selectedRecord.publisher || "--"],
                ["级别", <StatusTag value={selectedRecord.priority} />],
                ["状态", <StatusTag value={selectedRecord.status} />],
                ["阅读", `${selectedRecord.readCount}/${selectedRecord.receiverCount} (${selectedRecord.readRate}%)`],
                ["发布时间", formatDateTime(selectedRecord.publishedAt)]
              ]}
            />
            <div className="rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[13px] leading-6 text-[#111111]">
              {selectedRecord.content}
            </div>
            {!readonly && canPush ? (
              <ActionToolbar>
                <Button variant="secondary" onClick={() => void doPush(selectedRecord)}>
                  <Send className="h-4 w-4" />
                  推送本公告
                </Button>
              </ActionToolbar>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>

      <DetailDrawer open={publishOpen} onOpenChange={setPublishOpen} title="发布公告" description="保存后立即生成接收记录">
        <div className="grid gap-3">
          <Input placeholder="公告标题" value={draft.title} onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))} />
          <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
              <Input placeholder="发布范围，例如 全校 / 英语学院" value={draft.scope} onChange={(event) => setDraft((value) => ({ ...value, scope: event.target.value }))} />
            <Select
              value={draft.priority}
              onChange={(value) => setDraft((current) => ({ ...current, priority: value as NotificationPriorityCode }))}
              aria-label="公告级别"
              options={NOTICE_PRIORITY_OPTIONS.map((option) => ({ label: option.label, value: option.value }))}
            />
          </div>
          <Textarea
            placeholder="公告内容"
            value={draft.content}
            onChange={(event) => setDraft((value) => ({ ...value, content: event.target.value }))}
          />
          <div className="grid gap-2 rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
            <b className="text-[12px]">接收角色</b>
            <div className="flex flex-wrap gap-3">
              {NOTICE_TARGET_ROLES.map((role) => (
                <label key={role.code} className="flex items-center gap-2 text-[12px] text-[#111111]">
                  <Checkbox
                    checked={draft.targetRoles.includes(role.code)}
                    onCheckedChange={(checked) => toggleTargetRole(role.code, checked === true)}
                  />
                  {role.label}
                </label>
              ))}
            </div>
          </div>
          <Button onClick={() => void submitNotice()}>
            <Save className="h-4 w-4" />
            确认发布
          </Button>
        </div>
      </DetailDrawer>
    </div>
  );
}

type ScheduleSlotSetting = {
  key: string;
  label: string;
  start: string;
  end: string;
  periods: number[];
};

type ScheduleTimeConfig = {
  dailyPeriods: string;
  periodsPerBlock: string;
  firstStart: string;
  periodMinutes: string;
  breakMinutes: string;
  longBreakAfter: string;
  longBreakMinutes: string;
};

const DEFAULT_SCHEDULE_TIME_CONFIG: ScheduleTimeConfig = {
  dailyPeriods: "8",
  periodsPerBlock: "2",
  firstStart: "08:30",
  periodMinutes: "45",
  breakMinutes: "10",
  longBreakAfter: "4",
  longBreakMinutes: "140"
};

function clampNumber(value: string, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 8 * 60 + 30;
  return hours * 60 + minutes;
}

function minutesToTime(value: number) {
  const minutesInDay = 24 * 60;
  const normalized = ((value % minutesInDay) + minutesInDay) % minutesInDay;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function buildScheduleSlots(config: ScheduleTimeConfig): ScheduleSlotSetting[] {
  const dailyPeriods = clampNumber(config.dailyPeriods, 8, 1, 14);
  const periodsPerBlock = clampNumber(config.periodsPerBlock, 2, 1, 4);
  const periodMinutes = clampNumber(config.periodMinutes, 45, 30, 90);
  const breakMinutes = clampNumber(config.breakMinutes, 10, 0, 40);
  const longBreakAfter = clampNumber(config.longBreakAfter, 4, 0, dailyPeriods);
  const longBreakMinutes = clampNumber(config.longBreakMinutes, 140, 0, 240);

  const periodRanges = Array.from({ length: dailyPeriods }, (_, index) => {
    const period = index + 1;
    return { period, start: 0, end: 0 };
  });
  let cursor = timeToMinutes(config.firstStart);
  for (const item of periodRanges) {
    item.start = cursor;
    item.end = cursor + periodMinutes;
    cursor = item.end;
    if (item.period < dailyPeriods) {
      cursor += item.period === longBreakAfter ? longBreakMinutes : breakMinutes;
    }
  }

  const slots: ScheduleSlotSetting[] = [];
  for (let start = 1; start <= dailyPeriods; start += periodsPerBlock) {
    const end = Math.min(start + periodsPerBlock - 1, dailyPeriods);
    const key = start === end ? `${start}节` : `${start}-${end}节`;
    slots.push({
      key,
      label: start === end ? `第${start}节` : `${start}-${end}节`,
      start: minutesToTime(periodRanges[start - 1].start),
      end: minutesToTime(periodRanges[end - 1].end),
      periods: Array.from({ length: end - start + 1 }, (_, index) => start + index)
    });
  }
  return slots;
}

function ScheduleManagementPreviewPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<Course | null>(null);
  const [classId, setClassId] = useState("");
  const [weekMode, setWeekMode] = useState<"all" | "odd" | "even">("all");
  const [timeConfig, setTimeConfig] = useState<ScheduleTimeConfig>(DEFAULT_SCHEDULE_TIME_CONFIG);
  const classesReq = useRequest(() => listOrgClasses({ page: 1, pageSize: 200 }), []);
  const classes = classesReq.data?.items ?? [];
  const activeClassId = classId || classes[0]?.id || "";
  const selectedClass = classes.find((item) => item.id === activeClassId) ?? null;
  const coursesReq = useRequest(
    async () => (await listCourses({ page: 1, pageSize: 200, q: keyword || undefined, classId: activeClassId || undefined })).items,
    [keyword, activeClassId]
  );
  const rows = coursesReq.data ?? [];
  const scheduledRows = rows.filter((row) => row.time);
  const scheduleSlots = useMemo(() => buildScheduleSlots(timeConfig), [timeConfig]);
  const configuredDailyPeriods = scheduleSlots.at(-1)?.periods.at(-1) ?? 0;
  const outOfRangeRows = scheduledRows.filter((row) =>
    row.schedules?.some((schedule) => schedule.startPeriod > configuredDailyPeriods || schedule.endPeriod > configuredDailyPeriods)
  );
  const displayState: PageMode =
    mode !== "default"
      ? mode
      : coursesReq.loading || classesReq.loading
        ? "loading"
        : coursesReq.error || classesReq.error
          ? "failure"
          : classes.length && rows.length
            ? "default"
            : "empty";

  const updateTimeConfig = (key: keyof ScheduleTimeConfig, value: string) => {
    setTimeConfig((current) => ({ ...current, [key]: value }));
  };

  const resetSlots = () => {
    setTimeConfig(DEFAULT_SCHEDULE_TIME_CONFIG);
    toast.success("课表时间已恢复默认配置");
  };

  const columns: Column<Course>[] = [
    { key: "code", header: "课程代码", render: (row) => <span className="font-mono-num">{row.code}</span> },
    { key: "name", header: "课程名称", render: (row) => <b>{row.name}</b> },
    { key: "teacher", header: "任课教师", render: (row) => row.teacher || "--" },
    { key: "time", header: "上课时间", render: (row) => row.time || "--" },
    { key: "place", header: "地点", render: (row) => row.place || "--" },
    { key: "capacity", header: "容量", render: (row) => `${row.selected}/${row.capacity}` },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
  ];

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="教学管理"
        title="课表管理"
        description="选择班级后配置每日节数、每次课节数与作息时间，课表按配置自动生成。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4">
          <SummaryCard label="当前班级" value={selectedClass?.code ?? "--"} />
          <SummaryCard label="课表课程" value={scheduledRows.length} />
          <SummaryCard label="每日总节数" value={`${configuredDailyPeriods}节`} />
          <SummaryCard label="超出配置" value={outOfRangeRows.length} tone={outOfRangeRows.length ? "red" : "black"} />
        </section>

        <FilterPanel title="课表筛选">
          <Select
            value={activeClassId}
            onChange={setClassId}
            aria-label="班级"
            options={classes.map((item) => ({ label: `${item.name} / ${item.majorName}`, value: item.id }))}
          />
          <Input placeholder="课程代码 / 名称 / 教师" value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} />
          <Button variant="secondary" onClick={() => setKeyword(keywordInput.trim())}>
            <Search className="h-4 w-4" />
            查询
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setKeywordInput("");
              setKeyword("");
            }}
          >
            重置
          </Button>
        </FilterPanel>

        <section className="nothing-card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5E0] bg-[#FBFBFA] px-3 py-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-bold text-[#111111]">班级周课表</h3>
                <StatusTag value={`${scheduledRows.length} 门`} />
              </div>
              <p className="mt-1 text-[11px] leading-5 text-[#6F6F68]">
                {selectedClass ? `${selectedClass.departmentName} / ${selectedClass.majorName} / ${selectedClass.name}` : "请选择班级后查看课表。"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-[7px] border border-[#E5E5E0] bg-white p-1">
                {[
                  { label: "整周", value: "all" },
                  { label: "单周", value: "odd" },
                  { label: "双周", value: "even" }
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => runViewTransition(() => setWeekMode(item.value as "all" | "odd" | "even"))}
                    className={cn(
                      "h-7 rounded-[5px] px-2 text-[11px] font-semibold text-[#6F6F68] transition",
                      weekMode === item.value && "bg-[#111111] text-white"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <StatusTag value={`${timeConfig.dailyPeriods}节/天`} />
              <StatusTag value={`${timeConfig.periodsPerBlock}节/次课`} />
              <Button variant="secondary" size="sm" onClick={resetSlots}>
                <Settings2 className="h-4 w-4" />
                恢复默认
              </Button>
            </div>
          </div>

          <div className="grid gap-4 p-3">
            <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["每日总节数", "dailyPeriods", "number"],
                  ["每次课节数", "periodsPerBlock", "number"],
                  ["首节开始", "firstStart", "time"],
                  ["单节分钟", "periodMinutes", "number"],
                  ["课间分钟", "breakMinutes", "number"],
                  ["长休后节次", "longBreakAfter", "number"],
                  ["长休分钟", "longBreakMinutes", "number"]
                ].map(([label, key, type]) => (
                  <label key={key} className="grid gap-1.5 text-[12px] font-semibold text-[#6F6F68]">
                    {label}
                    <Input
                      type={type}
                      value={timeConfig[key as keyof ScheduleTimeConfig]}
                      onChange={(event) => updateTimeConfig(key as keyof ScheduleTimeConfig, event.target.value)}
                      className="h-9 font-mono-num"
                    />
                  </label>
                ))}
              </div>

              <div className="grid content-start gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#111111]">
                  <Clock3 className="h-4 w-4 text-[#D71920]" />
                  生成结果
                </div>
                <KeyValueGrid
                  rows={[
                    ["默认模式", `${timeConfig.dailyPeriods} 节/天，${timeConfig.periodsPerBlock} 节/次课`],
                    ["课表行数", `${scheduleSlots.length} 行`],
                    ["时间范围", scheduleSlots.length ? `${scheduleSlots[0].start} - ${scheduleSlots.at(-1)?.end}` : "--"],
                    ["长休配置", Number(timeConfig.longBreakAfter) > 0 ? `第 ${timeConfig.longBreakAfter} 节后 ${timeConfig.longBreakMinutes} 分钟` : "未设置"]
                  ]}
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-[8px] border border-[#E5E5E0] bg-white scrollbar-thin">
              <div className="grid min-w-[720px]" style={{ gridTemplateColumns: `repeat(${scheduleSlots.length}, minmax(118px, 1fr))` }}>
                {scheduleSlots.map((slot) => (
                  <div key={slot.key} className="border-r border-[#E5E5E0] px-3 py-2 last:border-r-0">
                    <div className="font-mono-num text-[12px] font-bold text-[#111111]">{slot.label}</div>
                    <div className="mt-1 font-mono-num text-[11px] text-[#6F6F68]">
                      {slot.start}-{slot.end}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {outOfRangeRows.length ? (
              <div className="rounded-[8px] border border-[#D71920]/20 bg-[#D71920]/5 px-3 py-2 text-[12px] leading-5 text-[#8F1117]">
                有 {outOfRangeRows.length} 门课程排在第 {configuredDailyPeriods} 节之后，调高“每日总节数”后会显示在课表中。
              </div>
            ) : null}

            <ScheduleGrid
              courses={scheduledRows.slice(0, 80)}
              slots={scheduleSlots.map((slot) => ({ key: slot.key, label: slot.label, timeRange: `${slot.start}-${slot.end}` }))}
              weekMode={weekMode}
            />
          </div>
        </section>

        <DataTable data={rows} columns={columns} title="班级排课课程明细" pageSize={10} onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="课程排课详情"
        description={selected ? `${selected.code} / ${selected.name}` : undefined}
      >
        {selected ? (
          <KeyValueGrid
            rows={[
              ["课程", `${selected.code} ${selected.name}`],
              ["教师", selected.teacher || "--"],
              ["时间", selected.time || "--"],
              ["地点", selected.place || "--"],
              ["院系专业", `${selected.department || "--"} / ${selected.major || "--"}`],
              ["容量", `${selected.selected}/${selected.capacity}`],
              ["状态", <StatusTag value={selected.status} />]
            ]}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

function GradeQueryPreviewPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState<GradeItem | null>(null);
  const gradesReq = useRequest(
    async () => (await listGrades({ page: 1, pageSize: 200, q: keyword || undefined, status: status === "ALL" ? undefined : status })).items,
    [keyword, status]
  );
  const rows = gradesReq.data ?? [];
  const hasActiveFilter = Boolean(keyword) || status !== "ALL";
  const displayState: PageMode =
    mode !== "default" ? mode : gradesReq.loading ? "loading" : gradesReq.error ? "failure" : rows.length || hasActiveFilter ? "default" : "empty";
  const average = rows.length ? rows.reduce((sum, row) => sum + row.total, 0) / rows.length : 0;

  const columns: Column<GradeItem>[] = [
    { key: "studentId", header: "学号", render: (row) => <span className="font-mono-num">{row.studentId}</span> },
    { key: "studentName", header: "姓名", render: (row) => <b>{row.studentName}</b> },
    { key: "className", header: "班级", render: (row) => row.className },
    { key: "courseName", header: "课程", render: (row) => row.courseName },
    { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
    { key: "total", header: "总评", render: (row) => <span className="font-mono-num font-bold">{row.total}</span> },
    { key: "gpa", header: "绩点", render: (row) => <span className="font-mono-num">{row.gpa}</span> },
    { key: "passed", header: "结果", render: (row) => <StatusTag value={row.passed ? "通过" : "未通过"} /> },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
  ];

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="成绩考勤"
        title="成绩查询"
        description="按学生、课程、教师和审核状态查询后端成绩库记录。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4">
          <SummaryCard label="成绩记录" value={rows.length} />
          <SummaryCard label="平均总评" value={average.toFixed(1)} />
          <SummaryCard label="未通过" value={rows.filter((row) => !row.passed).length} tone="red" />
          <SummaryCard label="已发布" value={rows.filter((row) => row.status === "PUBLISHED").length} />
        </section>

        <FilterPanel title="成绩筛选">
          <Input placeholder="学号 / 姓名 / 课程 / 教师" value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} />
          <Select
            value={status}
            onChange={setStatus}
            aria-label="成绩状态"
            options={[
              { label: "全部状态", value: "ALL" },
              { label: "草稿", value: "DRAFT" },
              { label: "待审核", value: "SUBMITTED" },
              { label: "已通过", value: "APPROVED" },
              { label: "已退回", value: "REJECTED" },
              { label: "已发布", value: "PUBLISHED" }
            ]}
          />
          <Button variant="secondary" onClick={() => setKeyword(keywordInput.trim())}>
            <Search className="h-4 w-4" />
            查询
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setKeywordInput("");
              setKeyword("");
              setStatus("ALL");
            }}
          >
            重置
          </Button>
        </FilterPanel>

        <DataTable data={rows} columns={columns} title="成绩查询结果" pageSize={10} onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="成绩详情"
        description={selected ? `${selected.studentName} / ${selected.courseName}` : undefined}
      >
        {selected ? (
          <KeyValueGrid
            rows={[
              ["学生", `${selected.studentName} / ${selected.studentId}`],
              ["班级", selected.className],
              ["课程", `${selected.courseCode} ${selected.courseName}`],
              ["教师", selected.teacher || "--"],
              ["平时 / 期中 / 期末 / 实验", `${selected.regular} / ${selected.midterm} / ${selected.final} / ${selected.experiment}`],
              ["总评 / 绩点", `${selected.total} / ${selected.gpa}`],
              ["状态", <StatusTag value={localizeStatus(selected.status)} />],
              ["备注", selected.note || "--"]
            ]}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

interface MaintenanceDataset {
  id: string;
  name: string;
  source: string;
  permission: string;
  total: number | null;
  status: string;
  updatedAt: string;
  note: string;
}

interface MaintenanceTask {
  id: string;
  title: string;
  scope: string;
  owner: string;
  status: string;
  updatedAt: string;
  note: string;
}

function isToday(value: string | null | undefined) {
  if (!value) return false;
  return new Date(value).toDateString() === new Date().toDateString();
}

function compactId(value: string | null | undefined) {
  if (!value) return "--";
  return value.length > 18 ? `${value.slice(0, 8)}...${value.slice(-6)}` : value;
}

function stringifyDetails(value: unknown) {
  if (!value) return "--";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function getAuditGroup(action: string) {
  const text = action.toLowerCase();
  if (text.includes("login") || text.includes("logout") || text.includes("token")) return "认证";
  if (text.includes("user") || text.includes("role") || text.includes("permission")) return "账号权限";
  if (text.includes("grade")) return "成绩";
  if (text.includes("course") || text.includes("selection")) return "教学";
  if (text.includes("attendance")) return "考勤";
  if (text.includes("notification")) return "通知";
  return "系统";
}

function isHighRiskAudit(action: string) {
  const text = action.toLowerCase();
  return ["delete", "permission", "role", "password", "publish", "approve", "reject"].some((keyword) => text.includes(keyword));
}

function DataMaintenancePage() {
  const auth = useAuth();
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState<MaintenanceDataset | null>(null);
  const permissions = auth.user?.permissions ?? [];
  const roles = auth.user?.roles ?? [];
  const permissionKey = permissions.join("|");

  const canRead = (permission: string) => roles.includes("SUPER_ADMIN") || permissions.includes(permission);
  const maintenanceReq = useRequest(async () => {
    const specs = [
      { id: "students", name: "学生档案", source: "/students", permission: "students.read", run: () => listStudents({ page: 1, pageSize: 1 }) },
      { id: "teachers", name: "教师档案", source: "/teachers", permission: "courses.read", run: () => listTeachers({ page: 1, pageSize: 1 }) },
      { id: "courses", name: "课程库", source: "/courses", permission: "courses.read", run: () => listCourses({ page: 1, pageSize: 1 }) },
      { id: "classes", name: "班级组织", source: "/org/classes", permission: "students.read", run: () => listOrgClasses({ page: 1, pageSize: 1 }) },
      { id: "departments", name: "院系专业", source: "/org/departments", permission: "students.read", run: () => listOrgDepartments({ page: 1, pageSize: 1 }) },
      { id: "users", name: "用户账号", source: "/users", permission: "users.read", run: () => listUsers({ page: 1, pageSize: 1 }) },
      { id: "roles", name: "角色权限", source: "/roles", permission: "roles.read", run: () => listRoles({ page: 1, pageSize: 1 }) },
      { id: "permissions", name: "权限节点", source: "/permissions", permission: "permissions.read", run: () => listPermissions({ page: 1, pageSize: 1 }) }
    ];

    return Promise.all(
      specs.map(async (item): Promise<MaintenanceDataset> => {
        if (!canRead(item.permission)) {
          return {
            id: item.id,
            name: item.name,
            source: item.source,
            permission: item.permission,
            total: null,
            status: "无权限",
            updatedAt: new Date().toISOString(),
            note: "当前账号没有读取该数据域的权限"
          };
        }
        try {
          const result = await item.run();
          return {
            id: item.id,
            name: item.name,
            source: item.source,
            permission: item.permission,
            total: result.total,
            status: result.total > 0 ? "正常" : "空表",
            updatedAt: new Date().toISOString(),
            note: result.total > 0 ? "接口连通，分页统计正常" : "接口连通，但当前没有记录"
          };
        } catch (error) {
          return {
            id: item.id,
            name: item.name,
            source: item.source,
            permission: item.permission,
            total: null,
            status: "接口异常",
            updatedAt: new Date().toISOString(),
            note: error instanceof Error ? error.message : "读取失败"
          };
        }
      })
    );
  }, [permissionKey, roles.join("|")]);

  const datasets = maintenanceReq.data ?? [];
  const filteredDatasets = datasets.filter((item) => {
    const matchesKeyword = !keyword || [item.name, item.source, item.permission, item.note].some((value) => value.toLowerCase().includes(keyword.toLowerCase()));
    const matchesStatus = status === "ALL" || item.status === status;
    return matchesKeyword && matchesStatus;
  });
  const abnormalCount = datasets.filter((item) => item.status !== "正常").length;
  const totalRecords = datasets.reduce((sum, item) => sum + (item.total ?? 0), 0);
  const tasks: MaintenanceTask[] = [
    {
      id: "MNT-001",
      title: "主数据接口巡检",
      scope: "学生 / 教师 / 课程 / 班级",
      owner: auth.user?.name ?? "系统管理员",
      status: abnormalCount ? "需关注" : "通过",
      updatedAt: new Date().toISOString(),
      note: abnormalCount ? `${abnormalCount} 个数据域需要查看` : "核心接口均可读取"
    },
    {
      id: "MNT-002",
      title: "账号权限基线检查",
      scope: "用户 / 角色 / 权限",
      owner: "系统管理",
      status: datasets.some((item) => item.id === "users" && item.status === "正常") ? "通过" : "需关注",
      updatedAt: new Date().toISOString(),
      note: "核对账号、角色与权限节点是否可读取"
    },
    {
      id: "MNT-003",
      title: "维护清单导出",
      scope: "当前筛选结果",
      owner: "数据维护",
      status: "待执行",
      updatedAt: new Date().toISOString(),
      note: "导出本页巡检结果，不修改任何业务数据"
    }
  ];

  const exportMaintenance = () => {
    downloadCsv("maintenance-datasets.csv", [
      ["数据域", "接口", "权限", "记录数", "状态", "更新时间", "说明"],
      ...filteredDatasets.map((item) => [
        item.name,
        item.source,
        item.permission,
        item.total ?? "--",
        item.status,
        formatDateTime(item.updatedAt),
        item.note
      ])
    ]);
    toast.success(`已导出 ${filteredDatasets.length} 个数据域巡检结果`);
  };

  const displayState: PageMode = maintenanceReq.loading ? "loading" : maintenanceReq.error ? "failure" : "default";

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="系统管理"
        title="数据维护"
        description="集中查看核心业务数据域的接口连通、记录规模和权限覆盖情况；当前页面只做巡检与导出，不执行清空或删除。"
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="数据域" value={datasets.length} icon={<Settings2 className="h-4 w-4" />} />
          <SummaryCard label="记录总量" value={totalRecords} icon={<ReceiptText className="h-4 w-4" />} />
          <SummaryCard label="需关注" value={abnormalCount} tone={abnormalCount ? "red" : "black"} icon={<ShieldAlert className="h-4 w-4" />} />
          <SummaryCard label="本次巡检" value={formatDateTime(new Date().toISOString()).slice(11, 16)} icon={<Clock3 className="h-4 w-4" />} />
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Button onClick={() => void maintenanceReq.reload()}>
              <Wrench className="h-4 w-4" />
              重新巡检
            </Button>
            <Button variant="secondary" onClick={exportMaintenance}>
              <Download className="h-4 w-4" />
              导出维护清单
            </Button>
            <Button variant="secondary" onClick={() => toast.success("已生成巡检摘要，未修改任何业务数据")}>
              <Save className="h-4 w-4" />
              生成巡检摘要
            </Button>
          </div>
          <span className="text-[12px] text-[#6F6F68]">危险维护动作未开放自动执行，避免误删或清空数据。</span>
        </ActionToolbar>

        <FilterPanel title="维护筛选">
          <Input
            className="min-w-[260px] flex-1"
            placeholder="搜索数据域、接口或权限"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setKeyword(keywordInput.trim());
            }}
          />
          <Select
            className="min-w-[180px] flex-none"
            value={status}
            onChange={setStatus}
            aria-label="维护状态"
            options={[
              { label: "全部状态", value: "ALL" },
              { label: "正常", value: "正常" },
              { label: "需关注", value: "接口异常" },
              { label: "无权限", value: "无权限" },
              { label: "空表", value: "空表" }
            ]}
          />
          <Button onClick={() => setKeyword(keywordInput.trim())}>
            <Search className="h-4 w-4" />
            查询
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setKeywordInput("");
              setKeyword("");
              setStatus("ALL");
            }}
          >
            重置
          </Button>
        </FilterPanel>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <DataTable
            data={filteredDatasets}
            title="数据域维护清单"
            pageSize={10}
            onRowClick={setSelected}
            columns={[
              { key: "name", header: "数据域", render: (row) => <b>{row.name}</b> },
              { key: "source", header: "接口", render: (row) => <span className="font-mono-num">{row.source}</span> },
              { key: "total", header: "记录数", render: (row) => <span className="font-mono-num font-bold">{row.total ?? "--"}</span>, className: "w-24" },
              { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} />, className: "w-28" },
              { key: "permission", header: "所需权限", render: (row) => row.permission },
              { key: "updatedAt", header: "更新时间", render: (row) => formatDateTime(row.updatedAt), className: "w-36" },
              { key: "note", header: "说明", render: (row) => row.note }
            ]}
          />
          <div className="grid gap-5">
            <DataTable
              data={tasks}
              title="维护任务"
              pageSize={4}
              columns={[
                { key: "title", header: "任务", render: (row) => <b>{row.title}</b> },
                { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
              ]}
            />
            <MetricList
              title="巡检任务"
              rows={tasks.map((item) => ({ name: item.title, value: item.status, meta: item.scope }))}
              onClick={(name) => {
                const task = tasks.find((item) => item.title === name);
                if (task) toast.info(`${task.title}：${task.note}`);
              }}
            />
          </div>
        </section>
      </PageStateBoundary>

      <DetailDrawer open={!!selected} onOpenChange={(open) => !open && setSelected(null)} title="数据域详情" description={selected?.source}>
        {selected ? (
          <KeyValueGrid
            rows={[
              ["数据域", selected.name],
              ["接口", selected.source],
              ["所需权限", selected.permission],
              ["记录数", selected.total ?? "--"],
              ["状态", <StatusTag value={selected.status} />],
              ["说明", selected.note],
              ["更新时间", formatDateTime(selected.updatedAt)]
            ]}
          />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

function OperationLogsPage() {
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [group, setGroup] = useState("ALL");
  const [selected, setSelected] = useState<AuditLogRecord | null>(null);
  const query = useMemo(() => ({ page: 1, pageSize: 200, q: keyword || undefined }), [keyword]);
  const logsReq = useRequest(() => listAuditLogs(query), [query]);
  const rows = logsReq.data?.items ?? [];
  const filteredRows = rows.filter((item) => group === "ALL" || getAuditGroup(item.action) === group);
  const groups = Array.from(new Set(rows.map((item) => getAuditGroup(item.action))));
  const highRiskCount = filteredRows.filter((item) => isHighRiskAudit(item.action)).length;
  const todayCount = filteredRows.filter((item) => isToday(item.createdAt)).length;
  const displayState: PageMode = logsReq.loading ? "loading" : logsReq.error ? "failure" : filteredRows.length ? "default" : keyword || group !== "ALL" ? "noResult" : "empty";

  const exportLogs = () => {
    downloadCsv("operation-logs.csv", [
      ["时间", "分组", "动作", "对象类型", "对象ID", "操作者", "IP", "路径", "详情"],
      ...filteredRows.map((row) => [
        formatDateTime(row.createdAt),
        getAuditGroup(row.action),
        row.action,
        row.targetType ?? "",
        row.targetId ?? "",
        row.actorId ?? "",
        row.ip ?? "",
        row.path ?? "",
        stringifyDetails(row.details)
      ])
    ]);
    toast.success(`已导出 ${filteredRows.length} 条操作日志`);
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="系统管理"
        title="操作日志"
        description="查看登录、账号权限、成绩、选课、考勤和通知等关键操作审计记录，支持按关键词和业务分组筛选。"
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="日志总数" value={logsReq.data?.total ?? rows.length} icon={<MessageSquareText className="h-4 w-4" />} />
          <SummaryCard label="当前筛选" value={filteredRows.length} icon={<Search className="h-4 w-4" />} />
          <SummaryCard label="今日操作" value={todayCount} icon={<Clock3 className="h-4 w-4" />} />
          <SummaryCard label="敏感操作" value={highRiskCount} tone={highRiskCount ? "red" : "black"} icon={<ShieldAlert className="h-4 w-4" />} />
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Button onClick={() => void logsReq.reload()}>
              <Wrench className="h-4 w-4" />
              刷新日志
            </Button>
            <Button variant="secondary" onClick={exportLogs} disabled={!filteredRows.length}>
              <Download className="h-4 w-4" />
              导出当前日志
            </Button>
          </div>
          <span className="text-[12px] text-[#6F6F68]">数据来自后端 /audit-logs 审计表。</span>
        </ActionToolbar>

        <FilterPanel title="日志筛选">
          <Input
            className="min-w-[260px] flex-1"
            placeholder="搜索动作、对象类型"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setKeyword(keywordInput.trim());
            }}
          />
          <Select
            className="min-w-[180px] flex-none"
            value={group}
            onChange={setGroup}
            aria-label="日志分组"
            options={[{ label: "全部分组", value: "ALL" }, ...groups.map((value) => ({ label: value, value }))]}
          />
          <Button onClick={() => setKeyword(keywordInput.trim())}>
            <Search className="h-4 w-4" />
            查询
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setKeywordInput("");
              setKeyword("");
              setGroup("ALL");
            }}
          >
            重置
          </Button>
        </FilterPanel>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <DataTable
            data={filteredRows}
            title="操作日志列表"
            pageSize={12}
            onRowClick={setSelected}
            columns={[
              { key: "createdAt", header: "时间", render: (row) => formatDateTime(row.createdAt), className: "w-36" },
              { key: "group", header: "分组", render: (row) => <StatusTag value={getAuditGroup(row.action)} />, className: "w-24" },
              { key: "action", header: "动作", render: (row) => <b>{row.action}</b> },
              { key: "targetType", header: "对象", render: (row) => `${row.targetType ?? "--"} / ${compactId(row.targetId)}` },
              { key: "actorId", header: "操作者", render: (row) => compactId(row.actorId), className: "w-32" },
              { key: "ip", header: "IP", render: (row) => row.ip ?? "--", className: "hidden 2xl:table-cell" },
              {
                key: "risk",
                header: "风险",
                render: (row) => <StatusTag value={isHighRiskAudit(row.action) ? "需关注" : "常规"} />,
                className: "w-24"
              }
            ]}
          />
          <div className="grid gap-5">
            <MetricList
              title="操作分布"
              rows={groups.map((item) => ({ name: item, value: rows.filter((row) => getAuditGroup(row.action) === item).length, meta: "审计记录" }))}
              onClick={setGroup}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D71920]" />
                <h3 className="text-[15px] font-bold">审计口径</h3>
              </div>
              <div className="grid gap-2 text-[12px] leading-5 text-[#6F6F68]">
                {["登录登出与令牌刷新", "用户、角色、权限变更", "成绩审核、发布与权重配置", "选课、考勤、通知等业务写入"].map((item, index) => (
                  <div key={item} className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
                    <span className="font-mono-num font-bold text-[#D71920]">{index + 1}</span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>
      </PageStateBoundary>

      <DetailDrawer open={!!selected} onOpenChange={(open) => !open && setSelected(null)} title="操作日志详情" description={selected?.action}>
        {selected ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["动作", selected.action],
                ["分组", getAuditGroup(selected.action)],
                ["操作者", selected.actorId ?? "--"],
                ["对象", `${selected.targetType ?? "--"} / ${selected.targetId ?? "--"}`],
                ["IP", selected.ip ?? "--"],
                ["路径", selected.path ?? "--"],
                ["方法", selected.method ?? "--"],
                ["时间", formatDateTime(selected.createdAt)]
              ]}
            />
            <pre className="max-h-[280px] overflow-auto rounded-[8px] border border-[#E5E5E0] bg-[#111111] p-3 text-[12px] leading-5 text-white scrollbar-thin">
              {stringifyDetails(selected.details)}
            </pre>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}

function DisconnectedPreviewPage({ module }: { module: string | undefined }) {
  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="功能模块"
        title="模块暂未接入"
        description="当前路由没有绑定正式业务接口，因此不展示模拟按钮，避免把预览动作误认为真实处理。"
      />
      <section className="nothing-card grid min-h-[320px] place-items-center p-8">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#E5E5E0] bg-[#F7F7F5] text-[#D71920]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h3 className="mb-2 text-[18px] font-bold text-[#111111]">{module ?? "未知模块"}</h3>
          <p className="text-[13px] leading-6 text-[#6F6F68]">请从左侧进入已接入真实接口的学生、教师、课程、班级、院系专业或通知公告页面。</p>
        </div>
      </section>
    </div>
  );
}

function LegacyPreviewPage({ module, readonlyNotice }: { module: string | undefined; readonlyNotice: boolean }) {
  const [mode, setMode] = useState<PageMode>("default");
  const [selectedRecord, setSelectedRecord] = useState<DailyRecord | null>(null);
  const config = dailyModuleConfigs[module ?? ""];
  const sideFlow = readonlyNotice ? ["系统公告", "服务通知", "阅读留痕"] : ["学生端/家长端可见", "辅导员初审", "学院复核", "归档并进入审计"];

  if (!config) return <DisconnectedPreviewPage module={module} />;

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.description}
        actions={readonlyNotice ? undefined : <StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={mode}>
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {config.summaries.map((item) => (
            <SummaryCard key={item.label} label={item.label} value={item.value} tone={item.tone} icon={item.icon} />
          ))}
        </section>

        {config.actions.length ? (
          <ActionToolbar>
            <div className="flex flex-wrap gap-2">
              {config.actions.map((action) => (
                <Button key={action} variant={action.includes("导出") ? "secondary" : "default"} onClick={() => toast.success(`${action} 已进入处理队列`)}>
                  {action.includes("导出") ? <Download className="h-4 w-4" /> : config.icon}
                  {action}
                </Button>
              ))}
            </div>
            <span className="text-[12px] text-[#6F6F68]">日常管理已拆成具体业务队列，可继续接入正式接口。</span>
          </ActionToolbar>
        ) : (
          <section className="nothing-card flex flex-wrap items-center justify-between gap-2 p-2.5">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#111111]">
              <MessageSquareText className="h-4 w-4 text-[#D71920]" />
              只读通知
            </div>
            <span className="text-[12px] text-[#6F6F68]">学生端与家长端仅查看公告，不开放发布或后台处理动作。</span>
          </section>
        )}

        <section className="grid gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <DataTable
              data={config.rows}
              title={`${config.title}列表`}
              onRowClick={setSelectedRecord}
              columns={[
                { key: "id", header: "编号", render: (row) => <span className="font-mono-num">{row.id}</span> },
                { key: "title", header: "事项", render: (row) => <b>{row.title}</b> },
                { key: "target", header: "对象", render: (row) => row.target },
                { key: "owner", header: config.title === "通知公告" ? "发布范围" : "责任人", render: (row) => row.owner },
                { key: "amount", header: "金额/说明", render: (row) => row.amount ?? row.note },
                { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
                { key: "time", header: "更新时间", render: (row) => row.updatedAt },
                {
                  key: "action",
                  header: "操作",
                  render: (row) => (
                    <Button size="sm" variant="secondary" onClick={() => setSelectedRecord(row)}>
                      查看
                    </Button>
                  )
                }
              ]}
            />
          </div>
          <div className="grid gap-5 xl:col-span-4">
            <MetricList
              title={config.metricTitle}
              rows={config.rows.map((item) => ({ name: item.title, value: item.status, meta: item.owner }))}
              onClick={(name) => setSelectedRecord(config.rows.find((item) => item.title === name) ?? null)}
            />
            <section className="nothing-card p-4">
              <div className="mb-3 flex items-center gap-2">
                {readonlyNotice ? <MessageSquareText className="h-4 w-4 text-[#D71920]" /> : <ShieldAlert className="h-4 w-4 text-[#D71920]" />}
                <h3 className="text-[15px] font-bold">{readonlyNotice ? "通知状态" : "业务闭环"}</h3>
              </div>
              <div className="grid gap-2 text-[12px] leading-5 text-[#6F6F68]">
                {sideFlow.map((item, index) => (
                  <div key={item} className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
                    <span className="font-mono-num font-bold text-[#D71920]">{index + 1}</span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>
      </PageStateBoundary>
      <DetailDrawer
        open={!!selectedRecord}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
        title="记录详情"
        description={selectedRecord?.id}
      >
        {selectedRecord ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["事项", selectedRecord.title],
                ["对象", selectedRecord.target],
                ["责任人", selectedRecord.owner],
                ["状态", <StatusTag value={selectedRecord.status} />],
                ["金额/说明", selectedRecord.amount ?? selectedRecord.note],
                ["更新时间", selectedRecord.updatedAt]
              ]}
            />
            {readonlyNotice ? (
              <div className="rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-2 text-[12px] text-[#6F6F68]">当前账号仅可查看通知内容。</div>
            ) : (
              <ActionToolbar>
                <Button onClick={() => toast.success("处理意见已保存")}>
                  <Save className="h-4 w-4" />
                  保存处理意见
                </Button>
                <Button variant="secondary" onClick={() => toast.success("已推送给相关人员")}>
                  <MessageSquareText className="h-4 w-4" />
                  推送提醒
                </Button>
              </ActionToolbar>
            )}
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}

export function PreviewPage() {
  const { module } = useParams();
  const auth = useAuth();
  const readonlyNotice = module === "notices" && isPortalNoticeViewer(auth.user);

  if (module === "notices") return <NoticeManagementPage readonly={readonlyNotice} />;
  if (module === "classes") return <ClassManagementPage />;
  if (module === "departments") return <DepartmentMajorManagementPage />;
  if (module === "schedules") return <ScheduleManagementPreviewPage />;
  if (module === "grade-query") return <GradeQueryPreviewPage />;
  if (module === "maintenance") return <DataMaintenancePage />;
  if (module === "logs") return <OperationLogsPage />;
  if (isRealDailyModule(module)) return <RealDailyModulePage module={module} />;
  return <LegacyPreviewPage module={module} readonlyNotice={readonlyNotice} />;
}

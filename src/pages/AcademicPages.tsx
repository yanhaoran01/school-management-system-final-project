import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  BookOpenCheck,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Download,
  FileWarning,
  LayoutGrid,
  ListFilter,
  PanelRightOpen,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Rows3,
  Save,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users2
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ActionToolbar,
  ApprovalActions,
  ApprovalTimeline,
  ChartCard,
  ConfirmDialog,
  CourseCard,
  DataTable,
  DetailDrawer,
  FilterPanel,
  GradeInputTable,
  KeyValueGrid,
  PageHeader,
  PageStateBoundary,
  RefreshButton,
  ScheduleGrid,
  StateSwitcher,
  StatusTag,
  StudentIdentityCard,
  SummaryCard
} from "@/components/domain/CoreComponents";
import type { AttendanceRecord, Column, Course, CourseScheduleInfo, GradeRecord, GradeWeightConfig, PageMode } from "@/types";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  approveReviewRequest,
  batchSaveGrades,
  createCourse,
  deleteCourse,
  dropCourse,
  enrollCourse,
  getCourseConflicts,
  getCourseStudents,
  getGradeComponents,
  getAttendanceSession,
  getAttendanceSummary,
  getStudentOptions,
  exportAttendanceAnomalies,
  issueAttendanceQr,
  listAttendanceSessions,
  listLeaveRequests,
  listAvailableCourses,
  listCourseSelectionBatches,
  listCourseSelectionRules,
  listCourses,
  listAcademicChanges,
  listMySchedule,
  listTeachers,
  listGradeReviewRequests,
  listGrades,
  publishReviewRequest,
  rejectReviewRequest,
  saveGradeComponents,
  type SaveCoursePayload,
  type ScheduleItem,
  type AttendanceSessionItem,
  type LeaveRequestItem,
  type GradeItem,
  submitGradeReview,
  updateAttendanceRecord,
  updateCourse,
  submitAcademicChangeAction,
  submitLeaveRequestAction,
  type AcademicChangeItem
} from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import { useAuth } from "@/contexts/AuthContext";
import { formatDateTime, localizeStatus } from "@/lib/display";
import { cn } from "@/lib/utils";

const DEFAULT_GRADE_WEIGHTS: GradeWeightConfig = { regular: 30, midterm: 20, final: 50, experiment: 0 };

function gradeWeightTotal(weights: GradeWeightConfig) {
  return weights.regular + weights.midterm + weights.final + weights.experiment;
}

function componentsToWeights(components: Array<{ name: string; weight: number; orderNo: number }>): GradeWeightConfig {
  return components.reduce<GradeWeightConfig>((weights, component) => {
    if (component.name.includes("平时") || component.orderNo === 1) weights.regular = component.weight;
    if (component.name.includes("期中") || component.orderNo === 2) weights.midterm = component.weight;
    if (component.name.includes("期末") || component.orderNo === 3) weights.final = component.weight;
    if (component.name.includes("实验") || component.orderNo === 4) weights.experiment = component.weight;
    return weights;
  }, { ...DEFAULT_GRADE_WEIGHTS });
}

function weightsToComponents(weights: GradeWeightConfig) {
  return [
    { name: "平时", weight: weights.regular, orderNo: 1, isRequired: true },
    { name: "期中", weight: weights.midterm, orderNo: 2, isRequired: true },
    { name: "期末", weight: weights.final, orderNo: 3, isRequired: true },
    { name: "实验", weight: weights.experiment, orderNo: 4, isRequired: weights.experiment > 0 }
  ];
}

function weekdayLabel(day: number) {
  const map = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return map[day] ?? "周?";
}

function getDisplayState(mode: PageMode, loading: boolean, error: unknown, hasData: boolean, hasResult?: boolean): PageMode {
  if (mode !== "default") return mode;
  if (loading) return "loading";
  if (error) return "failure";
  if (!hasData) return "empty";
  if (hasResult === false) return "noResult";
  return "default";
}

function safeText(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function safeNumber(value: unknown, fallback = 0) {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function safeTextList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => safeText(item, "")).filter(Boolean);
}

function safeTimeline(value: unknown): AcademicChangeItem["timeline"] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => ({
    node: safeText(item?.node, "--"),
    actor: safeText(item?.actor, "--"),
    time: safeText(item?.time, "--"),
    result: safeText(item?.result, "--")
  }));
}

function safeSchedules(value: unknown): CourseScheduleInfo[] {
  if (!Array.isArray(value)) return [];
  return value.map((schedule) => ({
    weekday: safeNumber(schedule?.weekday, 0),
    startPeriod: safeNumber(schedule?.startPeriod, 0),
    endPeriod: safeNumber(schedule?.endPeriod, 0),
    place: safeText(schedule?.place, ""),
    weekPattern: typeof schedule?.weekPattern === "string" ? schedule.weekPattern : null,
    weekStart: schedule?.weekStart == null ? null : safeNumber(schedule.weekStart, 0),
    weekEnd: schedule?.weekEnd == null ? null : safeNumber(schedule.weekEnd, 0)
  }));
}

function normalizeSelectionCourse(course: Course): Course {
  const selected = Math.max(0, safeNumber(course.selected ?? course.selectedCount, 0));
  const capacity = Math.max(0, safeNumber(course.capacity, 0));

  return {
    ...course,
    id: safeText(course.id, ""),
    code: safeText(course.code ?? course.courseCode, "--"),
    courseCode: safeText(course.courseCode ?? course.code, "--"),
    name: safeText(course.name, "未命名课程"),
    type: safeText(course.type, "未分类") as Course["type"],
    credit: safeNumber(course.credit, 0),
    hours: safeNumber(course.hours, 0),
    teacher: safeText(course.teacher, ""),
    time: safeText(course.time, ""),
    place: safeText(course.place, ""),
    capacity,
    selected,
    selectedCount: selected,
    scheduleCount: Math.max(0, safeNumber(course.scheduleCount, safeSchedules(course.schedules).length)),
    periodCount: Math.max(0, safeNumber(course.periodCount, 0)),
    status: safeText(course.status, "正常") as Course["status"],
    department: safeText(course.department, ""),
    major: safeText(course.major, ""),
    term: safeText(course.term, ""),
    conflictReason: safeText(course.conflictReason, ""),
    canDrop: course.canDrop ?? true,
    schedules: safeSchedules(course.schedules)
  };
}

function normalizeScheduleItem(item: ScheduleItem): ScheduleItem {
  return {
    ...item,
    enrollmentId: safeText(item.enrollmentId, safeText(item.courseId, "")),
    courseId: safeText(item.courseId, ""),
    code: safeText(item.code, "--"),
    name: safeText(item.name, "未命名课程"),
    teacher: safeText(item.teacher, ""),
    credit: safeNumber(item.credit, 0),
    schedules: safeSchedules(item.schedules),
    selectedAt: safeText(item.selectedAt, "")
  };
}

const ADMIN_SELECTION_ROLES = ["SUPER_ADMIN", "ACADEMIC_ADMIN"] as const;
const EMPTY_SELECTION_PAGE = { items: [], page: 1, pageSize: 24, total: 0, totalPages: 0 };

function hasSelectionManagerRole(roles: string[]) {
  return roles.some((role) => ADMIN_SELECTION_ROLES.includes(role as (typeof ADMIN_SELECTION_ROLES)[number]));
}

function SelectionRoleFallback({
  title,
  description,
  actionLabel,
  onAction
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="grid gap-4">
      <PageHeader eyebrow="选课管理" title={title} description={description} />
      <div className="nothing-card flex min-h-[360px] items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#E5E5E0] bg-[#F7F7F5] text-[#D71920]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h3 className="text-[18px] font-bold text-[#111111]">{title}</h3>
          <p className="mt-2 text-[13px] leading-6 text-[#6F6F68]">{description}</p>
          <Button className="mt-4" onClick={onAction}>
            <PanelRightOpen className="h-4 w-4" />
            {actionLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

function AdminSelectionCourseCard({
  course,
  active,
  onSelect
}: {
  course: Course;
  active: boolean;
  onSelect: () => void;
}) {
  const occupancy = Math.min(100, Math.round((course.selected / Math.max(course.capacity, 1)) * 100));
  const nearFull = occupancy >= 90;
  const hasConflict = course.status === "冲突" || !!course.conflictReason;

  return (
    <article
      onClick={onSelect}
      className={cn(
        "nothing-card flex h-full min-w-0 cursor-pointer flex-col gap-2 p-2.5 text-left transition duration-150 hover:-translate-y-0.5",
        active ? "border-[#111111] shadow-[0_0_0_1px_rgba(17,17,17,0.06)]" : "border-[#E5E5E0]"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono-num text-[11px] text-[#6F6F68]">{course.code}</div>
          <h3 className="mt-1 line-clamp-2 text-[13px] font-bold leading-5 text-[#111111]">{course.name}</h3>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          <StatusTag value={course.type} />
          <StatusTag value={course.status} />
        </div>
      </div>

      <div className="grid gap-0.5 text-[11px] leading-5 text-[#6F6F68]">
        <div className="flex items-center justify-between gap-3">
          <span>任课教师</span>
          <span className="truncate text-right font-semibold text-[#111111]">{course.teacher || "--"}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>上课时间</span>
          <span className="truncate text-right font-semibold text-[#111111]">{course.time || "--"}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>上课地点</span>
          <span className="truncate text-right font-semibold text-[#111111]">{course.place || "--"}</span>
        </div>
      </div>

      <div className="grid gap-1">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#6F6F68]">
          <span>容量占用率</span>
          <span className={cn("font-mono-num", nearFull && "text-[#D71920]")}>{occupancy}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#EFEFEB]">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              hasConflict ? "bg-[#D71920]" : nearFull ? "bg-[#111111]" : "bg-[#6F6F68]"
            )}
            style={{ width: `${occupancy}%` }}
          />
        </div>
      </div>

      {course.conflictReason ? (
        <div className="rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] px-2 py-1.5 text-[11px] leading-5 text-[#6F6F68]">
          冲突说明：{course.conflictReason}
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-1.5 pt-0.5">
        <div className="flex min-w-0 items-center gap-1 text-[11px] text-[#6F6F68]">
          <Users2 className="h-3.5 w-3.5 text-[#111111]" />
          <span className="truncate">
            已选 {course.selected}/{course.capacity}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-1 text-[11px] text-[#6F6F68]">
          <Rows3 className="h-3.5 w-3.5 text-[#111111]" />
          <span className="truncate">{course.periodCount ?? 0} 节/周</span>
        </div>
        <Button
          size="sm"
          variant={active ? "default" : "secondary"}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
        >
          {active ? <PanelRightOpen className="h-4 w-4" /> : <Users2 className="h-4 w-4" />}
          {active ? "当前查看" : "查看名单"}
        </Button>
      </div>
    </article>
  );
}

export function StudentChangePage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [selected, setSelected] = useState<AcademicChangeItem | null>(null);
  const [keyword, setKeyword] = useState("");
  const [changeType, setChangeType] = useState("全部异动类型");
  const [changeStatus, setChangeStatus] = useState("全部状态");
  const [changeNode, setChangeNode] = useState("当前节点");
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const approvalsReq = useRequest(() => listAcademicChanges({ page: 1, pageSize: 100, q: keyword || undefined }), [keyword]);
  const approvals = approvalsReq.data?.items ?? [];

  const filteredApprovals = useMemo(
    () =>
      approvals.filter((item) => {
        const keywordHit =
          !keyword ||
          item.id.toLowerCase().includes(keyword.toLowerCase()) ||
          item.studentName.toLowerCase().includes(keyword.toLowerCase()) ||
          item.studentId.toLowerCase().includes(keyword.toLowerCase());
        const typeHit = changeType === "全部异动类型" || item.type === changeType;
        const statusHit = changeStatus === "全部状态" || item.status === changeStatus;
        const nodeHit = changeNode === "当前节点" || item.node === changeNode;
        return keywordHit && typeHit && statusHit && nodeHit;
      }),
    [approvals, changeNode, changeStatus, changeType]
  );
  const displayState = getDisplayState(mode, approvalsReq.loading, approvalsReq.error, approvals.length > 0, filteredApprovals.length > 0);

  const columns: Column<AcademicChangeItem>[] = [
    { key: "id", header: "申请编号", render: (row) => <span className="font-mono-num">{row.id}</span> },
    { key: "studentName", header: "学生姓名", render: (row) => row.studentName },
    { key: "studentId", header: "学号", render: (row) => <span className="font-mono-num">{row.studentId}</span> },
    { key: "type", header: "异动类型", render: (row) => <StatusTag value={row.type} /> },
    { key: "from", header: "原院系/专业/班级", render: (row) => row.from },
    { key: "to", header: "目标院系/专业/班级", render: (row) => row.to },
    { key: "node", header: "当前节点", render: (row) => row.node },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
    { key: "appliedAt", header: "申请时间", render: (row) => row.appliedAt },
    {
      key: "action",
      header: "操作",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setSelected(row)}>
          审批
        </Button>
      )
    }
  ];

  const statusRows = [
    "全部",
    "待辅导员审核",
    "待院系审核",
    "待教务处审核",
    "已通过",
    "已驳回",
    "已撤销"
  ];
  const statusIcons = {
    全部: <ListFilter />,
    待辅导员审核: <UserCheck />,
    待院系审核: <ShieldCheck />,
    待教务处审核: <BookOpenCheck />,
    已通过: <CheckCircle2 />,
    已驳回: <FileWarning />,
    已撤销: <ArrowRightLeft />
  } as const;

  return (
    <div className="grid gap-4">
      <PageHeader
        eyebrow="学籍异动"
        title="学籍异动审批"
        description="保留现有审批交互体验，支持按节点与状态筛选，快速进入右侧审批抽屉。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          {statusRows.map((label) => (
            <SummaryCard
              key={label}
              label={label}
              value={label === "全部" ? approvals.length : approvals.filter((item) => item.status === label).length}
              icon={statusIcons[label as keyof typeof statusIcons]}
              tone={label.includes("驳回") ? "red" : "black"}
            />
          ))}
        </section>

        <FilterPanel>
          <Input placeholder="申请编号 / 学生姓名 / 学号" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
          <Select
            value={changeType}
            onChange={setChangeType}
            aria-label="异动类型"
            options={["全部异动类型", "转专业", "休学", "复学", "退学"].map((label) => ({ label, value: label }))}
          />
          <Select
            value={changeStatus}
            onChange={setChangeStatus}
            aria-label="状态"
            options={["全部状态", "待辅导员审核", "待院系审核", "待教务处审核", "已通过", "已驳回", "已撤销"].map((label) => ({
              label,
              value: label
            }))}
          />
          <Select
            value={changeNode}
            onChange={setChangeNode}
            aria-label="当前节点"
            options={["当前节点", "辅导员审核", "院系审核", "教务处审核", "已通过", "已驳回", "已撤销", "已转交"].map((label) => ({ label, value: label }))}
          />
          <Button onClick={() => void approvalsReq.reload()}>
            <RefreshCw className="h-4 w-4" />
            刷新
          </Button>
        </FilterPanel>

        <DataTable data={filteredApprovals} columns={columns} title="学籍异动申请表" onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="审批处理"
        description={selected?.id}
        width="min(92vw, 720px)"
      >
        {selected ? (
          <div className="grid gap-4">
            <StudentIdentityCard student={selected.student} />
            <KeyValueGrid
              rows={[
                ["异动前信息", selected.from],
                ["异动后信息", selected.to],
                ["申请原因", selected.reason],
                ["附件材料", safeTextList(selected.attachments).join(" / ") || "--"]
              ]}
            />
            <ApprovalTimeline items={safeTimeline(selected.timeline)} />
            <ApprovalActions
              onAction={async (action, comment) => {
                if (actionSubmitting) return;
                setActionSubmitting(true);
                try {
                  const updated = await submitAcademicChangeAction(selected.uuid, {
                    action: action as "通过" | "驳回" | "转交" | "撤销",
                    comment
                  });
                  setSelected(updated);
                  await approvalsReq.reload();
                  toast.success(`已提交审批动作：${action}`);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "审批提交失败");
                } finally {
                  setActionSubmitting(false);
                }
              }}
            />
          </div>
        ) : null}
      </DetailDrawer>

    </div>
  );
}

type CourseFormMode = "create" | "edit";

interface CourseFormState {
  courseCode: string;
  name: string;
  courseType: NonNullable<SaveCoursePayload["courseType"]>;
  credit: string;
  hours: string;
  capacity: string;
  status: NonNullable<SaveCoursePayload["status"]>;
  departmentId: string;
  majorId: string;
  primaryTeacherId: string;
  description: string;
  schedules: CourseScheduleDraft[];
}

interface CourseScheduleDraft {
  weekday: string;
  startPeriod: string;
  endPeriod: string;
  place: string;
  weekPattern: string;
  weekStart: string;
  weekEnd: string;
}

const COURSE_TYPES: Array<{ value: NonNullable<SaveCoursePayload["courseType"]>; label: string }> = [
  { value: "REQUIRED", label: "必修" },
  { value: "ELECTIVE", label: "选修" },
  { value: "PRACTICE", label: "实践" }
];

const COURSE_STATUSES: Array<{ value: NonNullable<SaveCoursePayload["status"]>; label: string }> = [
  { value: "NORMAL", label: "正常" },
  { value: "FULL", label: "已满" },
  { value: "CONFLICT", label: "冲突" },
  { value: "UNASSIGNED_TEACHER", label: "未分配教师" },
  { value: "DISABLED", label: "停用" }
];

const WEEKDAY_OPTIONS = [
  { value: "1", label: "周一" },
  { value: "2", label: "周二" },
  { value: "3", label: "周三" },
  { value: "4", label: "周四" },
  { value: "5", label: "周五" },
  { value: "6", label: "周六" },
  { value: "7", label: "周日" }
];

const PERIOD_OPTIONS = Array.from({ length: 14 }, (_, index) => {
  const value = String(index + 1);
  return { value, label: `第 ${value} 节` };
});

const DEFAULT_COURSE_SCHEDULE: CourseScheduleDraft = {
  weekday: "1",
  startPeriod: "1",
  endPeriod: "2",
  place: "",
  weekPattern: "1-16周",
  weekStart: "1",
  weekEnd: "16"
};

function courseTypeCode(course?: Course | null): CourseFormState["courseType"] {
  if (course?.courseType) return course.courseType;
  return COURSE_TYPES.find((item) => item.label === course?.type)?.value ?? "REQUIRED";
}

function courseStatusCode(course?: Course | null): CourseFormState["status"] {
  if (course?.statusCode) return course.statusCode;
  return COURSE_STATUSES.find((item) => item.label === course?.status)?.value ?? "NORMAL";
}

function buildCourseForm(course?: Course | null): CourseFormState {
  return {
    courseCode: course?.courseCode ?? course?.code ?? "",
    name: course?.name ?? "",
    courseType: courseTypeCode(course),
    credit: String(course?.credit ?? 2),
    hours: String(course?.hours ?? 32),
    capacity: String(course?.capacity ?? 60),
    status: courseStatusCode(course),
    departmentId: course?.departmentId ?? "",
    majorId: course?.majorId ?? "",
    primaryTeacherId: course?.teacherId ?? "",
    description: "",
    schedules: course?.schedules?.length
      ? course.schedules.map((schedule) => ({
          weekday: String(schedule.weekday),
          startPeriod: String(schedule.startPeriod),
          endPeriod: String(schedule.endPeriod),
          place: schedule.place ?? "",
          weekPattern: schedule.weekPattern ?? "",
          weekStart: String(schedule.weekStart ?? ""),
          weekEnd: String(schedule.weekEnd ?? "")
        }))
      : [{ ...DEFAULT_COURSE_SCHEDULE }]
  };
}

function CourseForm({
  mode,
  course,
  departments,
  majors,
  teachers,
  submitLabel,
  onSubmit
}: {
  mode: CourseFormMode;
  course?: Course | null;
  departments: Array<{ id: string; name: string }>;
  majors: Array<{ id: string; name: string; departmentId?: string }>;
  teachers: Array<{ id: string; name: string; departmentId: string; title?: string }>;
  submitLabel: string;
  onSubmit: (payload: SaveCoursePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<CourseFormState>(() => buildCourseForm(course));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildCourseForm(course));
  }, [course]);

  const filteredMajors = useMemo(
    () => majors.filter((item) => !form.departmentId || item.departmentId === form.departmentId),
    [form.departmentId, majors]
  );
  const filteredTeachers = useMemo(
    () => teachers.filter((item) => !form.departmentId || item.departmentId === form.departmentId),
    [form.departmentId, teachers]
  );

  const patchForm = (patch: Partial<CourseFormState>) => setForm((value) => ({ ...value, ...patch }));
  const patchSchedule = (index: number, patch: Partial<CourseScheduleDraft>) => {
    setForm((value) => ({
      ...value,
      schedules: value.schedules.map((schedule, scheduleIndex) => (scheduleIndex === index ? { ...schedule, ...patch } : schedule))
    }));
  };
  const addSchedule = () => {
    setForm((value) => ({ ...value, schedules: [...value.schedules, { ...DEFAULT_COURSE_SCHEDULE }] }));
  };
  const removeSchedule = (index: number) => {
    setForm((value) => ({ ...value, schedules: value.schedules.filter((_, scheduleIndex) => scheduleIndex !== index) }));
  };
  const setDepartment = (departmentId: string) => {
    const nextMajor = majors.find((item) => item.departmentId === departmentId)?.id ?? "";
    const nextTeacher = teachers.find((item) => item.departmentId === departmentId)?.id ?? "";
    patchForm({ departmentId, majorId: nextMajor, primaryTeacherId: nextTeacher });
  };

  const submit = async () => {
    const normalizedSchedules: CourseScheduleInfo[] = form.schedules.map((schedule) => ({
      weekday: Number(schedule.weekday),
      startPeriod: Number(schedule.startPeriod),
      endPeriod: Number(schedule.endPeriod),
      place: schedule.place.trim(),
      weekPattern: schedule.weekPattern.trim() || undefined,
      weekStart: schedule.weekStart ? Number(schedule.weekStart) : undefined,
      weekEnd: schedule.weekEnd ? Number(schedule.weekEnd) : undefined
    }));
    const payload: SaveCoursePayload = {
      courseCode: form.courseCode.trim(),
      name: form.name.trim(),
      courseType: form.courseType,
      credit: Number(form.credit),
      hours: Number(form.hours),
      capacity: Number(form.capacity),
      status: form.status,
      departmentId: form.departmentId || undefined,
      majorId: form.majorId || undefined,
      primaryTeacherId: form.primaryTeacherId || undefined,
      description: form.description.trim() || undefined,
      schedules: normalizedSchedules
    };

    if (!payload.courseCode || !payload.name || !payload.credit || !payload.hours || !payload.capacity) {
      toast.error("请补全课程代码、名称、学分、学时和容量");
      return;
    }
    if (!normalizedSchedules.length || normalizedSchedules.some((schedule) => !schedule.place)) {
      toast.error("请至少安排一条上课节次，并填写上课地点");
      return;
    }
    if (normalizedSchedules.some((schedule) => schedule.endPeriod < schedule.startPeriod)) {
      toast.error("排课结束节次不能早于开始节次");
      return;
    }
    if (normalizedSchedules.some((schedule) => schedule.weekEnd && schedule.weekStart && schedule.weekEnd < schedule.weekStart)) {
      toast.error("结束周不能早于开始周");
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
        <Input value={form.courseCode} onChange={(event) => patchForm({ courseCode: event.target.value })} placeholder="课程代码" disabled={mode === "edit"} />
        <Input value={form.name} onChange={(event) => patchForm({ name: event.target.value })} placeholder="课程名称" />
        <Select value={form.courseType} onChange={(value) => patchForm({ courseType: value as CourseFormState["courseType"] })} aria-label="课程类型" options={COURSE_TYPES} />
        <Select value={form.status} onChange={(value) => patchForm({ status: value as CourseFormState["status"] })} aria-label="课程状态" options={COURSE_STATUSES} />
        <Input value={form.credit} onChange={(event) => patchForm({ credit: event.target.value })} placeholder="学分" type="number" step="0.5" />
        <Input value={form.hours} onChange={(event) => patchForm({ hours: event.target.value })} placeholder="学时" type="number" />
        <Input value={form.capacity} onChange={(event) => patchForm({ capacity: event.target.value })} placeholder="容量" type="number" />
        <Select
          value={form.departmentId}
          onChange={setDepartment}
          aria-label="开课院系"
          options={[{ value: "", label: "暂不指定院系" }, ...departments.map((item) => ({ value: item.id, label: item.name }))]}
        />
        <Select
          value={form.majorId}
          onChange={(value) => patchForm({ majorId: value })}
          aria-label="关联专业"
          options={[{ value: "", label: "暂不指定专业" }, ...filteredMajors.map((item) => ({ value: item.id, label: item.name }))]}
        />
        <Select
          value={form.primaryTeacherId}
          onChange={(value) => patchForm({ primaryTeacherId: value })}
          aria-label="任课教师"
          options={[{ value: "", label: "暂不指定教师" }, ...filteredTeachers.map((item) => ({ value: item.id, label: `${item.name}${item.title ? ` / ${item.title}` : ""}` }))]}
        />
      </div>
      <Input value={form.description} onChange={(event) => patchForm({ description: event.target.value })} placeholder="课程说明" />
      <section className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[14px] font-bold text-[#111111]">上课节次与地点</h4>
            <p className="mt-1 text-[12px] text-[#6F6F68]">这里由课程管理员安排第几节课、周次和教室，学生课表会直接读取这些排课。</p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={addSchedule}>
            <Plus className="h-4 w-4" />
            添加排课
          </Button>
        </div>
        <div className="grid gap-2">
          {form.schedules.map((schedule, index) => (
            <div key={index} className="grid gap-2 rounded-[8px] border border-[#E5E5E0] bg-white p-2 md:grid-cols-[96px_96px_96px_minmax(150px,1fr)_110px_80px_80px_auto]">
              <Select
                value={schedule.weekday}
                onChange={(value) => patchSchedule(index, { weekday: value })}
                aria-label="星期"
                options={WEEKDAY_OPTIONS}
              />
              <Select
                value={schedule.startPeriod}
                onChange={(value) => patchSchedule(index, { startPeriod: value })}
                aria-label="开始节次"
                options={PERIOD_OPTIONS}
              />
              <Select
                value={schedule.endPeriod}
                onChange={(value) => patchSchedule(index, { endPeriod: value })}
                aria-label="结束节次"
                options={PERIOD_OPTIONS}
              />
              <Input value={schedule.place} onChange={(event) => patchSchedule(index, { place: event.target.value })} placeholder="教室，如 A-316" />
              <Input value={schedule.weekPattern} onChange={(event) => patchSchedule(index, { weekPattern: event.target.value })} placeholder="周次" />
              <Input value={schedule.weekStart} onChange={(event) => patchSchedule(index, { weekStart: event.target.value })} placeholder="起周" type="number" />
              <Input value={schedule.weekEnd} onChange={(event) => patchSchedule(index, { weekEnd: event.target.value })} placeholder="止周" type="number" />
              <Button type="button" variant="secondary" size="sm" onClick={() => removeSchedule(index)} disabled={form.schedules.length <= 1}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </section>
      <Button onClick={() => void submit()} disabled={saving}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function CourseManagementPage() {
  const auth = useAuth();
  const canManage = auth.user?.permissions.includes("courses.manage") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [keyword, setKeyword] = useState("");
  const [courseType, setCourseType] = useState("全部类型");
  const [courseStatus, setCourseStatus] = useState("全部状态");
  const [selected, setSelected] = useState<Course | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editCourse, setEditCourse] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);

  const optionsReq = useRequest(() => getStudentOptions(), []);
  const teachersReq = useRequest(async () => (await listTeachers({ page: 1, pageSize: 200, isActive: "true" })).items, []);
  const coursesReq = useRequest(
    async () => (await listCourses({ page: 1, pageSize: 200, q: keyword || undefined })).items,
    [keyword]
  );
  const conflictsReq = useRequest(async () => (selected ? getCourseConflicts(selected.id) : Promise.resolve([])), [selected?.id]);

  const courses = useMemo(() => coursesReq.data ?? [], [coursesReq.data]);
  const filteredCourses = useMemo(
    () =>
      courses.filter((item) => {
        const typeHit = courseType === "全部类型" || item.type === courseType;
        const statusHit = courseStatus === "全部状态" || item.status === courseStatus || item.status.includes(courseStatus);
        return typeHit && statusHit;
      }),
    [courseStatus, courseType, courses]
  );

  const displayState = getDisplayState(mode, coursesReq.loading, coursesReq.error, courses.length > 0, filteredCourses.length > 0);

  const saveNewCourse = async (payload: SaveCoursePayload) => {
    await createCourse(payload);
    toast.success("新增课程已保存");
    setCreateOpen(false);
    await coursesReq.reload();
  };

  const saveCourseEdit = async (payload: SaveCoursePayload) => {
    if (!editCourse) return;
    const updated = await updateCourse(editCourse.id, payload);
    toast.success("课程信息已修改");
    setEditCourse(null);
    setSelected((current) => (current?.id === updated.id ? updated : current));
    await coursesReq.reload();
  };

  const confirmDeleteCourse = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCourse(deleteTarget.id);
      toast.success(`已删除 ${deleteTarget.name}`);
      setDeleteTarget(null);
      setSelected(null);
      await coursesReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const columns: Column<Course>[] = [
    { key: "code", header: "课程代码", render: (row) => <span className="font-mono-num">{row.code}</span> },
    { key: "name", header: "课程名称", render: (row) => <b>{row.name}</b> },
    { key: "type", header: "类型", render: (row) => <StatusTag value={row.type} /> },
    { key: "credit", header: "学分", render: (row) => row.credit },
    { key: "hours", header: "学时", render: (row) => row.hours },
    { key: "teacher", header: "任课教师", render: (row) => row.teacher || "--" },
    { key: "time", header: "上课时间", render: (row) => row.time || "--" },
    { key: "place", header: "上课地点", render: (row) => row.place || "--" },
    { key: "capacity", header: "容量", render: (row) => row.capacity },
    {
      key: "selected",
      header: "已选人数",
      render: (row) => (
        <span className={row.capacity > 0 && row.selected / row.capacity > 0.9 ? "font-bold text-[#D71920]" : ""}>
          {row.selected}
        </span>
      )
    },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
    {
      key: "action",
      header: "操作",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setSelected(row)}>
            详情
          </Button>
          {canManage ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditCourse(row)}>
                编辑
              </Button>
              <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(row)}>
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
        eyebrow="教学管理"
        title="课程管理"
        description="课程容量、冲突、教师分配统一视图，支持抽屉查看冲突原因与选课明细。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <SummaryCard label="本学期课程数" value={courses.length} />
          <SummaryCard label="必修课" value={courses.filter((course) => course.type.includes("必修")).length} />
          <SummaryCard label="选修课" value={courses.filter((course) => course.type.includes("选修")).length} />
          <SummaryCard label="已满课程" value={courses.filter((course) => course.selected >= course.capacity).length} tone="red" />
          <SummaryCard label="冲突课程" value={courses.filter((course) => course.status.includes("冲突")).length} tone="red" />
          <SummaryCard label="未分配教师" value={courses.filter((course) => !course.teacher || course.status.includes("未分配")).length} tone="red" />
        </section>

        <FilterPanel>
          <Input placeholder="课程代码 / 课程名称 / 教师" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
          <Select
            value={courseType}
            onChange={setCourseType}
            aria-label="课程类型"
            options={["全部类型", "必修", "选修", "实践"].map((label) => ({ label, value: label }))}
          />
          <Select
            value={courseStatus}
            onChange={setCourseStatus}
            aria-label="课程状态"
            options={["全部状态", "正常", "已满", "冲突", "未分配教师"].map((label) => ({ label, value: label }))}
          />
        </FilterPanel>

        <ActionToolbar>
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                新增课程
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => void coursesReq.reload()}>
              <RefreshCw className="h-4 w-4" />
              刷新列表
            </Button>
          </div>
          <span className="text-[12px] font-semibold text-[#6F6F68]">当前显示 {filteredCourses.length} 门课程</span>
        </ActionToolbar>

        <DataTable data={filteredCourses} columns={columns} title="课程主表" onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="课程详情"
        description={selected ? `${selected.code} / ${selected.name}` : undefined}
        width="min(92vw, 760px)"
      >
        {selected ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["课程", `${selected.code} ${selected.name}`],
                ["类型与学分", `${selected.type} / ${selected.credit} 学分`],
                ["教师", selected.teacher || "--"],
                ["上课时间地点", `${selected.time || "--"} / ${selected.place || "--"}`],
                ["容量", `${selected.selected}/${selected.capacity}`],
                ["状态", <StatusTag value={selected.status} />]
              ]}
            />

            {canManage ? (
              <ActionToolbar>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setEditCourse(selected)}>
                    <Pencil className="h-4 w-4" />
                    编辑课程
                  </Button>
                  <Button variant="destructive" onClick={() => setDeleteTarget(selected)}>
                    <Trash2 className="h-4 w-4" />
                    删除课程
                  </Button>
                </div>
              </ActionToolbar>
            ) : null}

            <section className="nothing-card p-3">
              <h4 className="mb-2 text-[14px] font-bold">冲突检查</h4>
              {conflictsReq.loading ? (
                <p className="text-[12px] text-[#6F6F68]">正在加载冲突信息...</p>
              ) : (conflictsReq.data ?? []).length ? (
                <div className="grid gap-2">
                  {(conflictsReq.data ?? []).map((item) => (
                    <div key={item.id} className="rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
                      <b className="text-[13px]">{item.code} {item.name}</b>
                      <p className="mt-1 text-[12px] text-[#D71920]">{item.reason}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-[#6F6F68]">当前课程无冲突。</p>
              )}
            </section>
          </div>
        ) : null}
      </DetailDrawer>
      <DetailDrawer open={createOpen} onOpenChange={setCreateOpen} title="新增课程" description="保存后写入课程主库" width="min(92vw, 760px)">
        <CourseForm
          mode="create"
          departments={optionsReq.data?.departments ?? []}
          majors={optionsReq.data?.majors ?? []}
          teachers={teachersReq.data ?? []}
          submitLabel="保存课程"
          onSubmit={saveNewCourse}
        />
      </DetailDrawer>
      <DetailDrawer
        open={!!editCourse}
        onOpenChange={(open) => !open && setEditCourse(null)}
        title="编辑课程"
        description={editCourse ? `${editCourse.code} / ${editCourse.name}` : undefined}
        width="min(92vw, 760px)"
      >
        <CourseForm
          mode="edit"
          course={editCourse}
          departments={optionsReq.data?.departments ?? []}
          majors={optionsReq.data?.majors ?? []}
          teachers={teachersReq.data ?? []}
          submitLabel="保存修改"
          onSubmit={saveCourseEdit}
        />
      </DetailDrawer>
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="确认删除课程"
        description={deleteTarget ? `将删除 ${deleteTarget.code} / ${deleteTarget.name}，选课和成绩历史仍会保留在后端关联记录中。` : ""}
        confirmText="确认删除"
        onConfirm={() => void confirmDeleteCourse()}
        danger
      />
    </div>
  );
}

function AdminCourseSelectionPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [batchId, setBatchId] = useState("");
  const [courseType, setCourseType] = useState("全部类型");
  const [layoutMode, setLayoutMode] = useState("双列");
  const [cardLimit, setCardLimit] = useState("24");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [filterAppliedAt, setFilterAppliedAt] = useState("");

  const batchesReq = useRequest(async () => listCourseSelectionBatches(), []);
  const activeBatchId = batchId || batchesReq.data?.[0]?.id || "";
  const rulesReq = useRequest(
    async () => (activeBatchId ? listCourseSelectionRules(activeBatchId) : Promise.resolve([])),
    [activeBatchId]
  );
  const coursesReq = useRequest(
    async () =>
      (
        await listAvailableCourses({
          page: 1,
          pageSize: 200,
          q: keyword || undefined
        })
      ).items,
    [keyword]
  );

  const courses = useMemo(
    () => (coursesReq.data ?? []).map(normalizeSelectionCourse).filter((course) => course.id),
    [coursesReq.data]
  );
  const filteredCourses = useMemo(() => {
    return [...courses]
      .filter((course) => courseType === "全部类型" || course.type === courseType)
      .sort((left, right) => {
        const leftRate = left.selected / Math.max(left.capacity, 1);
        const rightRate = right.selected / Math.max(right.capacity, 1);
        return rightRate - leftRate;
      });
  }, [courseType, courses]);

  const visibleLimit = Math.max(1, safeNumber(cardLimit, 24));
  const visibleCourses = useMemo(
    () => filteredCourses.slice(0, visibleLimit),
    [filteredCourses, visibleLimit]
  );

  useEffect(() => {
    if (visibleCourses.length === 0) {
      setSelectedCourseId("");
      return;
    }

    if (!visibleCourses.some((course) => course.id === selectedCourseId)) {
      setSelectedCourseId(visibleCourses[0].id);
    }
  }, [selectedCourseId, visibleCourses]);

  const selectedCourse = useMemo(
    () => visibleCourses.find((course) => course.id === selectedCourseId) ?? visibleCourses[0] ?? null,
    [selectedCourseId, visibleCourses]
  );
  const activeCourseId = selectedCourse?.id ?? "";

  const conflictsReq = useRequest(
    async () => (selectedCourse ? getCourseConflicts(selectedCourse.id) : Promise.resolve([])),
    [selectedCourse?.id]
  );
  const studentsReq = useRequest(
    async () =>
      selectedCourse
        ? getCourseStudents(selectedCourse.id, { page: 1, pageSize: 24 })
        : Promise.resolve(EMPTY_SELECTION_PAGE),
    [selectedCourse?.id]
  );
  const conflictRows = useMemo(
    () =>
      (conflictsReq.data ?? [])
        .map((item) => ({
          id: safeText(item.id, safeText(item.code, "")),
          code: safeText(item.code, "--"),
          name: safeText(item.name, "未命名课程"),
          reason: safeText(item.reason, "课程时间存在冲突，请核对排课。")
        }))
        .filter((item) => item.id),
    [conflictsReq.data]
  );
  const studentRows = useMemo(
    () =>
      (studentsReq.data?.items ?? [])
        .map((student) => ({
          id: safeText(student.id, safeText(student.name, "")),
          name: safeText(student.name, "未知学生"),
          department: safeText(student.department, "--"),
          major: safeText(student.major, "--"),
          className: safeText(student.className, "--"),
          selectedAt: safeText(student.selectedAt, "")
        }))
        .filter((student) => student.id),
    [studentsReq.data?.items]
  );
  const studentTotal = safeNumber(studentsReq.data?.total, studentRows.length);

  const summary = useMemo(() => {
    const enrolledTotal = filteredCourses.reduce((total, course) => total + course.selected, 0);
    const fullCount = filteredCourses.filter((course) => course.selected >= course.capacity).length;
    const conflictCount = filteredCourses.filter((course) => course.status === "冲突" || course.conflictReason).length;
    const unassignedTeacherCount = filteredCourses.filter((course) => !course.teacher).length;
    const averageLoad =
      filteredCourses.length > 0
        ? Math.round(
            (filteredCourses.reduce((total, course) => total + course.selected / Math.max(course.capacity, 1), 0) /
              filteredCourses.length) *
              100
          )
        : 0;

    return {
      total: filteredCourses.length,
      fullCount,
      conflictCount,
      enrolledTotal,
      unassignedTeacherCount,
      averageLoad
    };
  }, [filteredCourses]);

  const weekdayPreview = useMemo(() => Array.from({ length: 5 }, (_, index) => weekdayLabel(index + 1)).join(" / "), []);

  const applyFilters = () => {
    const nextKeyword = keywordInput.trim();
    setFilterAppliedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
    if (nextKeyword !== keyword) {
      setKeyword(nextKeyword);
    } else {
      void Promise.all([coursesReq.reload(), rulesReq.reload()]);
    }
    toast.success("筛选条件已更新");
  };

  const resetFilters = () => {
    setKeywordInput("");
    setKeyword("");
    setCourseType("全部类型");
    setLayoutMode("三列");
    setCardLimit("24");
    setFilterAppliedAt("");
    toast.success("筛选条件已重置");
  };

  const refreshAll = async () => {
    await Promise.all([
      batchesReq.reload(),
      rulesReq.reload(),
      coursesReq.reload(),
      conflictsReq.reload(),
      studentsReq.reload()
    ]);
    toast.success("选课管理数据已刷新");
  };

  const displayState = getDisplayState(
    mode,
    batchesReq.loading || coursesReq.loading,
    batchesReq.error || coursesReq.error,
    courses.length > 0,
    filteredCourses.length > 0
  );

  return (
    <div className="grid gap-4">
      <PageHeader
        eyebrow="教学管理"
        title="选课管理台"
        description="面向管理者查看选课批次、课程容量、冲突情况与已选学生名单，保留现有后台视觉但切回正确的管理语义。"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <RefreshButton onDone={() => void refreshAll()} />
            <StateSwitcher value={mode} onChange={setMode} />
          </div>
        }
      />

      <PageStateBoundary state={displayState} noResultTitle="当前筛选条件下没有可查看课程">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <SummaryCard label="课程总数" value={summary.total} icon={<BookOpenCheck className="h-4 w-4" />} />
          <SummaryCard label="已满课程" value={summary.fullCount} icon={<Rows3 className="h-4 w-4" />} />
          <SummaryCard label="冲突课程" value={summary.conflictCount} icon={<ArrowRightLeft className="h-4 w-4" />} tone="red" />
          <SummaryCard label="已选总人次" value={summary.enrolledTotal} icon={<Users2 className="h-4 w-4" />} />
          <SummaryCard label="未分配教师" value={summary.unassignedTeacherCount} icon={<ShieldCheck className="h-4 w-4" />} tone="muted" />
          <SummaryCard label="平均占用率" value={`${summary.averageLoad}%`} icon={<LayoutGrid className="h-4 w-4" />} />
        </section>

        <section className="grid gap-2 xl:grid-cols-3">
          {[
            {
              title: "批次窗口",
              value: (batchesReq.data ?? []).find((item) => item.id === activeBatchId)?.name ?? "--",
              meta: `规则 ${(rulesReq.data ?? []).length} 条 / 工作日 ${weekdayPreview}`,
              action: "查看规则"
            },
            {
              title: "容量水位",
              value: `${summary.averageLoad}%`,
              meta: `${summary.fullCount} 门已满，${summary.unassignedTeacherCount} 门待分配教师`,
              action: "处理容量"
            },
            {
              title: "名单核验",
              value: `${studentTotal} 人`,
              meta: selectedCourse ? `${selectedCourse.code} / ${selectedCourse.name}` : "选择课程后查看名单",
              action: "刷新名单"
            }
          ].map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                if (item.title === "名单核验") void studentsReq.reload();
                if (item.title === "批次窗口") void rulesReq.reload();
                if (item.title === "容量水位") void coursesReq.reload();
              }}
              className="nothing-card grid min-h-[86px] grid-cols-[minmax(0,1fr)_auto] gap-2 p-2.5 text-left transition hover:-translate-y-0.5 hover:border-[#111111]"
            >
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold text-[#6F6F68]">{item.title}</span>
                <b className="mt-0.5 block truncate text-[16px] leading-6 text-[#111111]">{item.value}</b>
                <span className="mt-1 block text-[11px] leading-5 text-[#6F6F68]">{item.meta}</span>
              </span>
              <span className="mt-1 flex h-8 items-center gap-1 rounded-[6px] border border-[#E5E5E0] px-2 text-[11px] font-bold text-[#111111]">
                <RefreshCw className="h-3.5 w-3.5" />
                {item.action}
              </span>
            </button>
          ))}
        </section>

        <section className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-bold text-[#111111]">
              <ListFilter className="h-4 w-4 text-[#D71920]" />
              条件与批次
            </div>
            {filterAppliedAt ? <span className="text-[11px] text-[#6F6F68]">上次刷新：{filterAppliedAt}</span> : null}
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(260px,1.3fr)_repeat(4,minmax(150px,1fr))_auto]">
            <Input
              placeholder="搜索课程代码、名称或教师"
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
            />
            <Select
              value={activeBatchId}
              onChange={setBatchId}
              aria-label="选课批次"
              options={(batchesReq.data ?? []).map((batch) => ({ label: batch.name, value: batch.id }))}
            />
            <Select
              value={courseType}
              onChange={setCourseType}
              aria-label="课程类型"
              options={["全部类型", "必修", "选修", "实践"].map((label) => ({ label, value: label }))}
            />
            <Select
              value={layoutMode}
              onChange={setLayoutMode}
              aria-label="卡片布局"
              options={[
                { label: "双列布局", value: "双列" },
                { label: "三列布局", value: "三列" }
              ]}
            />
            <Select
              value={cardLimit}
              onChange={setCardLimit}
              aria-label="显示数量"
              options={["18", "24", "36", "48"].map((value) => ({ label: `显示 ${value} 门`, value }))}
            />
            <div className="grid grid-cols-2 gap-2 md:col-span-2 xl:col-span-1">
              <Button variant="secondary" onClick={applyFilters}>
                <Search className="h-4 w-4" />
                应用
              </Button>
              <Button variant="secondary" onClick={resetFilters}>
                <RefreshCw className="h-4 w-4" />
                重置
              </Button>
            </div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {[
              ["当前批次", (batchesReq.data ?? []).find((item) => item.id === activeBatchId)?.name ?? "--"],
              ["规则数量", `${(rulesReq.data ?? []).length} 条`],
              ["显示范围", `${visibleCourses.length} / ${filteredCourses.length}`],
              ["工作日提示", weekdayPreview]
            ].map(([label, value]) => (
              <div key={label} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] px-3 py-2">
                <div className="text-[11px] font-semibold text-[#6F6F68]">{label}</div>
                <div className="mt-0.5 truncate text-[13px] font-bold text-[#111111]" title={value}>{value}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-2 text-[12px] leading-5 text-[#6F6F68]">
            {(rulesReq.data ?? []).map((rule) => rule.description ?? `${rule.ruleKey}:${rule.ruleValue}`).join(" / ") || "当前批次暂无额外规则。"}
          </div>
        </section>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px]">

          <section className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-bold text-[#111111]">课程池</div>
                <div className="text-[11px] text-[#6F6F68]">按容量占用率排序，优先查看高风险课程。</div>
              </div>
              <div className="flex items-center gap-1 rounded-[7px] border border-[#E5E5E0] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setLayoutMode("双列")}
                  className={cn(
                    "flex h-7 items-center gap-1 rounded-[5px] px-2 text-[11px] font-semibold text-[#6F6F68] transition",
                    layoutMode === "双列" && "bg-[#111111] text-white"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  双列
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("三列")}
                  className={cn(
                    "flex h-7 items-center gap-1 rounded-[5px] px-2 text-[11px] font-semibold text-[#6F6F68] transition",
                    layoutMode === "三列" && "bg-[#111111] text-white"
                  )}
                >
                  <Rows3 className="h-3.5 w-3.5" />
                  三列
                </button>
              </div>
            </div>

            <div
              className={cn(
                "grid gap-2",
                layoutMode === "三列" ? "md:grid-cols-2 2xl:grid-cols-3" : "md:grid-cols-2"
              )}
            >
              {visibleCourses.map((course) => (
                <AdminSelectionCourseCard
                  key={course.id}
                  course={course}
                  active={course.id === activeCourseId}
                  onSelect={() => setSelectedCourseId(course.id)}
                />
              ))}
            </div>
          </section>

          <aside className="nothing-card h-fit min-w-0 p-2.5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto xl:scrollbar-thin">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-bold text-[#111111]">课程明细</div>
                <div className="text-[11px] text-[#6F6F68]">查看冲突与已选学生名单。</div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void Promise.all([conflictsReq.reload(), studentsReq.reload()]);
                  toast.success("明细已刷新");
                }}
                disabled={!selectedCourse}
              >
                <RefreshCw className="h-4 w-4" />
                刷新明细
              </Button>
            </div>

            {selectedCourse ? (
              <div className="grid gap-3">
                <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-num text-[11px] text-[#6F6F68]">{selectedCourse.code}</div>
                      <h3 className="mt-1 break-words text-[16px] font-bold leading-6 text-[#111111]">{selectedCourse.name}</h3>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      <StatusTag value={selectedCourse.type} />
                      <StatusTag value={selectedCourse.status} />
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 2xl:grid-cols-1">
                    {[
                      ["任课教师", selectedCourse.teacher || "--"],
                      ["上课时间", selectedCourse.time || "--"],
                      ["上课地点", selectedCourse.place || "--"],
                      ["容量", `${selectedCourse.selected}/${selectedCourse.capacity}`],
                      ["本周课节", `${selectedCourse.periodCount ?? 0} 节 / ${selectedCourse.scheduleCount ?? 0} 次排课`],
                      ["学分 / 总学时", `${selectedCourse.credit} / ${selectedCourse.hours}`]
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-[6px] border border-[#E5E5E0] bg-white px-2.5 py-2">
                        <div className="text-[10px] font-semibold text-[#6F6F68]">{label}</div>
                        <div className="mt-0.5 break-words text-[12px] font-bold leading-5 text-[#111111]">{value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#111111]">
                    <ArrowRightLeft className="h-4 w-4 text-[#D71920]" />
                    冲突课程
                  </div>
                  {conflictsReq.loading ? (
                    <div className="grid gap-2">
                      {Array.from({ length: 2 }, (_, index) => (
                        <div key={index} className="h-14 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] animate-pulse" />
                      ))}
                    </div>
                  ) : conflictsReq.error ? (
                    <div className="rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-4 text-[12px] text-[#6F6F68]">
                      冲突信息暂时无法加载，请稍后刷新明细。
                    </div>
                  ) : conflictRows.length ? (
                    <div className="grid gap-2">
                      {conflictRows.map((item) => (
                        <div key={item.id} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0 truncate font-semibold text-[#111111]" title={`${item.code} ${item.name}`}>
                              {item.code} {item.name}
                            </span>
                            <span className="shrink-0">
                              <StatusTag value="冲突" />
                            </span>
                          </div>
                          <p className="mt-1 break-words text-[11px] leading-5 text-[#6F6F68]">{item.reason}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-4 text-[12px] text-[#6F6F68]">
                      当前课程未发现排课冲突。
                    </div>
                  )}
                </div>

                <div className="grid gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-bold text-[#111111]">
                      <Users2 className="h-4 w-4 text-[#D71920]" />
                      已选学生名单
                    </div>
                    <StatusTag value={`${studentTotal} 人`} />
                  </div>
                  {studentsReq.loading ? (
                    <div className="grid gap-2">
                      {Array.from({ length: 4 }, (_, index) => (
                        <div key={index} className="h-12 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] animate-pulse" />
                      ))}
                    </div>
                  ) : studentsReq.error ? (
                    <div className="rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-4 text-[12px] text-[#6F6F68]">
                      已选学生名单暂时无法加载，请稍后刷新明细。
                    </div>
                  ) : studentRows.length ? (
                    <div className="grid gap-2">
                      {studentRows.map((student) => (
                        <div key={student.id} className="rounded-[8px] border border-[#E5E5E0] bg-white px-3 py-2">
                          <div className="grid grid-cols-[28px_minmax(0,1fr)] gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#111111] text-[11px] font-bold text-white">
                              {student.name.slice(0, 1)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                <div className="truncate text-[12px] font-bold text-[#111111]">{student.name}</div>
                                <div className="font-mono-num text-[10px] text-[#6F6F68]">{formatDateTime(student.selectedAt)}</div>
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-[#6F6F68]" title={`${student.department} / ${student.major} / ${student.className}`}>
                                {student.department} / {student.major} / {student.className}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-4 text-[12px] text-[#6F6F68]">
                      当前课程还没有学生完成选课。
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-[8px] border border-dashed border-[#E5E5E0] bg-white px-3 py-8 text-center text-[12px] text-[#6F6F68]">
                请先在中间课程池中选择一门课程。
              </div>
            )}
          </aside>
        </div>
      </PageStateBoundary>
    </div>
  );
}

function scheduleText(item: ScheduleItem) {
  return (
    safeSchedules(item.schedules)
      .map((schedule) => `${weekdayLabel(schedule.weekday)} ${schedule.startPeriod}-${schedule.endPeriod}节`)
      .join(" / ") || "--"
  );
}

function schedulePlaceText(item: ScheduleItem) {
  return safeSchedules(item.schedules).map((schedule) => schedule.place).filter(Boolean).join(" / ") || "--";
}

function scheduleItemsToCourses(items: ScheduleItem[]): Course[] {
  return items.map((item) => {
    const normalized = normalizeScheduleItem(item);
    return {
      id: normalized.courseId,
      code: normalized.code,
      name: normalized.name,
      type: "选修",
      credit: normalized.credit,
      hours: 0,
      teacher: normalized.teacher,
      time: scheduleText(normalized),
      place: schedulePlaceText(normalized),
      schedules: normalized.schedules,
      capacity: 1,
      selected: 1,
      status: "正常",
      canDrop: true
    };
  });
}

function StudentCourseSelectionPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [courseType, setCourseType] = useState("全部类型");
  const [batchId, setBatchId] = useState("");
  const [dropTarget, setDropTarget] = useState<Course | null>(null);
  const studentId = auth.user?.studentId ?? "";

  const batchesReq = useRequest(async () => listCourseSelectionBatches(), []);
  const activeBatchId = batchId || batchesReq.data?.find((batch) => batch.status === "OPEN")?.id || batchesReq.data?.[0]?.id || "";
  const rulesReq = useRequest(
    async () => (activeBatchId ? listCourseSelectionRules(activeBatchId) : Promise.resolve([])),
    [activeBatchId]
  );
  const coursesReq = useRequest(
    async () =>
      (
        await listAvailableCourses({
          page: 1,
          pageSize: 120,
          q: keyword || undefined
        })
      ).items,
    [keyword]
  );
  const scheduleReq = useRequest(async () => (studentId ? listMySchedule(studentId) : Promise.resolve([])), [studentId]);

  const schedule = useMemo(
    () => (scheduleReq.data ?? []).map(normalizeScheduleItem).filter((item) => item.courseId),
    [scheduleReq.data]
  );
  const selectedCourseIds = useMemo(() => new Set(schedule.map((item) => item.courseId)), [schedule]);
  const courses = useMemo(
    () => (coursesReq.data ?? []).map(normalizeSelectionCourse).filter((course) => course.id),
    [coursesReq.data]
  );
  const filteredCourses = useMemo(
    () =>
      courses
        .filter((course) => courseType === "全部类型" || course.type === courseType)
        .sort((left, right) => Number(selectedCourseIds.has(right.id)) - Number(selectedCourseIds.has(left.id))),
    [courseType, courses, selectedCourseIds]
  );
  const activeBatch = (batchesReq.data ?? []).find((item) => item.id === activeBatchId);
  const selectedCredits = schedule.reduce((total, item) => total + item.credit, 0);
  const conflictHints = filteredCourses.filter((course) => course.status === "冲突" || course.conflictReason).slice(0, 4);
  const scheduleCourses = scheduleItemsToCourses(schedule);

  const reloadSelection = async () => {
    await Promise.all([coursesReq.reload(), scheduleReq.reload(), rulesReq.reload()]);
  };

  const applyFilters = () => {
    setKeyword(keywordInput.trim());
    toast.success("选课筛选已更新");
  };

  const toggleCourse = async (course: Course) => {
    if (!studentId) {
      toast.error("当前账号未绑定学生信息");
      return;
    }
    if (!activeBatchId) {
      toast.error("当前没有可用选课批次");
      return;
    }
    if (selectedCourseIds.has(course.id)) {
      setDropTarget(course);
      return;
    }

    try {
      await enrollCourse({ batchId: activeBatchId, studentId, courseId: course.id });
      toast.success(`已选课：${course.name}`);
      await reloadSelection();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "选课失败");
    }
  };

  const confirmDrop = async () => {
    if (!dropTarget || !studentId || !activeBatchId) return;
    try {
      await dropCourse({ batchId: activeBatchId, studentId, courseId: dropTarget.id, reason: "学生端自主退课" });
      toast.success(`已退课：${dropTarget.name}`);
      await reloadSelection();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "退课失败");
    } finally {
      setDropTarget(null);
    }
  };

  const displayState = getDisplayState(
    mode,
    batchesReq.loading || coursesReq.loading || scheduleReq.loading,
    batchesReq.error || coursesReq.error || scheduleReq.error,
    courses.length > 0,
    filteredCourses.length > 0
  );

  return (
    <div className="grid gap-4">
      <PageHeader
        eyebrow="学生选课"
        title="个人选课中心"
        description="学生可查看开放批次、课程容量、已选课表，并在规则范围内完成选课与退课。"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <RefreshButton onDone={() => void reloadSelection()} />
            <StateSwitcher value={mode} onChange={setMode} />
          </div>
        }
      />

      <PageStateBoundary state={displayState} noResultTitle="当前筛选条件下没有可选课程">
        <section className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
          <SummaryCard label="已选课程" value={schedule.length} icon={<BookOpenCheck className="h-4 w-4" />} />
          <SummaryCard label="已选学分" value={selectedCredits.toFixed(1)} icon={<Rows3 className="h-4 w-4" />} />
          <SummaryCard label="学分上限" value={activeBatch?.maxCredits ?? "--"} icon={<ShieldCheck className="h-4 w-4" />} />
          <SummaryCard label="可选课程" value={filteredCourses.length} icon={<LayoutGrid className="h-4 w-4" />} />
          <SummaryCard label="冲突提示" value={conflictHints.length} tone={conflictHints.length ? "red" : "black"} icon={<ArrowRightLeft className="h-4 w-4" />} />
          <SummaryCard label="批次状态" value={activeBatch?.status ?? "--"} icon={<Clock3 className="h-4 w-4" />} />
        </section>

        <ActionToolbar>
          <div className="grid w-full gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <Input placeholder="课程代码 / 名称 / 教师" value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} />
            <Select
              value={activeBatchId}
              onChange={setBatchId}
              aria-label="选课批次"
              options={(batchesReq.data ?? []).map((batch) => ({ label: batch.name, value: batch.id }))}
            />
            <Select
              value={courseType}
              onChange={setCourseType}
              aria-label="课程类型"
              options={["全部类型", "必修", "选修", "实践"].map((label) => ({ label, value: label }))}
            />
            <Button variant="secondary" onClick={applyFilters}>
              <Search className="h-4 w-4" />
              查询课程
            </Button>
            <Button variant="secondary" onClick={() => navigate("/student-portal")}>
              <PanelRightOpen className="h-4 w-4" />
              回到学生端
            </Button>
          </div>
        </ActionToolbar>

        <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="grid gap-3">
            <div className="nothing-card p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-bold text-[#111111]">可选课程池</h3>
                  <p className="mt-1 text-[12px] text-[#6F6F68]">已选课程会置顶显示；已满或冲突课程会自动禁用选课按钮。</p>
                </div>
                <StatusTag value={`${filteredCourses.length} 门`} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                {filteredCourses.slice(0, 24).map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    selected={selectedCourseIds.has(course.id)}
                    onToggle={() => void toggleCourse(course)}
                  />
                ))}
              </div>
            </div>
          </div>

          <aside className="grid h-fit gap-3 xl:sticky xl:top-20">
            <section className="nothing-card p-3">
              <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[#111111]">
                <ListFilter className="h-4 w-4 text-[#D71920]" />
                当前规则
              </div>
              <div className="grid gap-2 text-[12px] leading-5 text-[#6F6F68]">
                <KeyValueGrid
                  rows={[
                    ["批次", activeBatch?.name ?? "--"],
                    ["开放时间", activeBatch ? `${formatDateTime(activeBatch.startAt)} - ${formatDateTime(activeBatch.endAt)}` : "--"],
                    ["退课截止", activeBatch?.dropDeadline ? formatDateTime(activeBatch.dropDeadline) : "--"],
                    ["规则", (rulesReq.data ?? []).map((rule) => rule.description ?? `${rule.ruleKey}:${rule.ruleValue}`).join(" / ") || "--"]
                  ]}
                />
              </div>
            </section>

            <section className="nothing-card p-3">
              <h3 className="mb-2 text-[15px] font-bold text-[#111111]">冲突提醒</h3>
              <div className="grid gap-2">
                {conflictHints.length ? (
                  conflictHints.map((course) => (
                    <div key={course.id} className="rounded-[7px] border border-[#E5E5E0] bg-[#F7F7F5] p-2 text-[12px]">
                      <b className="block text-[#111111]">{course.code} {course.name}</b>
                      <span className="mt-1 block text-[#6F6F68]">{course.conflictReason ?? "课程时间存在冲突，请核对课表。"}</span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-[7px] border border-dashed border-[#E5E5E0] bg-white p-3 text-[12px] text-[#6F6F68]">
                    暂未发现冲突课程。
                  </div>
                )}
              </div>
            </section>
          </aside>
        </section>

        <section className="nothing-card p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-[#111111]">我的课表</h3>
              <p className="mt-1 text-[12px] text-[#6F6F68]">完整宽度显示已选课程安排，横向滚动可查看全部星期与节次。</p>
            </div>
            <StatusTag value={`${selectedCredits.toFixed(1)} 学分`} />
          </div>
          <ScheduleGrid courses={scheduleCourses} compact />
        </section>
      </PageStateBoundary>

      <ConfirmDialog
        open={!!dropTarget}
        onOpenChange={(open) => !open && setDropTarget(null)}
        title="确认退课"
        description={dropTarget ? `将退选 ${dropTarget.code} / ${dropTarget.name}，退课后可在开放期内重新选择。` : ""}
        confirmText="确认退课"
        danger
        onConfirm={() => void confirmDrop()}
      />
    </div>
  );
}

export function CourseSelectionPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const roles = auth.user?.roles ?? [];

  if (hasSelectionManagerRole(roles)) {
    return <AdminCourseSelectionPage />;
  }

  if (roles.includes("STUDENT")) {
    return <StudentCourseSelectionPage />;
  }

  if (roles.includes("PARENT")) {
    return (
      <SelectionRoleFallback
        title="家长账号无权进入选课管理台"
        description="家长账号仅可查看已授权的学生信息与通知动态，不提供课程管理或选课操作入口。"
        actionLabel="前往家长端"
        onAction={() => navigate("/parent-portal")}
      />
    );
  }

  if (roles.includes("TEACHER") || roles.includes("COUNSELOR") || roles.includes("COLLEGE_ADMIN")) {
    return (
      <SelectionRoleFallback
        title="当前角色不能代管选课"
        description="教师、辅导员和院系账号可查看职责范围内课程或学生信息，但学生选退课代办与批次规则维护只开放给教务账号。"
        actionLabel={roles.includes("TEACHER") ? "前往课程管理" : "前往学生管理"}
        onAction={() => navigate(roles.includes("TEACHER") ? "/courses" : "/students")}
      />
    );
  }

  return (
    <SelectionRoleFallback
      title="当前账号暂不支持进入选课管理台"
      description="请联系系统管理员核对账号角色与菜单权限，确认是否已开通教学管理访问范围。"
      actionLabel="返回首页工作台"
      onAction={() => navigate("/dashboard")}
    />
  );
}

export function GradeInputPage() {
  const [mode, setMode] = useState<PageMode>("default");
  const [confirm, setConfirm] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [teachingClass, setTeachingClass] = useState("全部教学班");
  const [gradeStatus, setGradeStatus] = useState("ALL");
  const [weightOpen, setWeightOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [gradeWeightsByCourse, setGradeWeightsByCourse] = useState<Record<string, GradeWeightConfig>>({});
  const [weightDraft, setWeightDraft] = useState<GradeWeightConfig>(DEFAULT_GRADE_WEIGHTS);

  const coursesReq = useRequest(async () => (await listCourses({ page: 1, pageSize: 100 })).items, []);
  const courseOptions = coursesReq.data ?? [];
  const courseId = selectedCourse || courseOptions[0]?.id || "";
  const [gradeItems, setGradeItems] = useState<GradeItem[]>([]);

  const gradesReq = useRequest(
    async () => (courseId ? (await listGrades({ page: 1, pageSize: 200, courseId })).items : []),
    [courseId]
  );
  const componentsReq = useRequest(
    async () => (courseId ? getGradeComponents(courseId) : Promise.resolve([])),
    [courseId]
  );

  useEffect(() => {
    setGradeItems(gradesReq.data ?? []);
  }, [gradesReq.data]);

  useEffect(() => {
    if (!courseId || !componentsReq.data?.length) return;
    setGradeWeightsByCourse((current) => ({ ...current, [courseId]: componentsToWeights(componentsReq.data ?? []) }));
  }, [componentsReq.data, courseId]);

  const activeWeights = gradeWeightsByCourse[courseId] ?? DEFAULT_GRADE_WEIGHTS;
  const activeWeightTotal = gradeWeightTotal(activeWeights);

  useEffect(() => {
    setWeightDraft(activeWeights);
  }, [activeWeights, courseId]);

  const filteredGradeItems = useMemo(
    () =>
      gradeItems
        .filter((item) => teachingClass === "全部教学班" || item.className === teachingClass)
        .filter((item) => gradeStatus === "ALL" || item.status === gradeStatus || localizeStatus(item.status) === gradeStatus),
    [gradeItems, gradeStatus, teachingClass]
  );

  const records: GradeRecord[] = filteredGradeItems.map((item) => ({
      id: item.id,
      studentId: item.studentId,
      studentName: item.studentName,
      className: item.className,
      courseName: item.courseName,
      regular: item.regular,
      midterm: item.midterm,
      final: item.final,
      experiment: item.experiment,
      note: item.note
    }));

  const saveRecords = (items: GradeItem[]) =>
    items.map((item) => ({
      studentId: item.studentId,
      courseId,
      regularScore: item.regular,
      midtermScore: item.midterm,
      finalScore: item.final,
      experimentScore: item.experiment,
      remarks: item.note
    }));

  const patchGradeRecord = (record: GradeRecord) => {
    setGradeItems((current) =>
      current.map((item) =>
        item.id === record.id
          ? {
              ...item,
              regular: record.regular,
              midterm: record.midterm,
              final: record.final,
              experiment: record.experiment,
              note: record.note
            }
          : item
      )
    );
  };

  const teachingClassOptions = useMemo(
    () => ["全部教学班", ...Array.from(new Set((gradesReq.data ?? []).map((item) => item.className))).sort()],
    [gradesReq.data]
  );

  const onSubmitReview = async () => {
    if (!courseId) {
      toast.error("请先选择课程");
      return;
    }

    try {
      const items = gradeItems;
      if (!items.length) {
        toast.error("当前课程暂无可提交成绩记录");
        return;
      }
      await batchSaveGrades({
        records: saveRecords(items)
      });
      await submitGradeReview({ courseId, summary: "batch submit from ui" });
      toast.success("成绩已提交审核");
      setConfirm(false);
      await gradesReq.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "提交失败";
      toast.error(message);
    }
  };

  const saveDraft = async () => {
    if (!courseId) {
      toast.error("请先选择课程");
      return;
    }
    try {
      if (!gradeItems.length) {
        toast.error("当前课程暂无可保存成绩记录");
        return;
      }
      await batchSaveGrades({
        records: saveRecords(gradeItems)
      });
      toast.success("草稿已写入成绩库");
      await gradesReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存草稿失败");
    }
  };

  const saveWeightConfig = async () => {
    if (!courseId) {
      toast.error("请先选择课程");
      return;
    }
    if (gradeWeightTotal(weightDraft) !== 100) {
      toast.error("成绩权重合计必须为 100%");
      return;
    }

    try {
      const savedComponents = await saveGradeComponents(courseId, {
        components: weightsToComponents(weightDraft)
      });
      const nextWeights = componentsToWeights(savedComponents);
      setGradeWeightsByCourse((current) => ({ ...current, [courseId]: nextWeights }));
      setWeightOpen(false);
      toast.success("成绩权重已保存并应用到当前课程");
      await componentsReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "权重设置保存失败");
    }
  };

  const displayState = getDisplayState(
    mode,
    coursesReq.loading || gradesReq.loading,
    coursesReq.error || gradesReq.error,
    (coursesReq.data ?? []).length > 0
  );

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="成绩录入"
        title="成绩录入"
        description="成绩列表来自任课课程，保存草稿和提交审核都会写入后端成绩库。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <FilterPanel title="录入上下文">
          <Select
            value={courseId}
            onChange={setSelectedCourse}
            aria-label="课程"
            options={courseOptions.map((course) => ({ label: `${course.code} ${course.name}`, value: course.id }))}
          />
          <Select
            value={teachingClass}
            onChange={setTeachingClass}
            aria-label="教学班"
            options={teachingClassOptions.map((label) => ({ label, value: label }))}
          />
          <Select
            value={gradeStatus}
            onChange={setGradeStatus}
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
        </FilterPanel>

        <ActionToolbar>
          <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Button variant="secondary" size="sm" onClick={() => void saveDraft()}>
              <Save className="h-4 w-4" />
              保存草稿
            </Button>
            <Button size="sm" onClick={() => setConfirm(true)}>
              <Send className="h-4 w-4" />
              提交审核
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setWeightOpen(true)}>
              <Settings2 className="h-4 w-4" />
              配置权重
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              批量导入
            </Button>
          </div>

          <div className="grid min-w-0 flex-1 gap-2 text-[12px] sm:min-w-[280px]">
            {[
              ["平时", activeWeights.regular, "bg-[#111111]"],
              ["期中", activeWeights.midterm, "bg-[#6F6F68]"],
              ["期末", activeWeights.final, "bg-[#D71920]"],
              ["实验", activeWeights.experiment, "bg-[#8A8A84]"]
            ].map(([label, weight, color]) => (
              <div key={label} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2">
                <span>{label} {weight}%</span>
                <div className="h-2 overflow-hidden rounded-full bg-[#EFEFEB]">
                  <div className={`h-full ${color}`} style={{ width: `${weight}%` }} />
                </div>
              </div>
            ))}
            <div className="text-[11px] font-semibold text-[#6F6F68]">权重合计 {activeWeightTotal}%</div>
          </div>
        </ActionToolbar>

        <GradeInputTable records={records} onRecordChange={patchGradeRecord} weights={activeWeights} />
      </PageStateBoundary>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="提交成绩审核"
        description="将按当前课程成绩发起审核。"
        confirmText="提交审核"
        onConfirm={() => void onSubmitReview()}
      />

      <DetailDrawer open={weightOpen} onOpenChange={setWeightOpen} title="成绩权重设置" description="当前课程权重合计必须为 100%">
        <div className="grid gap-3">
          {[
            ["regular", "平时成绩权重"],
            ["midterm", "期中成绩权重"],
            ["final", "期末成绩权重"],
            ["experiment", "实验成绩权重"]
          ].map(([key, label]) => (
            <label key={key} className="grid gap-1.5 text-[12px] font-semibold text-[#111111]">
                <span>{label}</span>
              <Input
                type="number"
                min={0}
                max={100}
                value={weightDraft[key as keyof GradeWeightConfig]}
                aria-label={label}
                onChange={(event) =>
                  setWeightDraft((current) => ({
                    ...current,
                    [key]: Math.max(0, Math.min(100, Number(event.target.value) || 0))
                  }))
                }
              />
            </label>
          ))}
          <div className={cn("rounded-[8px] border px-3 py-2 text-[12px] font-semibold", gradeWeightTotal(weightDraft) === 100 ? "border-[#E5E5E0] text-[#111111]" : "border-[#D71920] text-[#D71920]")}>
            当前合计：{gradeWeightTotal(weightDraft)}%
          </div>
          <Button onClick={() => void saveWeightConfig()} disabled={gradeWeightTotal(weightDraft) !== 100 || componentsReq.loading}>
            保存权重
          </Button>
        </div>
      </DetailDrawer>

      <DetailDrawer open={importOpen} onOpenChange={setImportOpen} title="批量导入成绩" description="支持粘贴 Excel 数据或导入模板文件">
        <div className="grid gap-3">
          <Input placeholder="导入批次备注" />
          <Button
            onClick={() => {
              toast.success("导入任务已创建");
              setImportOpen(false);
            }}
          >
            创建导入任务
          </Button>
        </div>
      </DetailDrawer>
    </div>
  );
}

interface GradeAuditRow {
  id: string;
  requestNo: string;
  courseName: string;
  teacher: string;
  studentCount: number;
  entered: number;
  missing: number;
  abnormal: number;
  submittedAt: string;
  status: string;
}

export function GradeAuditPage() {
  const auth = useAuth();
  const [mode, setMode] = useState<PageMode>("default");
  const [selected, setSelected] = useState<GradeAuditRow | null>(null);
  const canPublish = auth.user?.permissions.includes("grades.publish") ?? false;

  const requestsReq = useRequest(
    async () => (await listGradeReviewRequests({ page: 1, pageSize: 100 })).items as GradeAuditRow[],
    []
  );
  const rows = requestsReq.data ?? [];

  const columns: Column<GradeAuditRow>[] = [
    { key: "courseName", header: "课程名称", render: (row) => <b>{row.courseName}</b> },
    { key: "teacher", header: "任课教师", render: (row) => row.teacher },
    { key: "studentCount", header: "学生人数", render: (row) => row.studentCount },
    { key: "entered", header: "已录入人数", render: (row) => row.entered },
    { key: "missing", header: "未录入人数", render: (row) => row.missing },
    {
      key: "abnormal",
      header: "异常成绩数",
      render: (row) => <span className={row.abnormal > 0 ? "font-bold text-[#D71920]" : ""}>{row.abnormal}</span>
    },
    { key: "submittedAt", header: "提交时间", render: (row) => row.submittedAt },
    { key: "status", header: "审核状态", render: (row) => <StatusTag value={row.status} /> },
    {
      key: "action",
      header: "操作",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setSelected(row)}>
          审核
        </Button>
      )
    }
  ];

  const displayState = getDisplayState(mode, requestsReq.loading, requestsReq.error, rows.length > 0);

  const doAction = async (action: "approve" | "reject" | "publish") => {
    if (!selected) return;
    try {
      if (action === "approve") await approveReviewRequest(selected.id, { comment: "approved in ui" });
      if (action === "reject") await rejectReviewRequest(selected.id, { comment: "rejected in ui" });
      if (action === "publish") await publishReviewRequest(selected.id, { comment: "published in ui" });
      toast.success("审核操作成功");
      await requestsReq.reload();
      setSelected(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "审核失败";
      toast.error(message);
    }
  };

  const doBulkAction = async (action: "approve" | "reject" | "publish", targets: GradeAuditRow[]) => {
    if (!targets.length) return;
    try {
      await Promise.all(
        targets.map((target) => {
          if (action === "approve") return approveReviewRequest(target.id, { comment: "bulk approved in ui" });
          if (action === "reject") return rejectReviewRequest(target.id, { comment: "bulk rejected in ui" });
          return publishReviewRequest(target.id, { comment: "bulk published in ui" });
        })
      );
      toast.success(`已处理 ${targets.length} 条成绩审核记录`);
      await requestsReq.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "批量审核失败";
      toast.error(message);
    }
  };

  const summaryBase = rows.reduce(
    (acc, row) => {
      acc.studentCount += row.studentCount;
      acc.entered += row.entered;
      acc.abnormal += row.abnormal;
      return acc;
    },
    { studentCount: 0, entered: 0, abnormal: 0 }
  );

  const scoreDistribution = [
    { range: "90+", value: Math.max(0, summaryBase.entered - summaryBase.abnormal) },
    { range: "80-89", value: Math.max(0, Math.floor(summaryBase.entered * 0.35)) },
    { range: "70-79", value: Math.max(0, Math.floor(summaryBase.entered * 0.25)) },
    { range: "60-69", value: Math.max(0, Math.floor(summaryBase.entered * 0.15)) },
    { range: "<60", value: summaryBase.abnormal }
  ];

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="成绩审核"
        title="成绩审核"
        description="支持通过、退回和发布操作，附带分布图和异常成绩提示。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-5">
          <SummaryCard label="待审核" value={rows.filter((row) => row.status.includes("SUBMITTED") || row.status.includes("待")).length} />
          <SummaryCard label="已通过" value={rows.filter((row) => row.status.includes("APPROVED") || row.status.includes("通过")).length} />
          <SummaryCard label="已退回" value={rows.filter((row) => row.status.includes("REJECTED") || row.status.includes("退回")).length} />
          <SummaryCard label="已发布" value={rows.filter((row) => row.status.includes("PUBLISHED") || row.status.includes("发布")).length} />
          <SummaryCard label="异常成绩" value={rows.reduce((sum, row) => sum + row.abnormal, 0)} tone="red" />
        </section>

        <DataTable
          data={rows}
          columns={columns}
          title="成绩审核列表"
          onRowClick={setSelected}
          bulkActions={[
            {
              label: "批量通过",
              icon: <CheckCircle2 className="h-3.5 w-3.5" />,
              onClick: (targets) => void doBulkAction("approve", targets)
            },
            {
              label: "批量退回",
              icon: <FileWarning className="h-3.5 w-3.5" />,
              onClick: (targets) => void doBulkAction("reject", targets)
            },
            ...(canPublish
              ? [
                  {
                    label: "批量发布",
                    icon: <Send className="h-3.5 w-3.5" />,
                    onClick: (targets: GradeAuditRow[]) => void doBulkAction("publish", targets)
                  }
                ]
              : [])
          ]}
        />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="成绩审核抽屉"
        description={selected?.courseName}
        width="min(92vw, 760px)"
      >
        {selected ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["课程信息", `${selected.courseName} / ${selected.teacher}`],
                ["录入进度", `${selected.entered}/${selected.studentCount}`],
                ["异常成绩", selected.abnormal],
                ["教师说明", "成绩已按课程大纲权重计算。"]
              ]}
            />

            <ChartCard title="成绩分布图" conclusion="低分样本建议二次复核。">
              <BarChart data={scoreDistribution}>
                <CartesianGrid stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {scoreDistribution.map((entry) => (
                    <Cell key={entry.range} fill={entry.range === "<60" ? "#D71920" : "#111111"} />
                  ))}
                </Bar>
              </BarChart>
            </ChartCard>

            <ActionToolbar>
              <Input placeholder="审核意见" className="max-w-md" />
              <div className="flex gap-2">
                <Button onClick={() => void doAction("approve")}>通过</Button>
                <Button variant="secondary" onClick={() => void doAction("reject")}>
                  退回修改
                </Button>
                {canPublish ? (
                  <Button variant="destructive" onClick={() => void doAction("publish")}>
                    发布
                  </Button>
                ) : null}
              </div>
            </ActionToolbar>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}

const ATTENDANCE_STATUS_OPTIONS = [
  { label: "正常", value: "NORMAL" },
  { label: "迟到", value: "LATE" },
  { label: "请假", value: "LEAVE" },
  { label: "旷课", value: "ABSENT" }
] as const;

function toAttendanceStatusCode(value: string): (typeof ATTENDANCE_STATUS_OPTIONS)[number]["value"] {
  const hit = ATTENDANCE_STATUS_OPTIONS.find((option) => option.label === value || option.value === value);
  return hit?.value ?? "NORMAL";
}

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

export function AttendancePage() {
  const auth = useAuth();
  const [mode, setMode] = useState<PageMode>("default");
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<AttendanceSessionItem | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrData, setQrData] = useState<Awaited<ReturnType<typeof issueAttendanceQr>> | null>(null);
  const [fixRecord, setFixRecord] = useState<AttendanceRecord | null>(null);
  const [fixReason, setFixReason] = useState("");
  const [leaveReview, setLeaveReview] = useState<LeaveRequestItem | null>(null);
  const [leaveComment, setLeaveComment] = useState("");
  const [leaveSubmitting, setLeaveSubmitting] = useState<"APPROVE" | "REJECT" | null>(null);

  const roleContext = useMemo(() => {
    const roles = auth.user?.roles ?? [];
    if (roles.includes("SUPER_ADMIN") || roles.includes("ACADEMIC_ADMIN")) {
      return {
        label: "全校巡检",
        description: "按真实场次查看应到、实到、迟到和旷课，集中处理二维码签到和异常修正。"
      };
    }
    if (roles.includes("TEACHER")) {
      return {
        label: "任课教师",
        description: "只呈现本人任课场次，课堂开始前签发签到码，课后修正漏签或迟到记录。"
      };
    }
    if (roles.includes("COUNSELOR")) {
      return {
        label: "辅导员",
        description: "聚焦所带班级学生异常，便于跟进请假、迟到和旷课说明。"
      };
    }
    return {
      label: "考勤视图",
      description: "按账号数据范围查看考勤场次与学生明细。"
    };
  }, [auth.user?.roles]);

  const sessionsReq = useRequest(
    async () => (await listAttendanceSessions({ page: 1, pageSize: 100, q: keyword || undefined })).items,
    [keyword]
  );
  const summaryReq = useRequest(
    async () => getAttendanceSummary({ q: keyword || undefined }),
    [keyword]
  );
  const detailReq = useRequest(
    async () => (selected ? getAttendanceSession(selected.id) : Promise.resolve(null)),
    [selected?.id]
  );
  const leaveReq = useRequest(
    async () => (await listLeaveRequests({ page: 1, pageSize: 100, q: keyword || undefined })).items,
    [keyword]
  );

  const sessionRows = sessionsReq.data ?? [];
  const leaveRows = leaveReq.data ?? [];
  const pendingLeaveRows = leaveRows.filter((item) => item.status === "PENDING");
  const selectedDetail = detailReq.data;
  const selectedSession = selectedDetail?.session ?? selected;
  const detailRecords = (selectedDetail?.records ?? []) as AttendanceRecord[];
  const qrTargetText = qrData?.targetUrl ?? qrData?.payload ?? "--";

  const displayState = getDisplayState(
    mode,
    sessionsReq.loading || summaryReq.loading,
    sessionsReq.error || summaryReq.error,
    sessionRows.length > 0 || (summaryReq.data?.sessions ?? 0) > 0
  );
  const fallbackTotals = useMemo(
    () =>
      sessionRows.reduce(
        (acc, row) => {
          acc.sessions += 1;
          acc.expected += row.expected;
          acc.present += row.present;
          acc.leave += row.leave;
          acc.late += row.late;
          acc.absent += row.absent;
          return acc;
        },
        { sessions: 0, expected: 0, present: 0, leave: 0, late: 0, absent: 0, normal: 0, abnormal: 0 }
      ),
    [sessionRows]
  );
  const totals = summaryReq.data ?? fallbackTotals;

  const columns: Column<AttendanceSessionItem>[] = [
    { key: "courseName", header: "课程名称", render: (row) => <b>{row.courseName}</b> },
    { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
    { key: "time", header: "上课时间", render: (row) => row.time },
    { key: "place", header: "地点", render: (row) => row.place },
    { key: "expected", header: "应到", render: (row) => row.expected },
    { key: "present", header: "实到", render: (row) => row.present },
    {
      key: "abnormal",
      header: "异常",
      render: (row) => <span className={row.abnormal > 0 ? "font-bold text-[#D71920]" : ""}>{row.abnormal}</span>
    },
    { key: "method", header: "签到方式", render: (row) => row.method },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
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

  const openQr = async (session: AttendanceSessionItem) => {
    setSelected(session);
    setQrOpen(true);
    setQrLoading(true);
    setQrData(null);
    try {
      const data = await issueAttendanceQr(session.id);
      setQrData(data);
      await sessionsReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "二维码签发失败");
      setQrOpen(false);
    } finally {
      setQrLoading(false);
    }
  };

  const exportAnomalies = async () => {
    try {
      const anomalyRows = await exportAttendanceAnomalies({ q: keyword || undefined });
      downloadCsv("attendance-anomalies.csv", [
        ["学号", "姓名", "班级", "课程", "教师", "时间", "地点", "状态", "签到时间", "备注"],
        ...anomalyRows.map((record) => [
          record.studentId,
          record.studentName,
          record.className,
          record.courseName,
          record.teacher,
          record.time,
          record.place,
          localizeStatus(record.status),
          record.checkInTime || "--",
          record.remark || "--"
        ])
      ]);
      toast.success(`已导出 ${anomalyRows.length} 条异常记录`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导出异常失败");
    }
  };

  const saveFixRecord = async () => {
    if (!fixRecord) return;
    if (!fixReason.trim()) {
      toast.error("请填写修正原因");
      return;
    }
    try {
      await updateAttendanceRecord(fixRecord.id, {
        status: toAttendanceStatusCode(fixRecord.status),
        reason: fixReason.trim()
      });
      toast.success("考勤修正已写入数据库");
      setFixRecord(null);
      setFixReason("");
      await Promise.all([sessionsReq.reload(), detailReq.reload()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "考勤修正失败");
    }
  };

  const handleLeaveAction = async (action: "APPROVE" | "REJECT") => {
    if (!leaveReview) return;
    if (action === "REJECT" && !leaveComment.trim()) {
      toast.error("驳回时请填写审批意见");
      return;
    }
    setLeaveSubmitting(action);
    try {
      await submitLeaveRequestAction(leaveReview.id, { action, comment: leaveComment.trim() || undefined });
      toast.success(action === "APPROVE" ? "请假申请已通过，考勤已同步为请假" : "请假申请已驳回");
      setLeaveReview(null);
      setLeaveComment("");
      await Promise.all([leaveReq.reload(), sessionsReq.reload(), summaryReq.reload(), detailReq.reload()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "请假审批失败");
    } finally {
      setLeaveSubmitting(null);
    }
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow={roleContext.label}
        title="考勤管理"
        description={roleContext.description}
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <SummaryCard label="场次数" value={totals.sessions} icon={<CalendarCheck />} />
          <SummaryCard label="应到人数" value={totals.expected} icon={<Users2 />} />
          <SummaryCard label="实到人数" value={totals.present} icon={<UserCheck />} />
          <SummaryCard label="请假人数" value={totals.leave} icon={<FileWarning />} />
          <SummaryCard label="待批请假" value={pendingLeaveRows.length} icon={<PanelRightOpen />} tone={pendingLeaveRows.length ? "red" : "black"} />
          <SummaryCard label="迟到人数" value={totals.late} icon={<Clock3 />} tone="red" />
          <SummaryCard label="旷课人数" value={totals.absent} icon={<UserX />} tone="red" />
        </section>

        <ActionToolbar>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Input
              className="min-w-[220px] sm:max-w-xs"
              placeholder="搜索课程、教师或地点"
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
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={!selectedSession}
              onClick={() => {
                if (selectedSession) void openQr(selectedSession);
              }}
            >
              <QrCode className="h-4 w-4" />
              签发签到码
            </Button>
            <Button variant="secondary" onClick={() => void exportAnomalies()}>
              <Download className="h-4 w-4" />
              导出异常
            </Button>
          </div>
        </ActionToolbar>

        <DataTable data={sessionRows} columns={columns} title="课程考勤场次" onRowClick={setSelected} />

        <section className="nothing-card p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#D71920]">辅导员审批</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">请假审批明细</h3>
            </div>
            <StatusTag value={`${pendingLeaveRows.length} 条待审批`} />
          </div>
          {leaveReq.error ? (
            <div className="rounded-[8px] border border-[#F2C8C8] bg-[#FFF7F7] p-3 text-[12px] font-semibold leading-5 text-[#A32020]">
              请假审批明细暂时不可用：{leaveReq.error.message}
            </div>
          ) : leaveReq.loading ? (
            <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-6 text-center text-[13px] font-semibold text-[#6F6F68]">
              正在加载请假申请...
            </div>
          ) : (
            <DataTable
              data={leaveRows}
              pageSize={6}
              title="请假申请列表"
              onRowClick={(row) => {
                setLeaveReview(row);
                setLeaveComment("");
              }}
              columns={[
                { key: "student", header: "学生", render: (row) => <b>{row.studentName} / {row.studentId}</b> },
                { key: "className", header: "班级", render: (row) => row.className },
                { key: "courseName", header: "课程", render: (row) => row.courseName },
                { key: "time", header: "上课时间地点", render: (row) => `${row.time} / ${row.place || "--"}` },
                { key: "leaveTime", header: "请假时间", render: (row) => row.leaveTime || row.time },
                { key: "reason", header: "请假原因", render: (row) => <span className="block max-w-[240px] truncate" title={row.reason}>{row.reason}</span> },
                { key: "status", header: "状态", render: (row) => <StatusTag value={row.statusLabel} /> },
                { key: "appliedAt", header: "提交时间", render: (row) => row.appliedAt },
                {
                  key: "action",
                  header: "操作",
                  render: (row) => (
                    <Button
                      size="sm"
                      variant={row.status === "PENDING" ? "default" : "secondary"}
                      onClick={() => {
                        setLeaveReview(row);
                        setLeaveComment("");
                      }}
                    >
                      <PanelRightOpen className="h-4 w-4" />
                      {row.status === "PENDING" ? "审批" : "详情"}
                    </Button>
                  )
                }
              ]}
            />
          )}
        </section>
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title="考勤详情"
        description={selectedSession?.courseName}
        width="min(92vw, 820px)"
      >
        {selectedSession ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["课程", `${selectedSession.courseCode} ${selectedSession.courseName}`],
                ["教师", selectedSession.teacher || "--"],
                ["时间地点", `${selectedSession.time} / ${selectedSession.place}`],
                ["签到方式", selectedSession.method],
                ["应到 / 实到", `${selectedSession.expected} / ${selectedSession.present}`],
                ["异常", `${selectedSession.abnormal} 人`]
              ]}
            />

            <ActionToolbar>
              <div className="text-[12px] leading-5 text-[#6F6F68]">
                异常数按当前场次学生明细计算，迟到与旷课计入异常，请假单独列出。
              </div>
              <Button onClick={() => void openQr(selectedSession)}>
                <QrCode className="h-4 w-4" />
                签发本场签到码
              </Button>
            </ActionToolbar>

            <DataTable
              data={detailRecords}
              title="学生考勤表"
              pageSize={6}
              columns={[
                { key: "studentId", header: "学号", render: (row) => <span className="font-mono-num">{row.studentId}</span> },
                { key: "studentName", header: "姓名", render: (row) => row.studentName },
                { key: "className", header: "班级", render: (row) => row.className },
                { key: "status", header: "签到状态", render: (row) => <StatusTag value={row.status} /> },
                { key: "checkInTime", header: "签到时间", render: (row) => row.checkInTime || "--" },
                { key: "leave", header: "请假状态", render: (row) => (row.leave ? "有请假记录" : "--") },
                { key: "remark", header: "备注", render: (row) => row.remark || "--" },
                {
                  key: "action",
                  header: "操作",
                  render: (row) => (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setFixRecord(row);
                        setFixReason("");
                      }}
                    >
                      修正
                    </Button>
                  )
                }
              ]}
            />
          </div>
        ) : null}
      </DetailDrawer>

      <Dialog
        open={qrOpen}
        onOpenChange={(open) => {
          setQrOpen(open);
          if (!open) setQrData(null);
        }}
      >
        <DialogContent className="z-[80] w-[min(96vw,720px)]">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg font-bold">二维码签到</DialogTitle>
            <DialogDescription className="text-[13px] text-[#6F6F68]">
              {selectedSession ? `${selectedSession.courseName} / ${selectedSession.time}` : "选择场次后签发"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <div className="grid justify-items-center gap-2">
              <div className="flex h-[300px] w-[300px] max-w-full items-center justify-center rounded-[8px] border border-[#111111] bg-white p-4 shadow-[0_16px_44px_-32px_rgba(17,17,17,0.8)]">
                {qrLoading ? (
                  <div className="grid justify-items-center gap-2 text-[12px] font-semibold text-[#6F6F68]">
                    <RefreshCw className="h-5 w-5 animate-spin" />
                    签发中...
                  </div>
                ) : qrData ? (
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrData.qrSvg)}`}
                    alt="考勤签到二维码"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="text-[12px] text-[#6F6F68]">暂无签到码</div>
                )}
              </div>
              <div className="text-center text-[12px] font-semibold leading-5 text-[#6F6F68]">学生扫码后进入学生端考勤页</div>
            </div>
            <div className="grid min-w-0 content-start gap-3">
              <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                <div className="mb-1 text-[11px] font-semibold text-[#6F6F68]">扫码跳转</div>
                <div className="break-all font-mono text-[12px] font-semibold leading-5 text-[#111111]">{qrTargetText}</div>
              </div>
              <KeyValueGrid
                rows={[
                  ["Token", qrData?.token ? `${qrData.token.slice(0, 8)}...${qrData.token.slice(-6)}` : "--"],
                  ["签发时间", qrData?.issuedAt ? formatDateTime(qrData.issuedAt, true) : "--"],
                  ["过期时间", qrData?.expiresAt ? formatDateTime(qrData.expiresAt, true) : "--"],
                  ["刷新周期", qrData ? `${qrData.refreshIntervalSec} 秒` : "--"]
                ]}
              />
              <Button
                className="w-full"
                onClick={() => {
                  if (selectedSession) void openQr(selectedSession);
                }}
                disabled={!selectedSession || qrLoading}
              >
                <RefreshCw className={cn("h-4 w-4", qrLoading && "animate-spin")} />
                重新签发
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <DetailDrawer
        open={!!leaveReview}
        onOpenChange={(open) => {
          if (!open) {
            setLeaveReview(null);
            setLeaveComment("");
            setLeaveSubmitting(null);
          }
        }}
        title={leaveReview?.status === "PENDING" ? "请假审批" : "请假申请详情"}
        description={leaveReview ? `${leaveReview.studentName} / ${leaveReview.courseName}` : undefined}
        width="min(92vw, 720px)"
      >
        {leaveReview ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["学生", `${leaveReview.studentName} / ${leaveReview.studentId}`],
                ["班级院系", `${leaveReview.className} / ${leaveReview.department}`],
                ["课程", `${leaveReview.courseCode} ${leaveReview.courseName}`],
                ["任课教师", leaveReview.teacher || "--"],
                ["上课时间地点", `${leaveReview.time} / ${leaveReview.place || "--"}`],
                ["学生请假时间", leaveReview.leaveTime || leaveReview.time],
                ["当前状态", <StatusTag value={leaveReview.statusLabel} />],
                ["提交时间", leaveReview.appliedAt],
                ["审批人", leaveReview.approver || "--"]
              ]}
            />
            <section className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
              <p className="text-[11px] font-bold text-[#6F6F68]">请假原因</p>
              <p className="mt-2 whitespace-pre-wrap text-[13px] font-semibold leading-6 text-[#111111]">{leaveReview.reason}</p>
            </section>
            {leaveReview.status === "PENDING" ? (
              <section className="grid gap-3">
                <Textarea
                  className="min-h-24"
                  value={leaveComment}
                  onChange={(event) => setLeaveComment(event.target.value)}
                  placeholder="填写审批意见。通过可选填，驳回必填。"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button onClick={() => void handleLeaveAction("APPROVE")} disabled={!!leaveSubmitting}>
                    <CheckCircle2 className="h-4 w-4" />
                    {leaveSubmitting === "APPROVE" ? "处理中" : "通过并同步考勤"}
                  </Button>
                  <Button variant="destructive" onClick={() => void handleLeaveAction("REJECT")} disabled={!!leaveSubmitting}>
                    <UserX className="h-4 w-4" />
                    {leaveSubmitting === "REJECT" ? "处理中" : "驳回申请"}
                  </Button>
                </div>
              </section>
            ) : (
              <KeyValueGrid
                rows={[
                  ["处理时间", leaveReview.approvedAt || "--"],
                  ["处理意见", leaveReview.rejectedReason || "已同步考勤记录"]
                ]}
              />
            )}
          </div>
        ) : null}
      </DetailDrawer>

      <DetailDrawer
        open={!!fixRecord}
        onOpenChange={(open) => {
          if (!open) {
            setFixRecord(null);
            setFixReason("");
          }
        }}
        title="修正考勤"
        description={fixRecord?.studentName}
      >
        {fixRecord ? (
          <div className="grid gap-3">
            <KeyValueGrid rows={[["学生", fixRecord.studentName], ["课程", fixRecord.courseName], ["当前状态", <StatusTag value={fixRecord.status} />]]} />
            <Select
              value={toAttendanceStatusCode(fixRecord.status)}
              onChange={(value) => setFixRecord((record) => (record ? { ...record, status: value as AttendanceRecord["status"] } : record))}
              aria-label="考勤状态"
              options={ATTENDANCE_STATUS_OPTIONS.map((option) => ({ label: option.label, value: option.value }))}
            />
            <Input placeholder="修正原因（必填）" value={fixReason} onChange={(event) => setFixReason(event.target.value)} />
            <Button onClick={() => void saveFixRecord()}>
              <Save className="h-4 w-4" />
              保存修正
            </Button>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}


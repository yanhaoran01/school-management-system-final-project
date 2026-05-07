import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  CirclePause,
  Download,
  FileText,
  FileWarning,
  GraduationCap,
  Home,
  IdCard,
  Phone,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserRoundCog,
  UserX,
  XCircle
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  ActionToolbar,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  FilterPanel,
  KeyValueGrid,
  PageHeader,
  PageStateBoundary,
  PercentBar,
  SensitiveField,
  StateSwitcher,
  StatusTag,
  StudentIdentityCard,
  SummaryCard
} from "@/components/domain/CoreComponents";
import { maskAddress, maskIdCard, maskPhone } from "@/lib/utils";
import type { Column, PageMode, Student } from "@/types";
import {
  getStudentAuditLogs,
  getStudentAttendance,
  getStudentGrades,
  getStudentOptions,
  getStudentProfile,
  getStudentRisks,
  createStudent,
  deleteStudent,
  listStudentAcademicChanges,
  listStudents,
  updateStudent,
  type SaveStudentPayload,
  type StudentOptions
} from "@/lib/api";
import { ApiError } from "@/lib/api/types";
import { useRequest } from "@/lib/hooks/use-request";
import { useAuth } from "@/contexts/AuthContext";

const ALL_DEPARTMENT = "ALL";
const ALL_STATUS = "ALL";
const ALL_ETHNICITY = "全部民族";
const ALL_POLITICS = "政治面貌";
const ALL_ENTRY = "入学年份";
const ALL_ARCHIVE = "档案完整度";
const ALL_FEE = "是否欠费";
const ALL_RISK = "风险状态";
const ALL_MAJOR = "全部专业";
const ALL_CLASS = "全部班级";
const ALL_GRADE = "全部年级";

type StudentFormMode = "create" | "edit";
type SensitiveFieldKey = "idCard" | "phone" | "address";

interface StudentFormState {
  studentNo: string;
  name: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  idCard: string;
  phone: string;
  address: string;
  nation: string;
  politics: string;
  departmentId: string;
  majorId: string;
  classId: string;
  counselorId: string;
  entryYear: string;
  status: "ENROLLED" | "SUSPENDED" | "DROPPED" | "GRADUATED";
  archiveCompletion: string;
  gpa: string;
  credits: string;
  feeDue: string;
}

const statusCodeByLabel: Record<string, StudentFormState["status"]> = {
  在读: "ENROLLED",
  休学: "SUSPENDED",
  退学: "DROPPED",
  毕业: "GRADUATED"
};

const genderCodeByLabel: Record<string, StudentFormState["gender"]> = {
  男: "MALE",
  女: "FEMALE",
  其他: "OTHER"
};

function firstOptionId(options: StudentOptions | null | undefined, key: "departments" | "majors" | "classes" | "counselors") {
  return options?.[key]?.[0]?.id ?? "";
}

function buildStudentForm(options: StudentOptions | null | undefined, student?: Student | null, mode: StudentFormMode = "create"): StudentFormState {
  return {
    studentNo: student?.studentNo ?? student?.id ?? "",
    name: student?.name ?? "",
    gender: genderCodeByLabel[student?.gender ?? "男"] ?? "MALE",
    idCard: mode === "edit" ? "" : (student?.idCard ?? ""),
    phone: mode === "edit" ? "" : (student?.phone ?? ""),
    address: mode === "edit" ? "" : (student?.address ?? ""),
    nation: student?.nation ?? "汉族",
    politics: student?.politics ?? "共青团员",
    departmentId: student?.departmentId ?? firstOptionId(options, "departments"),
    majorId: student?.majorId ?? firstOptionId(options, "majors"),
    classId: student?.classId ?? firstOptionId(options, "classes"),
    counselorId: firstOptionId(options, "counselors"),
    entryYear: String(student?.entryYear ?? new Date().getFullYear()),
    status: (student?.statusCode as StudentFormState["status"] | undefined) ?? statusCodeByLabel[student?.status ?? "在读"] ?? "ENROLLED",
    archiveCompletion: String(student?.archiveCompletion ?? 100),
    gpa: String(student?.gpa ?? 0),
    credits: String(student?.credits ?? 0),
    feeDue: String(student?.feeDue ?? 0)
  };
}

function cleanOptionalSensitive(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("*")) return undefined;
  return trimmed;
}

function textValue(value: unknown, fallback = "--"): string {
  if (value == null || typeof value === "boolean") return fallback;
  if (typeof value === "string") return value.trim() || fallback;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : fallback;
  if (Array.isArray(value)) {
    const values: string[] = value.map((item) => textValue(item, "")).filter(Boolean);
    return values.length ? values.join(" / ") : fallback;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return textValue(record.name ?? record.label ?? record.title ?? record.value ?? record.id, fallback);
  }
  return fallback;
}

function mergeStudentProfile(current: Student | null | undefined, next: Student): Student {
  return {
    ...(current ?? next),
    ...next,
    riskTags: Array.isArray(next.riskTags) ? next.riskTags : current?.riskTags ?? [],
    avatarTone: textValue(next.avatarTone ?? current?.avatarTone, "#111111")
  };
}

function preserveRevealedStudentProfile(
  profile: Student,
  revealed: Record<string, boolean>,
  values: Partial<Record<SensitiveFieldKey, string>>
): Student {
  if (!profile.sensitiveMasked) return profile;
  let next: Student | null = null;
  for (const field of ["idCard", "phone", "address"] as const) {
    if (revealed[field] && values[field] && profile[field] !== values[field]) {
      next ??= { ...profile };
      next[field] = values[field];
    }
  }
  return next ?? profile;
}

function getSensitiveRevealErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "登录状态已过期，请重新登录后再查看敏感字段";
    if (error.status === 403 || error.code === "SENSITIVE_FIELD_FORBIDDEN") return "当前账号没有查看敏感字段权限，请切换管理员账号";
  }
  return error instanceof Error ? error.message : "敏感字段查看失败，请稍后重试";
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

function DrawerMetric({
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
          ? "border-[#D71920]/25 bg-[#D71920]/7"
          : tone === "accent"
            ? "border-[var(--accent)]/25 bg-[var(--accent)]/8"
            : "border-[var(--border)] bg-[var(--surface-2)]"
      ].join(" ")}
    >
      <div className="text-[11px] font-bold text-[var(--muted)]">{label}</div>
      <div className="mt-1 font-mono-num text-[22px] font-black leading-none text-[var(--foreground)]">{value}</div>
    </div>
  );
}

function DrawerInfoRow({
  icon,
  label,
  value
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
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

function StudentDrawerProfile({
  student,
  canUpdate,
  canDelete,
  onOpenDetail,
  onEdit,
  onChange,
  onDelete
}: {
  student: Student;
  canUpdate: boolean;
  canDelete: boolean;
  onOpenDetail: () => void;
  onEdit: () => void;
  onChange: () => void;
  onDelete: () => void;
}) {
  const gpa = Number(student.gpa);
  const credits = Number(student.credits);
  const archiveCompletion = Number(student.archiveCompletion);
  const attendanceAlerts = Number(student.attendanceAlerts);
  const feeDue = Number(student.feeDue);
  const riskTags = Array.isArray(student.riskTags) ? student.riskTags : [];
  const archiveDanger = Number.isFinite(archiveCompletion) && archiveCompletion < 85;
  const hasRisk = riskTags.length > 0 || (Number.isFinite(attendanceAlerts) && attendanceAlerts > 0) || (Number.isFinite(feeDue) && feeDue > 0);

  return (
    <div className="grid gap-3.5">
      <section className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--card)]">
        <div className="relative grid gap-4 border-b border-[var(--border)] bg-[linear-gradient(135deg,var(--surface-2),var(--card))] p-4">
          <div className="absolute right-4 top-4">
            <StatusTag value={student.status} />
          </div>
          <div className="flex min-w-0 items-start gap-3 pr-16">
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
          <div className="grid grid-cols-4 gap-2">
            <DrawerMetric label="GPA" value={Number.isFinite(gpa) ? gpa.toFixed(2) : "--"} tone={Number.isFinite(gpa) && gpa < 2.5 ? "danger" : "default"} />
            <DrawerMetric label="学分" value={Number.isFinite(credits) ? credits : "--"} />
            <DrawerMetric label="档案" value={Number.isFinite(archiveCompletion) ? `${archiveCompletion}%` : "--"} tone={archiveDanger ? "danger" : "accent"} />
            <DrawerMetric label="预警" value={(Number.isFinite(attendanceAlerts) ? attendanceAlerts : 0) + riskTags.length} tone={hasRisk ? "danger" : "default"} />
          </div>
        </div>

        <div className="grid gap-3 p-3.5">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[12px] font-bold text-[var(--foreground)]">档案完整度</div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">最近更新 {student.updatedAt}</div>
              </div>
              <div className="font-mono-num text-[16px] font-black text-[var(--foreground)]">{Number.isFinite(archiveCompletion) ? `${archiveCompletion}%` : "--"}</div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--card)]">
              <div
                className={archiveDanger ? "h-full rounded-full bg-[#D71920]" : "h-full rounded-full bg-[var(--accent)]"}
                style={{ width: `${Number.isFinite(archiveCompletion) ? Math.max(0, Math.min(100, archiveCompletion)) : 0}%` }}
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <DrawerInfoRow icon={<IdCard className="h-4 w-4" />} label="学籍身份" value={`${student.gender} / ${student.nation} / ${student.politics}`} />
            <DrawerInfoRow icon={<GraduationCap className="h-4 w-4" />} label="入学与年级" value={`${student.entryYear} / ${student.grade}`} />
            <DrawerInfoRow icon={<UserRoundCog className="h-4 w-4" />} label="辅导员" value={student.counselor} />
            <DrawerInfoRow icon={<Phone className="h-4 w-4" />} label="联系电话" value={maskPhone(student.phone)} />
            <DrawerInfoRow icon={<Home className="h-4 w-4" />} label="宿舍与住址" value={`${student.dorm || "--"} / ${maskAddress(student.address)}`} />
            <DrawerInfoRow icon={<ShieldAlert className="h-4 w-4" />} label="风险概览" value={riskTags.length ? riskTags.join(" / ") : "暂无风险标签"} />
          </div>

          <div className="grid gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-[var(--foreground)]">待办判断</div>
                <div className="mt-1 text-[11px] text-[var(--muted)]">欠费、考勤、毕业风险会在这里聚合</div>
              </div>
              <StatusTag value={hasRisk ? "异常预警" : "正常"} />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-[7px] bg-[var(--surface-2)] p-2">
                <div className="text-[11px] text-[var(--muted)]">欠费</div>
                <div className="font-mono-num text-[14px] font-black">{Number.isFinite(feeDue) && feeDue > 0 ? `${feeDue}` : "0"}</div>
              </div>
              <div className="rounded-[7px] bg-[var(--surface-2)] p-2">
                <div className="text-[11px] text-[var(--muted)]">考勤异常</div>
                <div className="font-mono-num text-[14px] font-black">{Number.isFinite(attendanceAlerts) ? attendanceAlerts : 0}</div>
              </div>
              <div className="rounded-[7px] bg-[var(--surface-2)] p-2">
                <div className="text-[11px] text-[var(--muted)]">毕业风险</div>
                <div className="truncate text-[14px] font-black">{student.graduationRisk || "无"}</div>
              </div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button onClick={onOpenDetail}>
              <FileText className="h-4 w-4" />
              完整详情
            </Button>
            {canUpdate ? (
              <Button variant="secondary" onClick={onEdit}>
                <Pencil className="h-4 w-4" />
                编辑档案
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onChange}>
              <Send className="h-4 w-4" />
              发起异动
            </Button>
            {canDelete ? (
              <Button variant="destructive" onClick={onDelete}>
                <Trash2 className="h-4 w-4" />
                删除档案
              </Button>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function StudentForm({
  mode,
  options,
  student,
  submitLabel,
  onSubmit
}: {
  mode: StudentFormMode;
  options: StudentOptions | null | undefined;
  student?: Student | null;
  submitLabel: string;
  onSubmit: (payload: SaveStudentPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<StudentFormState>(() => buildStudentForm(options, student, mode));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildStudentForm(options, student, mode));
  }, [mode, options, student]);

  const majors = useMemo(
    () => (options?.majors ?? []).filter((item) => !form.departmentId || item.departmentId === form.departmentId),
    [form.departmentId, options?.majors]
  );
  const classes = useMemo(
    () =>
      (options?.classes ?? []).filter(
        (item) =>
          (!form.departmentId || item.departmentId === form.departmentId) &&
          (!form.majorId || item.majorId === form.majorId)
      ),
    [form.departmentId, form.majorId, options?.classes]
  );
  const counselors = useMemo(
    () => (options?.counselors ?? []).filter((item) => !form.departmentId || item.departmentId === form.departmentId),
    [form.departmentId, options?.counselors]
  );

  const patchForm = (patch: Partial<StudentFormState>) => setForm((value) => ({ ...value, ...patch }));

  const setDepartment = (departmentId: string) => {
    const nextMajor = (options?.majors ?? []).find((item) => item.departmentId === departmentId)?.id ?? "";
    const nextClass = (options?.classes ?? []).find((item) => item.departmentId === departmentId && (!nextMajor || item.majorId === nextMajor))?.id ?? "";
    const nextCounselor = (options?.counselors ?? []).find((item) => item.departmentId === departmentId)?.id ?? "";
    patchForm({ departmentId, majorId: nextMajor, classId: nextClass, counselorId: nextCounselor });
  };

  const setMajor = (majorId: string) => {
    const nextClass = (options?.classes ?? []).find((item) => item.majorId === majorId)?.id ?? "";
    patchForm({ majorId, classId: nextClass });
  };

  const submit = async () => {
    const payload: SaveStudentPayload = {
      studentNo: form.studentNo.trim(),
      name: form.name.trim(),
      gender: form.gender,
      idCard: mode === "create" ? form.idCard.trim() : cleanOptionalSensitive(form.idCard),
      phone: mode === "create" ? form.phone.trim() : cleanOptionalSensitive(form.phone),
      address: mode === "create" ? form.address.trim() : cleanOptionalSensitive(form.address),
      nation: form.nation.trim() || undefined,
      politics: form.politics.trim() || undefined,
      departmentId: form.departmentId,
      majorId: form.majorId,
      classId: form.classId,
      counselorId: form.counselorId || undefined,
      entryYear: Number(form.entryYear),
      status: form.status,
      archiveCompletion: Number(form.archiveCompletion),
      gpa: Number(form.gpa),
      credits: Number(form.credits),
      feeDue: Number(form.feeDue)
    };

    if (!payload.studentNo || !payload.name || !payload.departmentId || !payload.majorId || !payload.classId || !payload.entryYear) {
      toast.error("请补全学号、姓名、院系、专业、班级和入学年份");
      return;
    }
    if (mode === "create" && (!payload.idCard || !payload.phone || !payload.address)) {
      toast.error("新增学生需要身份证号、手机号和家庭住址");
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
        <Input value={form.studentNo} onChange={(event) => patchForm({ studentNo: event.target.value })} placeholder="学号" disabled={mode === "edit"} />
        <Input value={form.name} onChange={(event) => patchForm({ name: event.target.value })} placeholder="姓名" />
        <Select
          value={form.gender}
          onChange={(value) => patchForm({ gender: value as StudentFormState["gender"] })}
          aria-label="性别"
          options={(options?.genders ?? [
            { value: "MALE", label: "男" },
            { value: "FEMALE", label: "女" },
            { value: "OTHER", label: "其他" }
          ]).map((item) => ({ value: item.value, label: item.label }))}
        />
        <Select
          value={form.status}
          onChange={(value) => patchForm({ status: value as StudentFormState["status"] })}
          aria-label="学籍状态"
          options={(options?.statuses ?? [
            { value: "ENROLLED", label: "在读" },
            { value: "SUSPENDED", label: "休学" },
            { value: "DROPPED", label: "退学" },
            { value: "GRADUATED", label: "毕业" }
          ]).map((item) => ({ value: item.value, label: item.label }))}
        />
        <Select
          value={form.departmentId}
          onChange={setDepartment}
          aria-label="院系"
          options={(options?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
        <Select
          value={form.majorId}
          onChange={setMajor}
          aria-label="专业"
          options={majors.map((item) => ({ value: item.id, label: item.name }))}
        />
        <Select
          value={form.classId}
          onChange={(value) => patchForm({ classId: value })}
          aria-label="班级"
          options={classes.map((item) => ({ value: item.id, label: item.name }))}
        />
        <Select
          value={form.counselorId}
          onChange={(value) => patchForm({ counselorId: value })}
          aria-label="辅导员"
          options={[{ value: "", label: "暂不指定辅导员" }, ...counselors.map((item) => ({ value: item.id, label: item.name }))]}
        />
        <Input value={form.entryYear} onChange={(event) => patchForm({ entryYear: event.target.value })} placeholder="入学年份" type="number" />
        <Input value={form.nation} onChange={(event) => patchForm({ nation: event.target.value })} placeholder="民族" />
        <Input value={form.politics} onChange={(event) => patchForm({ politics: event.target.value })} placeholder="政治面貌" />
        <Input value={form.archiveCompletion} onChange={(event) => patchForm({ archiveCompletion: event.target.value })} placeholder="档案完整度" type="number" />
        <Input value={form.gpa} onChange={(event) => patchForm({ gpa: event.target.value })} placeholder="GPA" type="number" step="0.01" />
        <Input value={form.credits} onChange={(event) => patchForm({ credits: event.target.value })} placeholder="已修学分" type="number" step="0.5" />
        <Input value={form.feeDue} onChange={(event) => patchForm({ feeDue: event.target.value })} placeholder="欠费金额" type="number" />
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Input value={form.idCard} onChange={(event) => patchForm({ idCard: event.target.value })} placeholder={mode === "edit" ? "身份证号，留空不修改" : "身份证号"} />
        <Input value={form.phone} onChange={(event) => patchForm({ phone: event.target.value })} placeholder={mode === "edit" ? "手机号，留空不修改" : "手机号"} />
        <Input value={form.address} onChange={(event) => patchForm({ address: event.target.value })} placeholder={mode === "edit" ? "家庭住址，留空不修改" : "家庭住址"} />
      </div>
      <Button onClick={() => void submit()} disabled={saving}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function StudentListPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const canCreate = auth.user?.permissions.includes("students.create") ?? false;
  const canUpdate = auth.user?.permissions.includes("students.update") ?? false;
  const canDelete = auth.user?.permissions.includes("students.delete") ?? false;
  const canExport = auth.user?.permissions.includes("exports.create") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [keyword, setKeyword] = useState("");
  const [department, setDepartment] = useState(ALL_DEPARTMENT);
  const [status, setStatus] = useState(ALL_STATUS);
  const [ethnicity, setEthnicity] = useState(ALL_ETHNICITY);
  const [politics, setPolitics] = useState(ALL_POLITICS);
  const [entryYear, setEntryYear] = useState(ALL_ENTRY);
  const [archiveBand, setArchiveBand] = useState(ALL_ARCHIVE);
  const [feeFilter, setFeeFilter] = useState(ALL_FEE);
  const [riskFilter, setRiskFilter] = useState(ALL_RISK);
  const [major, setMajor] = useState(ALL_MAJOR);
  const [className, setClassName] = useState(ALL_CLASS);
  const [grade, setGrade] = useState(ALL_GRADE);
  const [bulkAction, setBulkAction] = useState("档案完整度复核");
  const [drawerStudent, setDrawerStudent] = useState<Student | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTargets, setBulkTargets] = useState<Student[]>([]);
  const searchKeyword = keyword.trim();

  const optionsReq = useRequest(() => getStudentOptions(), []);
  const studentsReq = useRequest(
    async () => {
      const res = await listStudents({
        page: 1,
        pageSize: 100,
        q: searchKeyword || undefined
      });
      return res.items;
    },
    [searchKeyword]
  );

  const students = useMemo(() => studentsReq.data ?? [], [studentsReq.data]);
  const filtered = useMemo(() => {
    return students.filter((student) => {
      const matchDepartment = department === ALL_DEPARTMENT || student.department === department;
      const matchStatus = status === ALL_STATUS || student.status === status;
      const matchEthnicity = ethnicity === ALL_ETHNICITY || student.nation === ethnicity;
      const matchPolitics = politics === ALL_POLITICS || student.politics === politics;
      const matchEntry = entryYear === ALL_ENTRY || String(student.entryYear) === entryYear;
      const matchArchive =
        archiveBand === ALL_ARCHIVE ||
        (archiveBand === "90%以上" && student.archiveCompletion >= 90) ||
        (archiveBand === "80-90%" && student.archiveCompletion >= 80 && student.archiveCompletion < 90) ||
        (archiveBand === "80%以下" && student.archiveCompletion < 80);
      const matchFee = feeFilter === ALL_FEE || (feeFilter === "是" ? student.feeDue > 0 : student.feeDue <= 0);
      const matchRisk =
        riskFilter === ALL_RISK ||
        (riskFilter === "无风险" ? student.riskTags.length === 0 : student.riskTags.some((tag) => tag.includes(riskFilter.replace("有", ""))));
      const matchMajor = major === ALL_MAJOR || student.major === major;
      const matchClass = className === ALL_CLASS || student.className === className;
      const matchGrade = grade === ALL_GRADE || `${student.entryYear}级` === grade;
      return (
        matchDepartment &&
        matchStatus &&
        matchEthnicity &&
        matchPolitics &&
        matchEntry &&
        matchArchive &&
        matchFee &&
        matchRisk &&
        matchMajor &&
        matchClass &&
        matchGrade
      );
    });
  }, [archiveBand, className, department, entryYear, ethnicity, feeFilter, grade, major, politics, riskFilter, status, students]);

  const departments = useMemo(
    () => Array.from(new Set(students.map((student) => student.department))).sort(),
    [students]
  );
  const statuses = useMemo(() => Array.from(new Set(students.map((student) => student.status))), [students]);
  const majors = useMemo(() => Array.from(new Set(students.map((student) => student.major))).sort(), [students]);
  const classes = useMemo(() => Array.from(new Set(students.map((student) => student.className))).sort(), [students]);

  const saveNewStudent = async (payload: SaveStudentPayload) => {
    await createStudent(payload);
    toast.success("新增学生档案已保存");
    setCreateOpen(false);
    await studentsReq.reload();
  };

  const saveStudentEdit = async (payload: SaveStudentPayload) => {
    if (!editStudent) return;
    const updated = await updateStudent(editStudent.uuid ?? editStudent.id, payload);
    toast.success("学生档案已修改");
    setEditStudent(null);
    setDrawerStudent((current) => (current?.id === updated.id ? updated : current));
    await studentsReq.reload();
  };

  const confirmDeleteStudent = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStudent(deleteTarget.uuid ?? deleteTarget.id);
      toast.success(`已删除 ${deleteTarget.name} 的学生档案`);
      setDeleteTarget(null);
      setDrawerStudent(null);
      await studentsReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const columns: Column<Student>[] = [
    {
      key: "identity",
      header: "学号/姓名",
      render: (student) => (
        <div>
          <b className="block">{student.name}</b>
          <span className="font-mono-num text-[#6F6F68]">{student.id}</span>
        </div>
      )
    },
    { key: "gender", header: "性别", render: (student) => student.gender },
    { key: "department", header: "院系", render: (student) => student.department },
    { key: "major", header: "专业", render: (student) => student.major },
    { key: "className", header: "班级", render: (student) => student.className },
    { key: "entryYear", header: "入学年份", render: (student) => student.entryYear },
    { key: "status", header: "学籍状态", render: (student) => <StatusTag value={student.status} /> },
    { key: "phone", header: "联系电话", render: (student) => maskPhone(student.phone) },
    { key: "counselor", header: "辅导员", render: (student) => student.counselor },
    { key: "archive", header: "档案完整度", render: (student) => <PercentBar value={student.archiveCompletion} /> },
    {
      key: "risk",
      header: "风险标签",
      render: (student) =>
        student.riskTags.length ? (
          <div className="flex flex-wrap gap-1">{student.riskTags.map((tag) => <StatusTag key={tag} value={tag} />)}</div>
        ) : (
          <span className="text-[#9b9b93]">--</span>
        )
    },
    { key: "updated", header: "最近更新时间", render: (student) => student.updatedAt },
    {
      key: "actions",
      header: "操作",
      className: "w-[178px] min-w-[178px]",
      render: (student) => (
        <div className="flex w-[154px] flex-nowrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            className="min-w-11 px-2"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/students/${student.id}`);
            }}
          >
            详情
          </Button>
          {canUpdate ? (
            <Button
              variant="secondary"
              size="sm"
              className="min-w-11 px-2"
              onClick={(event) => {
                event.stopPropagation();
                setEditStudent(student);
              }}
            >
              编辑
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              variant="destructive"
              size="sm"
              className="min-w-11 px-2"
              onClick={(event) => {
                event.stopPropagation();
                setDeleteTarget(student);
              }}
            >
              删除
            </Button>
          ) : null}
        </div>
      )
    }
  ];

  const studentExportRows = (rows: Student[]) => [
    ["学号", "姓名", "性别", "院系", "专业", "班级", "年级", "状态", "GPA", "学分", "欠费", "档案完整度", "风险标签"],
    ...rows.map((student) => [
      student.id,
      student.name,
      student.gender,
      student.department,
      student.major,
      student.className,
      student.entryYear,
      student.status,
      student.gpa,
      student.credits,
      student.feeDue,
      `${student.archiveCompletion}%`,
      student.riskTags.join(" / ")
    ])
  ];

  const exportStudents = () => {
    downloadCsv("students.csv", studentExportRows(filtered));
    toast.success(`已导出 ${filtered.length} 条学生档案`);
  };

  const exportSelectedStudents = (rows: Student[]) => {
    downloadCsv("selected-students.csv", studentExportRows(rows));
    toast.success(`已导出 ${rows.length} 条已选学生档案`);
  };

  const openBulkForRows = (rows: Student[]) => {
    setBulkTargets(rows);
    setBulkOpen(true);
  };

  const hasActiveFilter =
    Boolean(searchKeyword) ||
    department !== ALL_DEPARTMENT ||
    status !== ALL_STATUS ||
    ethnicity !== ALL_ETHNICITY ||
    politics !== ALL_POLITICS ||
    entryYear !== ALL_ENTRY ||
    archiveBand !== ALL_ARCHIVE ||
    feeFilter !== ALL_FEE ||
    riskFilter !== ALL_RISK ||
    major !== ALL_MAJOR ||
    className !== ALL_CLASS ||
    grade !== ALL_GRADE;

  const resetFilters = () => {
    setKeyword("");
    setDepartment(ALL_DEPARTMENT);
    setStatus(ALL_STATUS);
    setEthnicity(ALL_ETHNICITY);
    setPolitics(ALL_POLITICS);
    setEntryYear(ALL_ENTRY);
    setArchiveBand(ALL_ARCHIVE);
    setFeeFilter(ALL_FEE);
    setRiskFilter(ALL_RISK);
    setMajor(ALL_MAJOR);
    setClassName(ALL_CLASS);
    setGrade(ALL_GRADE);
  };

  const displayState: PageMode =
    mode !== "default"
      ? mode
      : studentsReq.loading
        ? "loading"
        : studentsReq.error
          ? "failure"
          : students.length === 0 && !hasActiveFilter
            ? "empty"
            : "default";

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="学生管理"
        title="学生档案列表"
        description="统一维护学生身份、学籍状态、档案完整度和风险标签，列表统计按当前真实查询结果更新。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState} noResultTitle="没有匹配到学生档案">
        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          <SummaryCard label="总学生数" value={students.length} icon={<UserRoundCog />} />
          <SummaryCard label="在读" value={students.filter((student) => student.status.includes("在读")).length} icon={<UserCheck />} />
          <SummaryCard label="休学" value={students.filter((student) => student.status.includes("休学")).length} icon={<CirclePause />} />
          <SummaryCard label="退学" value={students.filter((student) => student.status.includes("退学")).length} icon={<UserX />} tone="red" />
          <SummaryCard label="毕业" value={students.filter((student) => student.status.includes("毕业")).length} icon={<GraduationCap />} />
          <SummaryCard label="档案缺失" value={students.filter((student) => student.archiveCompletion < 85).length} icon={<FileWarning />} tone="red" />
          <SummaryCard label="异常预警" value={students.filter((student) => student.riskTags.length > 0).length} icon={<AlertTriangle />} tone="red" />
        </section>
        <FilterPanel
          advanced={
            <>
              <Select
                value={ethnicity}
                onChange={setEthnicity}
                aria-label="民族"
                options={["全部民族", "汉族", "回族"].map((label) => ({ label, value: label }))}
              />
              <Select
                value={politics}
                onChange={setPolitics}
                aria-label="政治面貌"
                options={["政治面貌", "共青团员", "群众", "中共预备党员"].map((label) => ({ label, value: label }))}
              />
              <Select
                value={entryYear}
                onChange={setEntryYear}
                aria-label="入学年份"
                options={["入学年份", "2021", "2022", "2023", "2024"].map((label) => ({ label, value: label }))}
              />
              <Select
                value={archiveBand}
                onChange={setArchiveBand}
                aria-label="档案完整度"
                options={["档案完整度", "90%以上", "80-90%", "80%以下"].map((label) => ({ label, value: label }))}
              />
              <Select
                value={feeFilter}
                onChange={setFeeFilter}
                aria-label="欠费状态"
                options={["是否欠费", "是", "否"].map((label) => ({ label, value: label }))}
              />
              <Select
                value={riskFilter}
                onChange={setRiskFilter}
                aria-label="风险状态"
                options={["风险状态", "有处分", "考勤异常", "无风险"].map((label) => ({ label, value: label }))}
              />
            </>
          }
        >
          <div className="relative xl:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F68]" />
            <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="学号 / 姓名 / 身份证号" className="pl-9" />
          </div>
          <Select
            value={department}
            onChange={setDepartment}
            aria-label="院系"
            options={[{ label: "全部院系", value: ALL_DEPARTMENT }, ...departments.map((item) => ({ label: item, value: item }))]}
          />
          <Select
            value={major}
            onChange={setMajor}
            aria-label="专业"
            options={[ALL_MAJOR, ...majors].map((label) => ({ label, value: label }))}
          />
          <Select
            value={className}
            onChange={setClassName}
            aria-label="班级"
            options={[ALL_CLASS, ...classes].map((label) => ({ label, value: label }))}
          />
          <Select
            value={grade}
            onChange={setGrade}
            aria-label="年级"
            options={["全部年级", "2021级", "2022级", "2023级", "2024级"].map((label) => ({ label, value: label }))}
          />
          <Select
            value={status}
            onChange={setStatus}
            aria-label="学籍状态"
            options={[{ label: "全部状态", value: ALL_STATUS }, ...statuses.map((item) => ({ label: item, value: item }))]}
          />
          {hasActiveFilter ? (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              <XCircle className="h-4 w-4" />
              清空筛选
            </Button>
          ) : null}
        </FilterPanel>
        <ActionToolbar>
          <div className="flex flex-wrap gap-2">
            {canCreate ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                新增档案
              </Button>
            ) : null}
            {canExport ? (
              <Button variant="secondary" size="sm" onClick={exportStudents}>
                <Download className="h-4 w-4" />
                导出当前结果
              </Button>
            ) : null}
            {filtered.length ? (
              <Button variant="secondary" size="sm" onClick={() => openBulkForRows(filtered)}>
                <Send className="h-4 w-4" />
                批量调整当前结果
              </Button>
            ) : null}
          </div>
          <span className="text-[12px] font-semibold text-[#6F6F68]">
            {hasActiveFilter ? `当前筛选 ${filtered.length} 条` : "双击行进入学生详情页"}
          </span>
        </ActionToolbar>
        <DataTable
          title="学生档案主表"
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={setDrawerStudent}
          onRowDoubleClick={(student) => navigate(`/students/${student.id}`)}
          bulkActions={[
            ...(canExport
              ? [
                  {
                    label: "导出所选",
                    icon: <Download className="h-3.5 w-3.5" />,
                    onClick: (rows: Student[]) => exportSelectedStudents(rows)
                  }
                ]
              : []),
            {
              label: "调整所选",
              icon: <Send className="h-3.5 w-3.5" />,
              onClick: (rows: Student[]) => openBulkForRows(rows)
            }
          ]}
        />
      </PageStateBoundary>

      <DetailDrawer
        open={!!drawerStudent}
        onOpenChange={(open) => !open && setDrawerStudent(null)}
        title="学生详情抽屉"
        description={drawerStudent ? `${drawerStudent.department} / ${drawerStudent.major}` : undefined}
        width="min(94vw, 760px)"
      >
        {drawerStudent ? (
          <StudentDrawerProfile
            student={drawerStudent}
            canUpdate={canUpdate}
            canDelete={canDelete}
            onOpenDetail={() => navigate(`/students/${drawerStudent.id}`)}
            onEdit={() => setEditStudent(drawerStudent)}
            onChange={() => navigate("/student-changes")}
            onDelete={() => setDeleteTarget(drawerStudent)}
          />
        ) : null}
      </DetailDrawer>
      <DetailDrawer open={createOpen} onOpenChange={setCreateOpen} title="新增学生档案" description="保存后写入学生档案主库">
        <StudentForm mode="create" options={optionsReq.data} submitLabel="保存档案" onSubmit={saveNewStudent} />
      </DetailDrawer>
      <DetailDrawer
        open={!!editStudent}
        onOpenChange={(open) => !open && setEditStudent(null)}
        title="编辑学生档案"
        description={editStudent ? `${editStudent.name} / ${editStudent.id}` : undefined}
        width="min(92vw, 760px)"
      >
        <StudentForm mode="edit" options={optionsReq.data} student={editStudent} submitLabel="保存修改" onSubmit={saveStudentEdit} />
      </DetailDrawer>
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="确认删除学生档案"
        description={deleteTarget ? `将删除 ${deleteTarget.name}（${deleteTarget.id}），相关查询列表会同步刷新。` : ""}
        confirmText="确认删除"
        onConfirm={() => void confirmDeleteStudent()}
        danger
      />
      <DetailDrawer
        open={bulkOpen}
        onOpenChange={(open) => {
          setBulkOpen(open);
          if (!open) setBulkTargets([]);
        }}
        title="批量调整"
        description={`对 ${bulkTargets.length || filtered.length} 条${bulkTargets.length ? "已选" : "当前筛选"}记录执行统一调整`}
      >
        <div className="grid gap-3">
          <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] px-3 py-2 text-[12px] font-semibold text-[#6F6F68]">
            处理范围：{bulkTargets.length ? `已选 ${bulkTargets.length} 条` : `当前筛选 ${filtered.length} 条`}
          </div>
          <Select
            value={bulkAction}
            onChange={setBulkAction}
            aria-label="批量类型"
            options={["档案完整度复核", "风险标签刷新", "辅导员重分配"].map((label) => ({ label, value: label }))}
          />
          <Input placeholder="调整备注" />
          <Button
            onClick={() => {
              const targetCount = bulkTargets.length || filtered.length;
              toast.success(`已对 ${targetCount} 条记录发起${bulkAction}`);
              setBulkOpen(false);
              setBulkTargets([]);
            }}
          >
            确认调整
          </Button>
        </div>
      </DetailDrawer>
    </div>
  );
}

export function StudentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const auth = useAuth();
  const canUpdate = auth.user?.permissions.includes("students.update") ?? false;
  const canDelete = auth.user?.permissions.includes("students.delete") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [reveal, setReveal] = useState<null | { label: SensitiveFieldKey }>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [revealingSensitive, setRevealingSensitive] = useState<null | SensitiveFieldKey>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const revealedSensitiveValuesRef = useRef<Partial<Record<SensitiveFieldKey, string>>>({});

  const optionsReq = useRequest(() => getStudentOptions(), []);
  const profileReq = useRequest(async () => getStudentProfile(id ?? ""), [id]);
  const fallbackProfileReq = useRequest(async () => {
    if (!id) return null;
    const result = await listStudents({ q: id, page: 1, pageSize: 3 });
    return result.items.find((item) => item.id === id || item.studentNo === id || item.uuid === id) ?? result.items[0] ?? null;
  }, [id]);
  const gradesReq = useRequest(async () => getStudentGrades(id ?? ""), [id]);
  const attendanceReq = useRequest(async () => getStudentAttendance(id ?? ""), [id]);
  const risksReq = useRequest(async () => getStudentRisks(id ?? ""), [id]);
  const logsReq = useRequest(async () => getStudentAuditLogs(id ?? "", { page: 1, pageSize: 30 }), [id]);
  const academicChangesReq = useRequest(
    async () => (id ? listStudentAcademicChanges(id, { page: 1, pageSize: 20 }) : Promise.resolve(null)),
    [id]
  );

  useEffect(() => {
    if (!profileReq.data?.sensitiveMasked || !Object.keys(revealed).length) return;
    const next = preserveRevealedStudentProfile(profileReq.data, revealed, revealedSensitiveValuesRef.current);
    if (next !== profileReq.data) profileReq.setData(next);
  }, [profileReq.data, revealed]);

  useEffect(() => {
    setReveal(null);
    setRevealed({});
    setRevealingSensitive(null);
    revealedSensitiveValuesRef.current = {};
  }, [id]);

  const student = profileReq.data ?? (profileReq.error ? fallbackProfileReq.data : null);
  const studentGrades = gradesReq.data ?? [];
  const studentAttendance = attendanceReq.data ?? [];
  const studentRisks = risksReq.data ?? [];
  const academicChanges = academicChangesReq.data?.items ?? [];
  const latestChange = academicChanges[0];
  const logs = (logsReq.data?.items ?? []).map((item) => `${item.createdAt} ${item.action}`);

  const displayState: PageMode =
    mode !== "default"
      ? mode
      : profileReq.loading || (profileReq.error && fallbackProfileReq.loading)
        ? "loading"
        : profileReq.error && fallbackProfileReq.error
          ? "failure"
          : !student
            ? "empty"
            : "default";

  const requestReveal = (label: SensitiveFieldKey) => setReveal({ label });

  const saveStudentProfile = async (payload: SaveStudentPayload) => {
    if (!id) return;
    const updated = await updateStudent(id, payload);
    profileReq.setData(updated);
    toast.success("学生档案已修改");
    setEditOpen(false);
  };

  const removeStudentProfile = async () => {
    if (!id || !student) return;
    try {
      await deleteStudent(id);
      toast.success(`已删除 ${student.name} 的学生档案`);
      navigate("/students");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const revealSensitive = async (field: SensitiveFieldKey) => {
    if (!id) return;
    setRevealingSensitive(field);
    try {
      const fullProfile = await getStudentProfile(id, true);
      revealedSensitiveValuesRef.current = {
        idCard: fullProfile.idCard,
        phone: fullProfile.phone,
        address: fullProfile.address
      };
      const mergedProfile = mergeStudentProfile(profileReq.data ?? student, fullProfile);
      profileReq.setData(mergedProfile);
      setRevealed((value) => ({ ...value, [field]: true }));
      setReveal(null);
      toast.success("敏感字段查看已记录审计日志");
    } catch (error) {
      toast.error(getSensitiveRevealErrorMessage(error));
    } finally {
      setRevealingSensitive(null);
    }
  };

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="学生详情"
        title={`${student?.name ?? ""} / 学生详情`}
        description="敏感字段默认脱敏，查看完整身份证号、手机号、家庭住址会写入审计日志。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        {student ? (
          <div className="flex flex-col gap-5 lg:flex-row">
            <StudentIdentityCard
              student={student}
              className="lg:w-[292px] lg:shrink-0"
              actions={
                <>
                  {canUpdate ? (
                    <Button onClick={() => setEditOpen(true)}>
                      <Pencil className="h-4 w-4" />
                      编辑档案
                    </Button>
                  ) : null}
                  <Button variant="secondary" onClick={() => navigate("/student-changes")}>
                    <Send className="h-4 w-4" />
                    发起异动
                  </Button>
                  <Button variant="secondary" onClick={() => toast.success("已触发档案导出任务")}>
                    <Download className="h-4 w-4" />
                    导出档案
                  </Button>
                  {canDelete ? (
                    <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                      <Trash2 className="h-4 w-4" />
                      删除档案
                    </Button>
                  ) : null}
                </>
              }
            />
            <section className="nothing-card min-w-0 flex-1 p-4">
              <Tabs defaultValue="base">
                <TabsList className="overflow-x-auto scrollbar-thin">
                  {["基础档案", "学籍异动", "学业成绩", "考勤记录", "奖惩记录", "费用住宿", "实习实践", "操作日志"].map(
                    (tab, index) => (
                      <TabsTrigger key={tab} value={String(index === 0 ? "base" : index)}>
                        {tab}
                      </TabsTrigger>
                    )
                  )}
                </TabsList>
                <TabsContent value="base">
                  <div className="grid gap-4">
                    <KeyValueGrid
                      rows={[
                        ["姓名", student.name],
                        ["学号", student.id],
                        ["性别", student.gender],
                        ["民族", student.nation],
                        ["政治面貌", student.politics],
                        ["辅导员", student.counselor],
                        ["院系", student.department],
                        ["专业班级", `${student.major} / ${student.className}`]
                      ]}
                    />
                    <div className="grid gap-3 md:grid-cols-3">
                      <SensitiveField
                        label="身份证号"
                        masked={maskIdCard(student.idCard)}
                        value={student.idCard || "--"}
                        revealed={!!revealed.idCard}
                        onReveal={() => requestReveal("idCard")}
                        confirming={reveal?.label === "idCard"}
                        revealing={revealingSensitive === "idCard"}
                        onCancelReveal={() => setReveal(null)}
                        onConfirmReveal={() => revealSensitive("idCard")}
                        fieldKey="idCard"
                      />
                      <SensitiveField
                        label="手机号"
                        masked={maskPhone(student.phone)}
                        value={student.phone || "--"}
                        revealed={!!revealed.phone}
                        onReveal={() => requestReveal("phone")}
                        confirming={reveal?.label === "phone"}
                        revealing={revealingSensitive === "phone"}
                        onCancelReveal={() => setReveal(null)}
                        onConfirmReveal={() => revealSensitive("phone")}
                        fieldKey="phone"
                      />
                      <SensitiveField
                        label="家庭住址"
                        masked={maskAddress(student.address)}
                        value={student.address || "--"}
                        revealed={!!revealed.address}
                        onReveal={() => requestReveal("address")}
                        confirming={reveal?.label === "address"}
                        revealing={revealingSensitive === "address"}
                        onCancelReveal={() => setReveal(null)}
                        onConfirmReveal={() => revealSensitive("address")}
                        fieldKey="address"
                      />
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="1">
                  <div className="grid gap-4">
                    <KeyValueGrid
                      rows={[
                        ["异动记录", academicChangesReq.loading ? "加载中" : `${academicChanges.length} 条`],
                        ["最近类型", latestChange?.type ?? "--"],
                        ["当前节点", latestChange?.node ?? "--"],
                        ["当前状态", latestChange ? <StatusTag value={latestChange.status} /> : "暂无异动"]
                      ]}
                    />
                    {academicChangesReq.error ? (
                      <div className="rounded-[8px] border border-[#F2C8C8] bg-[#FFF7F7] p-3 text-[12px] font-semibold leading-5 text-[#A32020]">
                        学籍异动明细暂时不可用：{academicChangesReq.error.message}
                      </div>
                    ) : null}
                    <DataTable
                      data={academicChanges}
                      pageSize={5}
                      title="学籍异动明细"
                      columns={[
                        { key: "id", header: "申请编号", render: (row) => <span className="font-mono-num">{row.id}</span> },
                        { key: "type", header: "异动类型", render: (row) => <b>{row.type}</b> },
                        { key: "from", header: "原学籍", render: (row) => row.from || "--" },
                        { key: "to", header: "目标学籍", render: (row) => row.to || "--" },
                        { key: "node", header: "当前节点", render: (row) => row.node },
                        { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
                        { key: "appliedAt", header: "申请时间", render: (row) => row.appliedAt }
                      ]}
                    />
                    {latestChange?.timeline?.length ? (
                      <section className="nothing-card p-3">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-bold text-[#D71920]">审批轨迹</p>
                            <h3 className="mt-1 text-[15px] font-black text-[#111111]">{latestChange.id}</h3>
                          </div>
                          <StatusTag value={latestChange.status} />
                        </div>
                        <div className="grid gap-2">
                          {latestChange.timeline.slice(0, 6).map((item, index) => (
                            <div key={`${item.node}-${item.time}-${index}`} className="grid gap-1 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 md:grid-cols-[minmax(120px,0.35fr)_minmax(0,1fr)_auto] md:items-center">
                              <b className="text-[13px] text-[#111111]">{item.node}</b>
                              <span className="text-[12px] text-[#6F6F68]">{item.actor} / {item.time}</span>
                              <StatusTag value={item.result} />
                            </div>
                          ))}
                        </div>
                      </section>
                    ) : null}
                  </div>
                </TabsContent>
                <TabsContent value="2">
                  <KeyValueGrid
                    rows={
                      studentGrades.length
                        ? studentGrades.slice(0, 12).map((record) => [record.courseName, `平时 ${record.regular} / 期末 ${record.final}`])
                        : [["暂无成绩", "当前没有可展示成绩"]]
                    }
                  />
                </TabsContent>
                <TabsContent value="3">
                  <KeyValueGrid
                    rows={
                      studentAttendance.length
                        ? studentAttendance
                            .slice(0, 12)
                            .map((record) => [record.courseName, `${record.status} / ${record.checkInTime || "--"}`])
                        : [["暂无考勤", "当前没有可展示考勤"]]
                    }
                  />
                </TabsContent>
                <TabsContent value="4">
                  <KeyValueGrid
                    rows={[
                      ["风险标签", studentRisks.length ? studentRisks.map((item) => item.tag).join(" / ") : "无"],
                      ["最近风险等级", studentRisks[0]?.level ?? "正常"]
                    ]}
                  />
                </TabsContent>
                <TabsContent value="5">
                  <KeyValueGrid
                    rows={[
                      ["欠费状态", student.feeDue > 0 ? `${student.feeDue} 元` : "无欠费"],
                      ["宿舍", student.dorm || "--"],
                      ["紧急联系人", maskPhone(student.emergency || "00000000000")]
                    ]}
                  />
                </TabsContent>
                <TabsContent value="6">
                  <KeyValueGrid rows={[["实习状态", "待联调实习实践模块"], ["进度", "后续接入真实接口"]]} />
                </TabsContent>
                <TabsContent value="7">
                  <div className="grid gap-2">
                    {logs.length ? (
                      logs.map((log) => (
                        <div key={log} className="rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 font-mono-num text-[12px]">
                          {log}
                        </div>
                      ))
                    ) : (
                      <div className="rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">
                        暂无操作日志
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </section>
          </div>
        ) : null}
      </PageStateBoundary>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="确认删除学生档案"
        description={student ? `将删除 ${student.name}（${student.id}），删除后返回学生档案列表。` : ""}
        confirmText="确认删除"
        onConfirm={() => void removeStudentProfile()}
        danger
      />
      <DetailDrawer open={editOpen} onOpenChange={setEditOpen} title="编辑档案" description={student ? `${student.name} / ${student.id}` : undefined}>
        {student ? (
          <StudentForm mode="edit" options={optionsReq.data} student={student} submitLabel="保存修改" onSubmit={saveStudentProfile} />
        ) : null}
      </DetailDrawer>
    </div>
  );
}

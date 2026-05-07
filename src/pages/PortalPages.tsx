import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileClock,
  FileText,
  HeartHandshake,
  MessageSquareText,
  Pencil,
  ReceiptText,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SquareCheckBig,
  TrendingUp
} from "lucide-react";
import {
  ActionToolbar,
  ChartCard,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  KeyValueGrid,
  PageHeader,
  PageStateBoundary,
  ScheduleGrid,
  StatusTag
} from "@/components/domain/CoreComponents";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import {
  createLeaveRequest,
  dropCourse,
  enrollCourse,
  getStudentAttendance,
  getStudentGrades,
  getStudentProfile,
  listMyLeaveRequests,
  listAvailableCourses,
  listCourseSelectionBatches,
  listCourseSelectionRules,
  listMySchedule,
  updateStudentSelfProfile,
  type LeaveRequestItem,
  type ScheduleItem,
  type UpdateStudentSelfPayload
} from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import type { Course, PageMode, Student } from "@/types";
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { formatDateTime } from "@/lib/display";

function useBoundStudentId() {
  const { user } = useAuth();
  return user?.studentId ?? user?.parentStudentId ?? "20230001";
}

type PortalFeatureType = "grades" | "attendance" | "profile" | "selection" | "schedule" | "dorm" | "fees" | "evaluation" | "proof" | "contact";
type GradeItems = Awaited<ReturnType<typeof getStudentGrades>>;
type AttendanceItems = Awaited<ReturnType<typeof getStudentAttendance>>;
type LeaveRequestItems = LeaveRequestItem[];
const WECHAT_PAY_QR_CODE_SRC = "/payment/wechat-pay-qr-code.png";

const proofMaterialOptions = [
  { title: "在读证明", meta: "用于实习、竞赛、资质核验", service: "电子签章下载或线下盖章领取。" },
  { title: "成绩单", meta: "用于升学、交流、奖助申请", service: "生成已发布成绩的正式材料。" },
  { title: "学籍证明", meta: "用于户籍、签证、银行核验", service: "经辅导员确认后进入教务复核。" }
] as const;
const proofDeliveryOptions = ["电子签章下载", "线下盖章领取"] as const;
type ProofMaterial = (typeof proofMaterialOptions)[number]["title"];
type ProofDelivery = (typeof proofDeliveryOptions)[number];

interface StudentProofApplication {
  material: ProofMaterial;
  delivery: ProofDelivery;
  purpose: string;
}

const parentContactTopics = ["学业预警", "考勤说明", "费用咨询", "宿舍事项"] as const;
const parentContactChannels = ["站内信", "电话回访", "微信联系"] as const;
type ParentContactTopic = (typeof parentContactTopics)[number];
type ParentContactChannel = (typeof parentContactChannels)[number];

const studentSectionTitles: Record<string, string> = {
  profile: "个人档案",
  selection: "我的选课",
  grades: "成绩查询",
  attendance: "考勤记录",
  schedule: "我的课表",
  dorm: "宿舍查询",
  fees: "在线缴费",
  evaluation: "评教意见",
  proof: "证明申请"
};

const studentSectionDescriptions: Record<string, string> = {
  profile: "查看并维护本人可自助更新的联系方式、住址和紧急联系人。",
  selection: "查看开放批次、可选课程和本人已选课程，完成选课或退课。",
  grades: "查看本人成绩单、课程通过情况和绩点结构。",
  attendance: "核对签到、迟到、请假和旷课记录，及时处理异常。",
  schedule: "按周查看已选课程、上课时间、地点和任课教师。",
  dorm: "查看住宿信息，发起宿舍信息核验或报修。",
  fees: "核对待缴项目和票据状态，完成在线缴费。",
  evaluation: "按课程提交教学反馈，查看待评教清单。",
  proof: "申请在读证明、成绩单、学籍证明等常用材料。"
};

const parentSectionTitles: Record<string, string> = {
  grades: "成绩查询",
  attendance: "考勤记录",
  schedule: "课表查询",
  dorm: "宿舍信息",
  fees: "在线缴费",
  contact: "联系辅导员"
};

const parentSectionDescriptions: Record<string, string> = {
  grades: "查看绑定学生已发布成绩、绩点趋势与需关注课程。",
  attendance: "聚合迟到、请假、旷课等记录，便于家长快速判断出勤风险。",
  schedule: "按周查看绑定学生课程安排、任课教师与上课地点。",
  dorm: "展示住宿位置、联系人和家校核验信息，不提供学生端报修操作。",
  fees: "核对待缴金额、缴费项目和支付状态，支持家长代缴。",
  contact: "围绕学业、考勤、费用、住宿事项向辅导员发起沟通。"
};

function normalizeFeature(section: string | undefined, allowed: Record<string, string>): PortalFeatureType | null {
  return section && section in allowed ? (section as PortalFeatureType) : null;
}

function weekdayLabel(day: number) {
  const map = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return map[day] ?? "周?";
}

function scheduleText(item: ScheduleItem) {
  return item.schedules.map((schedule) => `${weekdayLabel(schedule.weekday)} ${schedule.startPeriod}-${schedule.endPeriod}节`).join(" / ") || "--";
}

function schedulePlaceText(item: ScheduleItem) {
  return item.schedules.map((schedule) => schedule.place).filter(Boolean).join(" / ") || "--";
}

function scheduleToCourses(items: ScheduleItem[]): Course[] {
  return items.map((item) => ({
    id: item.courseId,
    code: item.code,
    name: item.name,
    type: "选修",
    credit: item.credit,
    hours: 0,
    teacher: item.teacher,
    time: scheduleText(item),
    place: schedulePlaceText(item),
    schedules: item.schedules,
    capacity: 1,
    selected: 1,
    status: "正常",
    canDrop: true
  }));
}

function dateTimeInputValue(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function inputValueToIso(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function leaveSessionOptions(attendance: AttendanceItems, leaveRequests: LeaveRequestItems) {
  const handledSessions = new Set(
    leaveRequests
      .filter((item) => item.status === "PENDING" || item.status === "APPROVED")
      .map((item) => item.sessionId)
  );
  const unique = new Map<string, AttendanceItems[number]>();
  attendance.forEach((item) => {
    if (!item.sessionId || handledSessions.has(item.sessionId) || item.status === "LEAVE") return;
    unique.set(item.sessionId, item);
  });
  return [...unique.values()].sort((a, b) => {
    const left = a.sessionStartAt ? new Date(a.sessionStartAt).getTime() : 0;
    const right = b.sessionStartAt ? new Date(b.sessionStartAt).getTime() : 0;
    return left - right;
  });
}

function feeStatus(student?: Student | null) {
  if (!student) return "--";
  return student.feeDue > 0 ? `${student.feeDue} 元待缴` : "当前无欠费";
}

function buildPendingFeeItems(feeDue: number): Array<[string, number]> {
  if (feeDue <= 0) return [];
  let remaining = feeDue;
  const items: Array<[string, number]> = [];
  if (remaining >= 6800) {
    items.push(["学费", 6800]);
    remaining -= 6800;
  }
  if (remaining > 0) {
    const dormFee = Math.min(1200, remaining);
    items.push(["住宿费", dormFee]);
    remaining -= dormFee;
  }
  if (remaining > 0) {
    items.push(["其他费用", remaining]);
  }
  return items;
}

function PaymentQrDialog({
  open,
  onOpenChange,
  student,
  payerLabel
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student?: Student | null;
  payerLabel: string;
}) {
  const [qrLoadError, setQrLoadError] = useState(false);

  useEffect(() => {
    if (open) setQrLoadError(false);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[80] w-[min(94vw,460px)] gap-0 overflow-y-auto p-0">
        <div className="border-b border-[#E5E5E0] p-5 pr-12">
          <p className="mb-1.5 text-[11px] font-bold text-[#06C160]">微信支付</p>
          <DialogTitle className="text-[20px] font-black text-[#111111]">扫码完成缴费</DialogTitle>
          <DialogDescription className="mt-1 text-[13px] leading-5 text-[#6F6F68]">
            打开微信扫一扫，支付完成后以微信支付结果为准。
          </DialogDescription>
        </div>

        <div className="grid gap-4 p-5">
          <div className="grid gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px]">
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-[#6F6F68]">缴费对象</span>
              <b className="min-w-0 truncate text-[#111111]">{student ? `${student.name} / ${student.id}` : "--"}</b>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-[#6F6F68]">缴费入口</span>
              <b className="text-[#111111]">{payerLabel}</b>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-[#6F6F68]">待缴金额</span>
              <b className="font-mono-num text-[18px] text-[#111111]">{student?.feeDue ?? 0} 元</b>
            </div>
          </div>

          <div className="rounded-[10px] border border-[#E5E5E0] bg-white p-4 shadow-sm">
            {qrLoadError ? (
              <div className="grid aspect-square place-items-center rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-5 text-center text-[13px] font-semibold leading-5 text-[#6F6F68]">
                二维码加载失败，请刷新页面后重试。
              </div>
            ) : (
              <img
                src={WECHAT_PAY_QR_CODE_SRC}
                alt="微信支付二维码"
                onError={() => setQrLoadError(true)}
                className="mx-auto aspect-square w-full max-w-[300px] rounded-[8px] object-contain"
              />
            )}
          </div>

          <div className="flex gap-2 rounded-[8px] border border-[#06C160]/25 bg-[#06C160]/10 p-3 text-[12px] leading-5 text-[#0F5132]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>请核对金额和对象后扫码支付；本系统仅展示收款二维码，不会自动标记已缴费。</span>
          </div>

          <DialogClose asChild>
            <Button variant="secondary" className="w-full">
              我知道了
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type PortalTone = "black" | "red" | "muted";

interface PortalActionItem {
  title: string;
  meta: string;
  icon: ReactNode;
  onClick: () => void;
  tone?: PortalTone;
  status?: string;
}

function gradeDistributionData(grades: GradeItems) {
  return [
    { range: "90+", value: grades.filter((item) => item.total >= 90).length },
    { range: "80-89", value: grades.filter((item) => item.total >= 80 && item.total < 90).length },
    { range: "70-79", value: grades.filter((item) => item.total >= 70 && item.total < 80).length },
    { range: "60-69", value: grades.filter((item) => item.total >= 60 && item.total < 70).length },
    { range: "60以下", value: grades.filter((item) => item.total < 60).length }
  ];
}

function averageTotalScore(grades: GradeItems) {
  if (!grades.length) return "--";
  return (grades.reduce((sum, item) => sum + item.total, 0) / grades.length).toFixed(1);
}

function isLateAttendance(item: AttendanceItems[number]) {
  return item.late > 0 || /迟到|LATE/i.test(item.status);
}

function isAbsentAttendance(item: AttendanceItems[number]) {
  return item.absent > 0 || /旷课|ABSENT/i.test(item.status);
}

function isLeaveAttendance(item: AttendanceItems[number]) {
  return item.leave > 0 || /请假|LEAVE/i.test(item.status);
}

function isAbnormalAttendance(item: AttendanceItems[number]) {
  return isLateAttendance(item) || isAbsentAttendance(item);
}

function ParentMetricCards({
  items
}: {
  items: Array<{ label: string; value: ReactNode; meta: string; icon: ReactNode; tone?: PortalTone; onClick?: () => void }>;
}) {
  return (
    <section className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          disabled={!item.onClick}
          onClick={item.onClick}
          className={[
            "nothing-card min-h-[104px] p-3 text-left transition disabled:cursor-default",
            item.onClick ? "hover:-translate-y-0.5 hover:border-[#111111]" : "",
            item.tone === "red" ? "border-[#D71920]/35" : ""
          ].join(" ")}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[#6F6F68]">{item.label}</span>
            <span className={item.tone === "red" ? "text-[#D71920]" : "text-[#111111]"}>{item.icon}</span>
          </div>
          <div className="mt-3 font-mono-num text-[26px] font-black leading-none text-[#111111]">{item.value}</div>
          <p className="mt-2 line-clamp-2 text-[12px] leading-5 text-[#6F6F68]">{item.meta}</p>
        </button>
      ))}
    </section>
  );
}

function ParentProfileCard({ student, navigate }: { student: Student; navigate: (path: string) => void }) {
  return (
    <section className="nothing-card flex min-h-[236px] flex-col justify-between p-4">
      <div>
        <div className="flex items-start gap-3">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] text-[24px] font-black text-white"
            style={{ background: student.avatarTone }}
          >
            {student.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12px] font-bold text-[#D71920]">绑定学生</p>
              <StatusTag value={student.status} />
            </div>
            <h2 className="mt-1 truncate text-[24px] font-black leading-tight text-[#111111]">{student.name}</h2>
            <p className="font-mono-num text-[12px] text-[#6F6F68]">{student.id}</p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 text-[12px]">
          {[
            ["院系", student.department],
            ["专业班级", `${student.major} / ${student.className}`],
            ["辅导员", student.counselor],
            ["档案完整度", `${student.archiveCompletion}%`]
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 border-t border-[#E5E5E0] pt-2">
              <span className="font-bold text-[#6F6F68]">{label}</span>
              <b className="min-w-0 truncate text-[#111111]">{value}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate("/parent-portal/grades")}>
          <FileText className="h-4 w-4" />
          成绩
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate("/parent-portal/contact")}>
          <HeartHandshake className="h-4 w-4" />
          沟通
        </Button>
      </div>
    </section>
  );
}

function ParentAttentionPanel({ items }: { items: PortalActionItem[] }) {
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">家校关注</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">今天优先看</h3>
        </div>
        <StatusTag value={items.some((item) => item.tone === "red") ? "需关注" : "正常"} />
      </div>
      <div className="grid gap-2">
        {items.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={item.onClick}
            className={[
              "grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white",
              item.tone === "red" ? "border-[#D71920]/40" : ""
            ].join(" ")}
          >
            <span className={item.tone === "red" ? "text-[#D71920]" : "text-[#111111]"}>{item.icon}</span>
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{item.title}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">{item.meta}</span>
            </span>
            <StatusTag value={item.status ?? (item.tone === "red" ? "需关注" : "正常")} />
          </button>
        ))}
      </div>
    </section>
  );
}

function ParentGradePreview({ grades, navigate }: { grades: GradeItems; navigate: (path: string) => void }) {
  const rows = grades.slice(0, 5);
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">学业趋势</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">最近发布成绩</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate("/parent-portal/grades")}>
          <FileText className="h-4 w-4" />
          全部成绩
        </Button>
      </div>
      <div className="grid gap-2">
        {rows.map((grade) => (
          <button
            key={grade.id}
            type="button"
            onClick={() => navigate("/parent-portal/grades")}
            className="grid grid-cols-[minmax(0,1fr)_64px_auto] items-center gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white"
          >
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{grade.courseName}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">平时 {grade.regular} / 期末 {grade.final}</span>
            </span>
            <span className="font-mono-num text-[20px] font-black text-[#111111]">{grade.total}</span>
            <StatusTag value={grade.passed ? "通过" : "未通过"} />
          </button>
        ))}
        {!rows.length ? <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">暂无已发布成绩。</div> : null}
      </div>
    </section>
  );
}

function ParentSchedulePreview({ schedule, navigate }: { schedule: ScheduleItem[]; navigate: (path: string) => void }) {
  const rows = buildScheduleRows(schedule).slice(0, 5);
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">本周安排</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">课程与地点</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate("/parent-portal/schedule")}>
          <BookOpenCheck className="h-4 w-4" />
          查看课表
        </Button>
      </div>
      <div className="grid gap-2">
        {rows.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate("/parent-portal/schedule")}
            className="grid grid-cols-[minmax(0,1fr)_minmax(120px,0.55fr)] gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white"
          >
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{item.name}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">{item.teacher || "--"}</span>
            </span>
            <span className="min-w-0 text-right text-[12px] text-[#6F6F68]">
              <b className="block truncate text-[#111111]">{item.time}</b>
              <span className="block truncate">{item.place}</span>
            </span>
          </button>
        ))}
        {!rows.length ? <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">暂无本周课程。</div> : null}
      </div>
    </section>
  );
}

function ParentDashboard({
  student,
  grades,
  attendance,
  schedule,
  navigate
}: {
  student: Student;
  grades: GradeItems;
  attendance: AttendanceItems;
  schedule: ScheduleItem[];
  navigate: (path: string) => void;
}) {
  const failed = grades.filter((item) => !item.passed).length;
  const abnormal = attendance.filter(isAbnormalAttendance).length;
  const late = attendance.filter(isLateAttendance).length;
  const absent = attendance.filter(isAbsentAttendance).length;
  const gradeDistribution = gradeDistributionData(grades);

  return (
    <div className="grid gap-4">
      <section className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-3 xl:grid-cols-[320px_minmax(0,1fr)]">
          <ParentProfileCard student={student} navigate={navigate} />
          <div className="grid gap-3">
            <ParentMetricCards
              items={[
                {
                  label: "平均总评",
                  value: averageTotalScore(grades),
                  meta: `GPA ${student.gpa.toFixed(2)}，已修 ${student.credits} 学分`,
                  icon: <TrendingUp className="h-4 w-4" />,
                  onClick: () => navigate("/parent-portal/grades")
                },
                {
                  label: "未通过课程",
                  value: failed,
                  meta: failed ? "建议查看课程明细并联系辅导员" : "当前课程通过情况稳定",
                  tone: failed ? "red" : "black",
                  icon: <AlertTriangle className="h-4 w-4" />,
                  onClick: () => navigate("/parent-portal/grades")
                },
                {
                  label: "考勤异常",
                  value: abnormal,
                  meta: `${late} 次迟到，${absent} 次旷课`,
                  tone: abnormal ? "red" : "black",
                  icon: <CalendarCheck className="h-4 w-4" />,
                  onClick: () => navigate("/parent-portal/attendance")
                },
                {
                  label: "待缴费用",
                  value: student.feeDue > 0 ? student.feeDue : 0,
                  meta: student.feeDue > 0 ? "可由家长端代缴并同步学生端" : "当前无欠费项目",
                  tone: student.feeDue ? "red" : "black",
                  icon: <ReceiptText className="h-4 w-4" />,
                  onClick: () => navigate("/parent-portal/fees")
                }
              ]}
            />

            <section className="grid gap-2 sm:grid-cols-3">
              {[
                ["授权范围", "成绩、考勤、费用、住宿"],
                ["最近更新", formatDateTime(student.updatedAt)],
                ["沟通对象", student.counselor]
              ].map(([label, value]) => (
                <div key={label} className="nothing-card p-3">
                  <p className="text-[11px] font-bold text-[#6F6F68]">{label}</p>
                  <b className="mt-1 block truncate text-[13px] text-[#111111]">{value}</b>
                </div>
              ))}
            </section>
          </div>
        </div>

        <ParentAttentionPanel
          items={[
            {
              title: failed ? "课程成绩需关注" : "课程通过情况正常",
              meta: failed ? `${failed} 门未通过课程` : "已发布课程均通过",
              tone: failed ? "red" : "black",
              status: failed ? "需关注" : "正常",
              icon: <AlertTriangle className="h-4 w-4" />,
              onClick: () => navigate("/parent-portal/grades")
            },
            {
              title: abnormal ? "存在出勤异常" : "出勤记录稳定",
              meta: abnormal ? `${abnormal} 条迟到或旷课记录` : `${attendance.length} 条记录无高风险异常`,
              tone: abnormal ? "red" : "black",
              status: abnormal ? "需关注" : "正常",
              icon: <CalendarCheck className="h-4 w-4" />,
              onClick: () => navigate("/parent-portal/attendance")
            },
            {
              title: student.feeDue ? "有待缴费用" : "费用已清",
              meta: feeStatus(student),
              tone: student.feeDue ? "red" : "black",
              status: student.feeDue ? "待缴费" : "已清",
              icon: <CreditCard className="h-4 w-4" />,
              onClick: () => navigate("/parent-portal/fees")
            },
            {
              title: "联系辅导员",
              meta: `当前联系人：${student.counselor}`,
              status: "可联系",
              icon: <HeartHandshake className="h-4 w-4" />,
              onClick: () => navigate("/parent-portal/contact")
            }
          ]}
        />
      </section>

      <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ParentGradePreview grades={grades} navigate={navigate} />
        <ChartCard title="成绩分布" conclusion="用区间查看学习状态，低分和未通过课程会优先提示。">
          <BarChart data={gradeDistribution}>
            <CartesianGrid stroke="#E5E5E0" vertical={false} />
            <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {gradeDistribution.map((entry) => (
                <Cell key={entry.range} fill={entry.range === "60以下" ? "#D71920" : "#111111"} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>
      </section>

      <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ParentSchedulePreview schedule={schedule} navigate={navigate} />
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">生活与支持</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">住宿与家校沟通</h3>
          </div>
          <div className="grid gap-2 text-[12px]">
            {[
              ["宿舍位置", student.dorm || "--"],
              ["紧急联系人", student.guardian || "--"],
              ["联系方式", student.emergency || "--"],
              ["沟通主题", "学业 / 考勤 / 费用 / 住宿"]
            ].map(([label, value]) => (
              <div key={label} className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5">
                <span className="font-bold text-[#6F6F68]">{label}</span>
                <b className="min-w-0 truncate text-[#111111]">{value}</b>
              </div>
            ))}
          </div>
        </section>
      </section>
    </div>
  );
}

function StudentIdentityPanel({ student, navigate }: { student: Student; navigate: (path: string) => void }) {
  return (
    <section className="nothing-card flex min-h-[260px] flex-col justify-between p-4">
      <div>
        <div className="flex items-start gap-3">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] text-[24px] font-black text-white"
            style={{ background: student.avatarTone }}
          >
            {student.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12px] font-bold text-[#D71920]">本人档案</p>
              <StatusTag value={student.status} />
            </div>
            <h2 className="mt-1 truncate text-[24px] font-black leading-tight text-[#111111]">{student.name}</h2>
            <p className="font-mono-num text-[12px] text-[#6F6F68]">{student.id}</p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 text-[12px]">
          {[
            ["院系", student.department],
            ["专业班级", `${student.major} / ${student.className}`],
            ["辅导员", student.counselor],
            ["档案完整度", `${student.archiveCompletion}%`]
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 border-t border-[#E5E5E0] pt-2">
              <span className="font-bold text-[#6F6F68]">{label}</span>
              <b className="min-w-0 truncate text-[#111111]">{value}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate("/student-portal/profile")}>
          <Pencil className="h-4 w-4" />
          编辑档案
        </Button>
        <Button variant="secondary" size="sm" onClick={() => navigate("/student-portal/selection")}>
          <BookOpenCheck className="h-4 w-4" />
          我的选课
        </Button>
      </div>
    </section>
  );
}

function StudentTodoPanel({ items }: { items: PortalActionItem[] }) {
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">待办队列</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">今天要处理</h3>
        </div>
        <StatusTag value={items.some((item) => item.tone === "red") ? "需关注" : "待办"} />
      </div>
      <div className="grid gap-2">
        {items.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={item.onClick}
            className={[
              "grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white",
              item.tone === "red" ? "border-[#D71920]/40" : ""
            ].join(" ")}
          >
            <span className={item.tone === "red" ? "text-[#D71920]" : "text-[#111111]"}>{item.icon}</span>
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{item.title}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">{item.meta}</span>
            </span>
            <StatusTag value={item.status ?? (item.tone === "red" ? "需关注" : "待办")} />
          </button>
        ))}
      </div>
    </section>
  );
}

function StudentRecentGrades({ grades, navigate }: { grades: GradeItems; navigate: (path: string) => void }) {
  const rows = grades.slice(0, 5);
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">学业进度</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">最近发布成绩</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate("/student-portal/grades")}>
          <FileText className="h-4 w-4" />
          成绩单
        </Button>
      </div>
      <div className="grid gap-2">
        {rows.map((grade) => (
          <button
            key={grade.id}
            type="button"
            onClick={() => navigate("/student-portal/grades")}
            className="grid grid-cols-[minmax(0,1fr)_64px_auto] items-center gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white"
          >
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{grade.courseName}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">平时 {grade.regular} / 期末 {grade.final}</span>
            </span>
            <span className="font-mono-num text-[20px] font-black text-[#111111]">{grade.total}</span>
            <StatusTag value={grade.passed ? "通过" : "未通过"} />
          </button>
        ))}
        {!rows.length ? <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">暂无已发布成绩。</div> : null}
      </div>
    </section>
  );
}

function StudentSchedulePreview({ schedule, navigate }: { schedule: ScheduleItem[]; navigate: (path: string) => void }) {
  const rows = buildScheduleRows(schedule).slice(0, 5);
  return (
    <section className="nothing-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">本周课表</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">课程与地点</h3>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate("/student-portal/schedule")}>
          <BookOpenCheck className="h-4 w-4" />
          我的课表
        </Button>
      </div>
      <div className="grid gap-2">
        {rows.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigate("/student-portal/schedule")}
            className="grid grid-cols-[minmax(0,1fr)_minmax(120px,0.55fr)] gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white"
          >
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{item.name}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">{item.teacher || "--"}</span>
            </span>
            <span className="min-w-0 text-right text-[12px] text-[#6F6F68]">
              <b className="block truncate text-[#111111]">{item.time}</b>
              <span className="block truncate">{item.place}</span>
            </span>
          </button>
        ))}
        {!rows.length ? <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">暂无本周课程。</div> : null}
      </div>
    </section>
  );
}

function StudentServicePanel({
  student,
  schedule,
  onRepair,
  navigate
}: {
  student: Student;
  schedule: ScheduleItem[];
  onRepair: () => void;
  navigate: (path: string) => void;
}) {
  const services: PortalActionItem[] = [
    { title: "我的选课", meta: `${schedule.length} 门已选`, icon: <BookOpenCheck className="h-4 w-4" />, onClick: () => navigate("/student-portal/selection") },
    { title: "在线缴费", meta: feeStatus(student), tone: student.feeDue > 0 ? "red" : "black", icon: <CreditCard className="h-4 w-4" />, onClick: () => navigate("/student-portal/fees") },
    { title: "评教意见", meta: `${schedule.length} 门课程待反馈`, icon: <ClipboardCheck className="h-4 w-4" />, onClick: () => navigate("/student-portal/evaluation") },
    { title: "证明申请", meta: "在读 / 成绩 / 学籍材料", icon: <MessageSquareText className="h-4 w-4" />, onClick: () => navigate("/student-portal/proof") },
    { title: "宿舍报修", meta: student.dorm || "住宿信息待同步", icon: <Building2 className="h-4 w-4" />, onClick: onRepair }
  ];

  return (
    <section className="nothing-card p-4">
      <div className="mb-3">
        <p className="text-[11px] font-bold text-[#D71920]">服务办理</p>
        <h3 className="mt-1 text-[17px] font-black text-[#111111]">常用学生服务</h3>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {services.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={item.onClick}
            className={[
              "grid grid-cols-[30px_minmax(0,1fr)] items-center gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5 text-left transition hover:border-[#111111] hover:bg-white",
              item.tone === "red" ? "border-[#D71920]/40" : ""
            ].join(" ")}
          >
            <span className={item.tone === "red" ? "text-[#D71920]" : "text-[#111111]"}>{item.icon}</span>
            <span className="min-w-0">
              <b className="block truncate text-[13px] text-[#111111]">{item.title}</b>
              <span className="block truncate text-[12px] text-[#6F6F68]">{item.meta}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function StudentDashboard({
  student,
  grades,
  attendance,
  schedule,
  navigate,
  onRepair
}: {
  student: Student;
  grades: GradeItems;
  attendance: AttendanceItems;
  schedule: ScheduleItem[];
  navigate: (path: string) => void;
  onRepair: () => void;
}) {
  const failed = grades.filter((item) => !item.passed).length;
  const abnormal = attendance.filter(isAbnormalAttendance).length;
  const late = attendance.filter(isLateAttendance).length;
  const absent = attendance.filter(isAbsentAttendance).length;
  const gradeDistribution = gradeDistributionData(grades);

  return (
    <div className="grid gap-4">
      <section className="grid gap-3 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)_340px]">
        <StudentIdentityPanel student={student} navigate={navigate} />
        <div className="grid gap-3">
          <ParentMetricCards
            items={[
              {
                label: "已修学分",
                value: student.credits,
                meta: `平均 GPA ${student.gpa.toFixed(2)}`,
                icon: <FileText className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/grades")
              },
              {
                label: "本学期课程",
                value: schedule.length,
                meta: "已选课程与本周安排",
                icon: <BookOpenCheck className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/schedule")
              },
              {
                label: "考勤异常",
                value: abnormal,
                meta: `${late} 次迟到，${absent} 次旷课`,
                tone: abnormal ? "red" : "black",
                icon: <CalendarCheck className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/attendance")
              },
              {
                label: "待缴费用",
                value: student.feeDue > 0 ? student.feeDue : 0,
                meta: student.feeDue > 0 ? "需要完成缴费" : "当前无欠费",
                tone: student.feeDue > 0 ? "red" : "black",
                icon: <ReceiptText className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/fees")
              }
            ]}
          />

          <section className="grid gap-2 sm:grid-cols-3">
            {[
              ["学籍状态", student.status],
              ["宿舍位置", student.dorm || "--"],
              ["最近更新", formatDateTime(student.updatedAt)]
            ].map(([label, value]) => (
              <div key={label} className="nothing-card p-3">
                <p className="text-[11px] font-bold text-[#6F6F68]">{label}</p>
                <b className="mt-1 block truncate text-[13px] text-[#111111]">{value}</b>
              </div>
            ))}
          </section>
        </div>

        <div className="xl:col-span-2 2xl:col-span-1">
          <StudentTodoPanel
            items={[
              {
                title: failed ? "课程成绩需处理" : "成绩通过情况正常",
                meta: failed ? `${failed} 门课程未通过` : "暂无未通过课程",
                tone: failed ? "red" : "black",
                status: failed ? "需关注" : "正常",
                icon: <AlertTriangle className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/grades")
              },
              {
                title: abnormal ? "考勤异常待核对" : "考勤记录稳定",
                meta: abnormal ? `${abnormal} 条异常记录` : `${attendance.length} 条记录已同步`,
                tone: abnormal ? "red" : "black",
                status: abnormal ? "需关注" : "正常",
                icon: <CalendarCheck className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/attendance")
              },
              {
                title: student.feeDue ? "待缴费用" : "费用已清",
                meta: feeStatus(student),
                tone: student.feeDue ? "red" : "black",
                status: student.feeDue ? "待缴费" : "已清",
                icon: <CreditCard className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/fees")
              },
              {
                title: "评教意见",
                meta: `${schedule.length} 门课程可反馈`,
                status: "待提交",
                icon: <ClipboardCheck className="h-4 w-4" />,
                onClick: () => navigate("/student-portal/evaluation")
              }
            ]}
          />
        </div>
      </section>

      <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <StudentRecentGrades grades={grades} navigate={navigate} />
        <ChartCard title="成绩分布" conclusion="看清当前成绩结构，未通过课程会进入待办队列。">
          <BarChart data={gradeDistribution}>
            <CartesianGrid stroke="#E5E5E0" vertical={false} />
            <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {gradeDistribution.map((entry) => (
                <Cell key={entry.range} fill={entry.range === "60以下" ? "#D71920" : "#111111"} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>
      </section>

      <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px]">
        <StudentSchedulePreview schedule={schedule} navigate={navigate} />
        <StudentServicePanel student={student} schedule={schedule} onRepair={onRepair} navigate={navigate} />
      </section>
    </div>
  );
}

export function StudentPortalPage() {
  const studentId = useBoundStudentId();
  const navigate = useNavigate();
  const { section } = useParams();
  const activeFeature = normalizeFeature(section, studentSectionTitles);
  const [proofApplication, setProofApplication] = useState<StudentProofApplication | null>(null);
  const [paymentQrOpen, setPaymentQrOpen] = useState(false);
  const [confirmRepair, setConfirmRepair] = useState(false);

  const profileReq = useRequest(() => getStudentProfile(studentId, true), [studentId]);
  const gradesReq = useRequest(() => getStudentGrades(studentId), [studentId]);
  const attendanceReq = useRequest(() => getStudentAttendance(studentId), [studentId]);
  const leaveReq = useRequest(() => listMyLeaveRequests(studentId), [studentId]);
  const scheduleReq = useRequest(() => listMySchedule(studentId), [studentId]);

  const student = profileReq.data;
  const grades = useMemo(() => gradesReq.data ?? [], [gradesReq.data]);
  const attendance = useMemo(() => attendanceReq.data ?? [], [attendanceReq.data]);
  const leaveRequests = useMemo(() => leaveReq.data ?? [], [leaveReq.data]);
  const schedule = useMemo(() => scheduleReq.data ?? [], [scheduleReq.data]);
  const studentRequiredRequests =
    activeFeature === "selection" || activeFeature === "schedule"
      ? [profileReq, scheduleReq]
      : activeFeature === "grades"
        ? [profileReq, gradesReq]
        : activeFeature === "attendance"
          ? [profileReq, attendanceReq]
          : [profileReq, gradesReq, attendanceReq, scheduleReq];
  const displayState: PageMode =
    studentRequiredRequests.some((request) => request.loading)
      ? "loading"
      : studentRequiredRequests.some((request) => request.error)
        ? "failure"
      : "default";
  const attendanceNotice = activeFeature === "attendance" && leaveReq.error ? leaveReq.error.message : null;

  const saveSelfProfile = async (payload: UpdateStudentSelfPayload) => {
    await updateStudentSelfProfile(studentId, payload);
    toast.success("个人档案已更新");
    await profileReq.reload();
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        eyebrow="学生端"
        title={activeFeature ? studentSectionTitles[activeFeature] : "学生工作台"}
        description={
          activeFeature
            ? studentSectionDescriptions[activeFeature]
            : "把课程、成绩、考勤、缴费、住宿和证明申请收拢成真正可操作的学生工作台。"
        }
      />

      <PageStateBoundary state={displayState}>
        {student ? (
          activeFeature ? (
            <PortalFeaturePanel
              title={studentSectionTitles[activeFeature]}
              onBack={() => navigate("/student-portal")}
            >
              <StudentFeatureContent
                feature={activeFeature}
                student={student}
                grades={grades}
                attendance={attendance}
                leaveRequests={leaveRequests}
                schedule={schedule}
                studentId={studentId}
                onPay={() => setPaymentQrOpen(true)}
                onProof={setProofApplication}
                onRepair={() => setConfirmRepair(true)}
                onProfileSave={saveSelfProfile}
                onSelectionChanged={async () => {
                  await Promise.all([scheduleReq.reload(), gradesReq.reload()]);
                }}
                onLeaveChanged={async () => {
                  await Promise.all([attendanceReq.reload(), leaveReq.reload()]);
                }}
              />
              {attendanceNotice ? (
                <div className="rounded-[8px] border border-[#F2C8C8] bg-[#FFF7F7] p-3 text-[12px] font-semibold leading-5 text-[#A32020]">
                  请假申请状态暂时不可用：{attendanceNotice}
                </div>
              ) : null}
            </PortalFeaturePanel>
          ) : (
            <StudentDashboard
              student={student}
              grades={grades}
              attendance={attendance}
              schedule={schedule}
              navigate={navigate}
              onRepair={() => setConfirmRepair(true)}
            />
          )
        ) : null}
      </PageStateBoundary>

      <ConfirmDialog
        open={!!proofApplication}
        onOpenChange={(open) => {
          if (!open) setProofApplication(null);
        }}
        title={proofApplication ? `提交${proofApplication.material}申请` : "提交证明申请"}
        description={
          proofApplication
            ? `领取方式：${proofApplication.delivery}；用途：${proofApplication.purpose}。系统会生成一条本地申请记录，并进入教务办理队列。`
            : "系统会生成一条本地申请记录，并进入教务办理队列。"
        }
        confirmText="提交申请"
        onConfirm={() => toast.success(`${proofApplication?.material ?? "证明"}申请已提交`)}
      />
      <ConfirmDialog
        open={confirmRepair}
        onOpenChange={setConfirmRepair}
        title="提交宿舍报修"
        description="将创建一条宿舍维修工单，后勤老师会在工作时段内处理。"
        confirmText="提交报修"
        onConfirm={() => toast.success("宿舍报修工单已提交")}
      />
      <PaymentQrDialog open={paymentQrOpen} onOpenChange={setPaymentQrOpen} student={student} payerLabel="学生端在线缴费" />
    </div>
  );
}

export function ParentPortalPage() {
  const studentId = useBoundStudentId();
  const navigate = useNavigate();
  const { section } = useParams();
  const activeFeature = normalizeFeature(section, parentSectionTitles);
  const [paymentQrOpen, setPaymentQrOpen] = useState(false);
  const profileReq = useRequest(() => getStudentProfile(studentId), [studentId]);
  const gradesReq = useRequest(() => getStudentGrades(studentId), [studentId]);
  const attendanceReq = useRequest(() => getStudentAttendance(studentId), [studentId]);
  const scheduleReq = useRequest(() => listMySchedule(studentId), [studentId]);

  const student = profileReq.data;
  const grades = useMemo(() => gradesReq.data ?? [], [gradesReq.data]);
  const attendance = useMemo(() => attendanceReq.data ?? [], [attendanceReq.data]);
  const schedule = useMemo(() => scheduleReq.data ?? [], [scheduleReq.data]);
  const state: PageMode =
    profileReq.loading || gradesReq.loading || attendanceReq.loading || scheduleReq.loading
      ? "loading"
      : profileReq.error || gradesReq.error || attendanceReq.error || scheduleReq.error
        ? "failure"
        : "default";

  return (
    <div className="grid gap-4">
      <PageHeader
        eyebrow="家长端"
        title={activeFeature ? parentSectionTitles[activeFeature] : "家长看板"}
        description={
          activeFeature
            ? parentSectionDescriptions[activeFeature]
            : "把绑定学生的学业、出勤、费用、住宿和家校沟通收拢成可行动的家长工作台。"
        }
      />

      <PageStateBoundary state={state}>
        {student ? (
          activeFeature ? (
            <PortalFeaturePanel
              title={parentSectionTitles[activeFeature]}
              onBack={() => navigate("/parent-portal")}
            >
              <ParentFeatureContent
                feature={activeFeature}
                student={student}
                grades={grades}
                attendance={attendance}
                schedule={schedule}
                onPay={() => setPaymentQrOpen(true)}
              />
            </PortalFeaturePanel>
          ) : (
            <ParentDashboard student={student} grades={grades} attendance={attendance} schedule={schedule} navigate={navigate} />
          )
        ) : null}
      </PageStateBoundary>

      <PaymentQrDialog open={paymentQrOpen} onOpenChange={setPaymentQrOpen} student={student} payerLabel="家长端代缴" />
    </div>
  );
}

function buildScheduleRows(schedule: ScheduleItem[]) {
  return schedule.map((item) => ({
    id: item.enrollmentId,
    courseId: item.courseId,
    code: item.code,
    name: item.name,
    teacher: item.teacher,
    credit: item.credit,
    time: scheduleText(item),
    place: schedulePlaceText(item),
    selectedAt: item.selectedAt
  }));
}

function buildEvaluationRows(scheduleRows: ReturnType<typeof buildScheduleRows>, grades: Awaited<ReturnType<typeof getStudentGrades>>) {
  return (
    scheduleRows.length
      ? scheduleRows
      : grades.slice(0, 6).map((grade) => ({
          id: grade.id,
          code: "--",
          name: grade.courseName,
          teacher: "--",
          credit: 0,
          time: "--",
          place: "--",
          selectedAt: ""
        }))
  ).slice(0, 6);
}

function PortalFeaturePanel({
  title,
  children,
  onBack
}: {
  title: string;
  children: ReactNode;
  onBack: () => void;
}) {
  return (
    <section className="nothing-card grid gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E0] pb-3">
        <div>
          <p className="text-[11px] font-bold text-[#D71920]">导航功能</p>
          <h3 className="mt-1 text-[17px] font-black text-[#111111]">{title}</h3>
        </div>
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          返回工作台
        </Button>
      </div>
      {children}
    </section>
  );
}

function StudentFeatureContent({
  feature,
  student,
  grades,
  attendance,
  leaveRequests,
  schedule,
  studentId,
  onPay,
  onProof,
  onRepair,
  onProfileSave,
  onSelectionChanged,
  onLeaveChanged
}: {
  feature: PortalFeatureType;
  student: Student;
  grades: GradeItems;
  attendance: AttendanceItems;
  leaveRequests: LeaveRequestItems;
  schedule: ScheduleItem[];
  studentId: string;
  onPay: () => void;
  onProof: (application: StudentProofApplication) => void;
  onRepair: () => void;
  onProfileSave: (payload: UpdateStudentSelfPayload) => Promise<void>;
  onSelectionChanged: () => Promise<void>;
  onLeaveChanged: () => Promise<void>;
}) {
  const scheduleCourses = scheduleToCourses(schedule);
  const scheduleRows = buildScheduleRows(schedule);
  const evaluationRows = buildEvaluationRows(scheduleRows, grades);
  const gradeDistribution = gradeDistributionData(grades);
  const failedCourses = grades.filter((item) => !item.passed);
  const lowCourse = [...grades].sort((a, b) => a.total - b.total)[0];
  const late = attendance.filter(isLateAttendance).length;
  const absent = attendance.filter(isAbsentAttendance).length;
  const leave = attendance.filter(isLeaveAttendance).length;
  const abnormalRows = attendance.filter(isAbnormalAttendance);
  const pendingLeaveRequests = leaveRequests.filter((item) => item.status === "PENDING");
  const leaveRequestBySession = useMemo(
    () => new Map(leaveRequests.map((item) => [item.sessionId, item])),
    [leaveRequests]
  );
  const leaveAvailableSessions = useMemo(
    () => leaveSessionOptions(attendance, leaveRequests),
    [attendance, leaveRequests]
  );
  const normalAttendance = Math.max(0, attendance.length - late - absent - leave);
  const feeItems = buildPendingFeeItems(student.feeDue);
  const [profileDraft, setProfileDraft] = useState<UpdateStudentSelfPayload>({
    phone: student.phone,
    address: student.address,
    emergencyContact: student.emergency,
    dormInfo: student.dorm,
    nation: student.nation,
    politics: student.politics
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [attendanceNotes, setAttendanceNotes] = useState<Record<string, string>>({});
  const [attendanceConfirmations, setAttendanceConfirmations] = useState<Record<string, "confirmed" | "appeal">>({});
  const [selectedLeaveSessionIds, setSelectedLeaveSessionIds] = useState<string[]>([]);
  const [leaveStartAt, setLeaveStartAt] = useState("");
  const [leaveEndAt, setLeaveEndAt] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [evaluationCourseId, setEvaluationCourseId] = useState("");
  const [evaluationType, setEvaluationType] = useState("教学内容");
  const [evaluationScore, setEvaluationScore] = useState("5");
  const [evaluationText, setEvaluationText] = useState("");
  const [proofMaterial, setProofMaterial] = useState<ProofMaterial>(proofMaterialOptions[0].title);
  const [proofDelivery, setProofDelivery] = useState<ProofDelivery>(proofDeliveryOptions[0]);
  const [proofPurpose, setProofPurpose] = useState("");

  useEffect(() => {
    setProfileDraft({
      phone: student.phone,
      address: student.address,
      emergencyContact: student.emergency,
      dormInfo: student.dorm,
      nation: student.nation,
      politics: student.politics
    });
  }, [student.address, student.dorm, student.emergency, student.nation, student.phone, student.politics]);

  useEffect(() => {
    if (!evaluationCourseId && evaluationRows[0]) {
      setEvaluationCourseId(evaluationRows[0].id);
    }
  }, [evaluationCourseId, evaluationRows]);

  useEffect(() => {
    setSelectedLeaveSessionIds((current) =>
      current.filter((sessionId) => leaveAvailableSessions.some((item) => item.sessionId === sessionId))
    );
  }, [leaveAvailableSessions]);

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      await onProfileSave(profileDraft);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "个人档案保存失败");
    } finally {
      setSavingProfile(false);
    }
  };

  const submitEvaluation = () => {
    const course = evaluationRows.find((item) => item.id === evaluationCourseId);
    if (!course) {
      toast.error("请先选择要评教的课程");
      return;
    }
    if (!evaluationText.trim()) {
      toast.error("请填写评教意见");
      return;
    }
    toast.success(`${course.name} 的${evaluationType}评教已提交`);
    setEvaluationText("");
  };

  const submitProofApplication = () => {
    const purpose = proofPurpose.trim();
    if (!purpose) {
      toast.error("请填写证明用途");
      return;
    }
    onProof({ material: proofMaterial, delivery: proofDelivery, purpose });
  };

  const toggleLeaveSession = (sessionId: string) => {
    setSelectedLeaveSessionIds((current) =>
      current.includes(sessionId) ? current.filter((item) => item !== sessionId) : [...current, sessionId]
    );
  };

  const applySessionTimeRange = (item: AttendanceItems[number]) => {
    setLeaveStartAt(dateTimeInputValue(item.sessionStartAt));
    setLeaveEndAt(dateTimeInputValue(item.sessionEndAt));
  };

  const submitLeaveRequest = async () => {
    const selectedSessions = leaveAvailableSessions.filter((item) => selectedLeaveSessionIds.includes(item.sessionId));
    if (!selectedSessions.length) {
      toast.error("请先选择需要请假的课程节次");
      return;
    }
    const reason = leaveReason.trim();
    if (!reason) {
      toast.error("请填写请假原因");
      return;
    }
    const startAt = inputValueToIso(leaveStartAt);
    const endAt = inputValueToIso(leaveEndAt);
    if (!startAt || !endAt) {
      toast.error("请选择请假开始和结束时间");
      return;
    }
    if (new Date(startAt) >= new Date(endAt)) {
      toast.error("请假结束时间需要晚于开始时间");
      return;
    }
    setLeaveSubmitting(true);
    try {
      await Promise.all(selectedSessions.map((item) => createLeaveRequest({ sessionId: item.sessionId, reason, startAt, endAt, studentId })));
      toast.success(`${selectedSessions.length} 节课的请假申请已提交给辅导员`);
      setSelectedLeaveSessionIds([]);
      setLeaveStartAt("");
      setLeaveEndAt("");
      setLeaveReason("");
      await onLeaveChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "请假申请提交失败");
    } finally {
      setLeaveSubmitting(false);
    }
  };

  if (feature === "profile") {
    return (
      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <section className="nothing-card p-4">
          <div className="mb-3 flex items-start gap-3">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] text-[24px] font-black text-white"
              style={{ background: student.avatarTone }}
            >
              {student.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#D71920]">本人档案</p>
              <h3 className="mt-1 truncate text-[22px] font-black text-[#111111]">{student.name}</h3>
              <p className="font-mono-num text-[12px] text-[#6F6F68]">{student.id}</p>
            </div>
          </div>
          <KeyValueGrid
            rows={[
              ["院系", student.department],
              ["专业班级", `${student.major} / ${student.className}`],
              ["辅导员", student.counselor],
              ["学籍状态", student.status],
              ["档案完整度", `${student.archiveCompletion}%`],
              ["最近更新", formatDateTime(student.updatedAt)]
            ]}
          />
        </section>

        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">可自助维护</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">联系方式与档案补充</h3>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <Input value={profileDraft.phone ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, phone: event.target.value }))} placeholder="本人手机号" />
            <Input value={profileDraft.emergencyContact ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, emergencyContact: event.target.value }))} placeholder="紧急联系电话" />
            <Input value={profileDraft.nation ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, nation: event.target.value }))} placeholder="民族" />
            <Input value={profileDraft.politics ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, politics: event.target.value }))} placeholder="政治面貌" />
            <Input value={profileDraft.dormInfo ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, dormInfo: event.target.value }))} placeholder="宿舍信息" />
            <Input value={profileDraft.address ?? ""} onChange={(event) => setProfileDraft((value) => ({ ...value, address: event.target.value }))} placeholder="家庭住址" />
          </div>
          <ActionToolbar>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void saveProfile()} disabled={savingProfile}>
                <Pencil className="h-4 w-4" />
                保存个人档案
              </Button>
              <Button variant="secondary" onClick={() => toast.success("档案更正申请已提交给辅导员")}>
                <Send className="h-4 w-4" />
                申请更正不可改字段
              </Button>
            </div>
            <span className="text-[12px] text-[#6F6F68]">姓名、学号、院系、班级等学籍字段需要走辅导员或教务审核。</span>
          </ActionToolbar>
        </section>
      </div>
    );
  }

  if (feature === "selection") {
    return <StudentSelectionFeature studentId={studentId} schedule={schedule} onSelectionChanged={onSelectionChanged} />;
  }

  if (feature === "grades") {
    return (
      <div className="grid gap-4">
        <ParentMetricCards
          items={[
            {
              label: "平均总评",
              value: averageTotalScore(grades),
              meta: `${grades.length} 门已发布成绩`,
              icon: <TrendingUp className="h-4 w-4" />
            },
            {
              label: "平均 GPA",
              value: student.gpa.toFixed(2),
              meta: `已修 ${student.credits} 学分`,
              icon: <FileText className="h-4 w-4" />
            },
            {
              label: "未通过课程",
              value: failedCourses.length,
              meta: failedCourses.length ? "需要确认补考或重修安排" : "暂无未通过课程",
              tone: failedCourses.length ? "red" : "black",
              icon: <AlertTriangle className="h-4 w-4" />
            },
            {
              label: "最高成绩",
              value: grades.length ? Math.max(...grades.map((item) => item.total)).toFixed(1) : "--",
              meta: "按已发布总评统计",
              icon: <ShieldCheck className="h-4 w-4" />
            }
          ]}
        />

        <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
          <DataTable
            data={grades}
            pageSize={8}
            title="我的成绩单"
            columns={[
              { key: "course", header: "课程", render: (row) => <b>{row.courseName}</b> },
              { key: "regular", header: "平时", render: (row) => row.regular },
              { key: "midterm", header: "期中", render: (row) => row.midterm },
              { key: "final", header: "期末", render: (row) => row.final },
              { key: "total", header: "总评", render: (row) => <span className="font-mono-num font-bold">{row.total}</span> },
              { key: "gpa", header: "绩点", render: (row) => row.gpa },
              { key: "status", header: "状态", render: (row) => <StatusTag value={row.passed ? "通过" : "未通过"} /> }
            ]}
          />
          <ChartCard title="成绩区间" conclusion="按总评区间查看当前学习状态，低分课程会进入关注建议。">
            <BarChart data={gradeDistribution}>
              <CartesianGrid stroke="#E5E5E0" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {gradeDistribution.map((entry) => (
                  <Cell key={entry.range} fill={entry.range === "60以下" ? "#D71920" : "#111111"} />
                ))}
              </Bar>
            </BarChart>
          </ChartCard>
        </section>

        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">学业建议</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">下一步关注</h3>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {[
              ["最低课程", lowCourse ? `${lowCourse.courseName} / ${lowCourse.total}` : "--"],
              ["未通过课程", failedCourses.length ? failedCourses.map((item) => item.courseName).join("、") : "暂无"],
              ["建议动作", failedCourses.length ? "联系任课教师或辅导员确认补救安排" : "保持当前学习节奏"]
            ].map(([label, value]) => (
              <div key={label} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                <p className="text-[11px] font-bold text-[#6F6F68]">{label}</p>
                <b className="mt-1 block text-[13px] leading-5 text-[#111111]">{value}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (feature === "attendance") {
    return (
      <div className="grid gap-4">
          <ParentMetricCards
            items={[
              { label: "考勤记录", value: attendance.length, meta: "已同步课程签到", icon: <CalendarCheck className="h-4 w-4" /> },
              { label: "正常出勤", value: normalAttendance, meta: "未标记异常", icon: <ShieldCheck className="h-4 w-4" /> },
              { label: "待审批请假", value: pendingLeaveRequests.length, meta: "提交后由辅导员处理", tone: pendingLeaveRequests.length ? "red" : "black", icon: <FileClock className="h-4 w-4" /> },
              { label: "旷课", value: absent, meta: absent ? "需尽快处理" : `${leave} 条请假记录`, tone: absent ? "red" : "black", icon: <ReceiptText className="h-4 w-4" /> }
            ]}
          />

          <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
            <section className="nothing-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold text-[#D71920]">课前请假</p>
                  <h3 className="mt-1 text-[17px] font-black text-[#111111]">选择课程节次与请假时间</h3>
                </div>
                <StatusTag value={`${selectedLeaveSessionIds.length} 节已选`} />
              </div>

              <div className="grid gap-2">
                {leaveAvailableSessions.length ? (
                  leaveAvailableSessions.slice(0, 8).map((item) => {
                    const checked = selectedLeaveSessionIds.includes(item.sessionId);
                    return (
                      <label
                        key={item.sessionId}
                        className="grid cursor-pointer gap-2 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 transition hover:border-[#111111]/30 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center"
                      >
                        <Checkbox checked={checked} onCheckedChange={() => toggleLeaveSession(item.sessionId)} />
                        <div className="min-w-0">
                          <b className="block truncate text-[13px] text-[#111111]">{item.courseName}</b>
                          <span className="mt-1 block text-[12px] leading-5 text-[#6F6F68]">{item.time} / {item.place || "--"} / {item.teacher || "--"}</span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={(event) => {
                            event.preventDefault();
                            applySessionTimeRange(item);
                            if (!checked) toggleLeaveSession(item.sessionId);
                          }}
                        >
                          <SquareCheckBig className="h-4 w-4" />
                          套用时间
                        </Button>
                      </label>
                    );
                  })
                ) : (
                  <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] leading-5 text-[#6F6F68]">
                    当前没有可提交请假的课次，已提交或已通过的课程不会重复显示。
                  </div>
                )}
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Input type="datetime-local" value={leaveStartAt} onChange={(event) => setLeaveStartAt(event.target.value)} aria-label="请假开始时间" />
                <Input type="datetime-local" value={leaveEndAt} onChange={(event) => setLeaveEndAt(event.target.value)} aria-label="请假结束时间" />
              </div>
              <Textarea
                className="mt-2 min-h-24"
                value={leaveReason}
                onChange={(event) => setLeaveReason(event.target.value)}
                placeholder="请填写请假原因。"
              />
              <ActionToolbar>
                <span className="text-[12px] leading-5 text-[#6F6F68]">提交后由辅导员审批；通过后对应考勤记录同步为请假。</span>
                <Button onClick={() => void submitLeaveRequest()} disabled={leaveSubmitting || !leaveAvailableSessions.length}>
                  <Send className="h-4 w-4" />
                  {leaveSubmitting ? "提交中" : "提交给辅导员"}
                </Button>
              </ActionToolbar>
            </section>

            <DataTable
              data={attendance}
              pageSize={8}
              title="我的考勤记录"
              columns={[
                { key: "course", header: "课程", render: (row) => <b>{row.courseName}</b> },
                { key: "time", header: "时间", render: (row) => row.time },
                { key: "place", header: "地点", render: (row) => row.place || "--" },
                { key: "checkIn", header: "签到", render: (row) => row.checkInTime || "--" },
                { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
                {
                  key: "leaveRequest",
                  header: "请假状态",
                  render: (row) => {
                    const request = leaveRequestBySession.get(row.sessionId);
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        {request ? <StatusTag value={request.statusLabel} /> : <span className="text-[12px] text-[#6F6F68]">未提交</span>}
                      </div>
                    );
                  }
                },
                { key: "remark", header: "备注", render: (row) => row.remark || "--" }
              ]}
            />
            <section className="nothing-card p-4">
              <div className="mb-3">
                <p className="text-[11px] font-bold text-[#D71920]">请假状态</p>
                <h3 className="mt-1 text-[17px] font-black text-[#111111]">申请记录</h3>
              </div>
              <div className="grid gap-2">
                {leaveRequests.length ? (
                  leaveRequests.slice(0, 6).map((item) => (
                    <div key={item.id} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <b className="truncate text-[13px] text-[#111111]">{item.courseName}</b>
                        <StatusTag value={item.statusLabel} />
                      </div>
                      <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">{item.time} / {item.place || "--"}</p>
                      <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">请假时间：{item.leaveTime || item.time}</p>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-[#111111]">{item.reason}</p>
                      {item.rejectedReason ? <p className="mt-1 text-[12px] leading-5 text-[#A32020]">驳回原因：{item.rejectedReason}</p> : null}
                    </div>
                  ))
                ) : (
                  <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[12px] text-[#6F6F68]">
                    暂无请假申请，需请假时可在左侧课前请假中提交。
                  </div>
                )}
              </div>
            </section>
          </section>

          <section className="nothing-card p-4">
            <div className="mb-3">
              <p className="text-[11px] font-bold text-[#D71920]">异常核对</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">需要确认的记录</h3>
            </div>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {(abnormalRows.length ? abnormalRows.slice(0, 6) : attendance.slice(0, 3)).map((item) => (
                <div key={item.id} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate text-[13px] text-[#111111]">{item.courseName}</b>
                    <StatusTag value={attendanceConfirmations[item.id] === "confirmed" ? "已确认" : attendanceConfirmations[item.id] === "appeal" ? "已申请更正" : item.status} />
                  </div>
                  <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">{item.time} / {item.remark || "无备注"}</p>
                  <Textarea
                    className="mt-2 min-h-16"
                    value={attendanceNotes[item.id] ?? ""}
                    onChange={(event) => setAttendanceNotes((value) => ({ ...value, [item.id]: event.target.value }))}
                    placeholder="如记录有误，可填写更正说明。"
                  />
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setAttendanceConfirmations((value) => ({ ...value, [item.id]: "confirmed" }));
                        toast.success("考勤记录已确认");
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      确认无误
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        if (!attendanceNotes[item.id]?.trim()) {
                          toast.error("请先填写更正说明");
                          return;
                        }
                        setAttendanceConfirmations((value) => ({ ...value, [item.id]: "appeal" }));
                        toast.success("考勤更正申请已提交");
                      }}
                    >
                      <Send className="h-4 w-4" />
                      申请更正
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
      </div>
    );
  }

  if (feature === "schedule") {
    return (
      <div className="grid gap-4">
        <section className="nothing-card p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#D71920]">周课表</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">我的课程安排</h3>
            </div>
            <StatusTag value={`${schedule.length} 门课程`} />
          </div>
          <ScheduleGrid courses={scheduleCourses} compact />
        </section>
        <DataTable
          data={scheduleRows}
          pageSize={8}
          title="已选课程清单"
          columns={[
            { key: "code", header: "课程代码", render: (row) => <span className="font-mono-num">{row.code}</span> },
            { key: "name", header: "课程", render: (row) => <b>{row.name}</b> },
            { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
            { key: "credit", header: "学分", render: (row) => row.credit },
            { key: "time", header: "时间", render: (row) => row.time },
            { key: "place", header: "地点", render: (row) => row.place }
          ]}
        />
      </div>
    );
  }

  if (feature === "dorm") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">住宿信息</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">我的宿舍</h3>
          </div>
          <KeyValueGrid
            rows={[
              ["宿舍位置", student.dorm || "--"],
              ["住宿状态", student.status === "在读" ? "正常住宿" : "需人工核验"],
              ["学生", `${student.name} / ${student.id}`],
              ["院系班级", `${student.department} / ${student.className}`],
              ["紧急联系人", student.guardian || "--"],
              ["联系方式", student.emergency || "--"]
            ]}
          />
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">宿舍服务</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">核验与报修</h3>
          </div>
          <ActionToolbar>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => toast.success("宿舍信息核验申请已提交")}>
                <ShieldCheck className="h-4 w-4" />
                申请信息核验
              </Button>
              <Button variant="secondary" onClick={onRepair}>
                <Building2 className="h-4 w-4" />
                宿舍报修
              </Button>
            </div>
            <span className="text-[12px] text-[#6F6F68]">报修会生成后勤工单，信息核验由辅导员或宿管处理。</span>
          </ActionToolbar>
        </section>
      </div>
    );
  }

  if (feature === "fees") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="nothing-card p-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-[#D71920]">缴费账户</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">{student.name} / {student.id}</h3>
              <p className="mt-1 text-[12px] text-[#6F6F68]">支付完成后生成电子票据，并同步财务记录。</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold text-[#6F6F68]">待缴金额</p>
              <div className="font-mono-num text-[32px] font-black leading-none text-[#111111]">{student.feeDue}</div>
            </div>
          </div>
          <div className="grid gap-2">
            {feeItems.length ? (
              feeItems.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                  <span className="font-bold text-[#111111]">{label}</span>
                  <span className="font-mono-num text-[16px] font-black text-[#111111]">{value} 元</span>
                </div>
              ))
            ) : (
              <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[13px] font-semibold text-[#111111]">当前无待缴项目。</div>
            )}
          </div>
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">支付确认</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">在线缴费</h3>
          </div>
          <KeyValueGrid
            rows={[
              ["缴费对象", `${student.name} / ${student.id}`],
              ["缴费状态", feeStatus(student)],
              ["支付渠道", "学生端缴费 / 银联 / 微信"],
              ["票据状态", student.feeDue > 0 ? "支付后生成电子票据" : "已归档"]
            ]}
          />
          <Button className="mt-3 w-full" disabled={student.feeDue <= 0} onClick={onPay}>
            <CreditCard className="h-4 w-4" />
            {student.feeDue > 0 ? `支付 ${student.feeDue} 元` : "无需缴费"}
          </Button>
        </section>
      </div>
    );
  }

  if (feature === "evaluation") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <DataTable
          data={evaluationRows}
          pageSize={8}
          title="待评教课程"
          columns={[
            { key: "name", header: "课程", render: (row) => <b>{row.name}</b> },
            { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
            { key: "time", header: "时间", render: (row) => row.time },
            { key: "place", header: "地点", render: (row) => row.place || "--" },
            { key: "status", header: "状态", render: () => <StatusTag value="待提交" /> }
          ]}
        />
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">课程反馈</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">填写评教意见</h3>
          </div>
          <div className="mb-3 grid gap-2">
            <Select
              value={evaluationCourseId}
              onChange={setEvaluationCourseId}
              aria-label="评教课程"
              options={evaluationRows.map((row) => ({ label: row.name, value: row.id }))}
            />
            <Select
              value={evaluationType}
              onChange={setEvaluationType}
              aria-label="评教类型"
              options={["教学内容", "作业反馈", "课堂互动", "学习收获", "教材与资源", "考核公平性"].map((label) => ({ label, value: label }))}
            />
            <Select
              value={evaluationScore}
              onChange={setEvaluationScore}
              aria-label="评分"
              options={["5", "4", "3", "2", "1"].map((value) => ({ label: `${value} 分`, value }))}
            />
          </div>
          <Textarea value={evaluationText} onChange={(event) => setEvaluationText(event.target.value)} placeholder={`请输入对${evaluationType}的意见。当前评分 ${evaluationScore} 分。`} />
          <Button className="mt-3" onClick={submitEvaluation}>
            <ClipboardCheck className="h-4 w-4" />
            提交评教意见
          </Button>
        </section>
      </div>
    );
  }

  if (feature === "proof") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">可申请材料</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">证明申请</h3>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {proofMaterialOptions.map((item) => {
              const active = proofMaterial === item.title;
              return (
                <button
                  key={item.title}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setProofMaterial(item.title)}
                  className={[
                    "rounded-[8px] border bg-[#F7F7F5] p-3 text-left transition hover:border-[#111111] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/20",
                    active ? "border-[#111111] bg-white shadow-[0_10px_24px_rgba(17,17,17,0.08)]" : "border-[#E5E5E0]"
                  ].join(" ")}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <FileText className={active ? "h-4 w-4 text-[#111111]" : "h-4 w-4 text-[#D71920]"} />
                    <StatusTag value={active ? "已选择" : "可申请"} />
                  </div>
                  <b className="text-[13px] text-[#111111]">{item.title}</b>
                  <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">{item.meta}</p>
                  <p className="mt-2 text-[11px] font-semibold leading-5 text-[#6F6F68]">{item.service}</p>
                </button>
              );
            })}
          </div>
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">申请信息</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">{student.name} / {student.id}</h3>
          </div>
          <KeyValueGrid
            rows={[
              ["当前状态", student.status],
              ["办理节点", "辅导员确认 / 教务复核"],
              ["领取方式", "电子签章下载 / 线下盖章"],
              ["档案完整度", `${student.archiveCompletion}%`]
            ]}
          />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {proofDeliveryOptions.map((delivery) => {
              const active = proofDelivery === delivery;
              return (
                <button
                  key={delivery}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setProofDelivery(delivery)}
                  className={[
                    "rounded-[8px] border px-3 py-2 text-left text-[12px] font-bold transition hover:border-[#111111] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/20",
                    active ? "border-[#111111] bg-white text-[#111111]" : "border-[#E5E5E0] bg-[#F7F7F5] text-[#6F6F68]"
                  ].join(" ")}
                >
                  {delivery}
                </button>
              );
            })}
          </div>
          <Textarea
            className="mt-3 min-h-24"
            value={proofPurpose}
            onChange={(event) => setProofPurpose(event.target.value)}
            placeholder={`请输入${proofMaterial}用途，例如实习单位核验、升学申请或奖助材料。`}
          />
          <Button className="mt-3 w-full" onClick={submitProofApplication}>
            <MessageSquareText className="h-4 w-4" />
            提交{proofMaterial}申请
          </Button>
        </section>
      </div>
    );
  }

  return null;
}

function StudentSelectionFeature({
  studentId,
  schedule,
  onSelectionChanged
}: {
  studentId: string;
  schedule: ScheduleItem[];
  onSelectionChanged: () => Promise<void>;
}) {
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [courseType, setCourseType] = useState("全部类型");
  const [batchId, setBatchId] = useState("");
  const [dropTarget, setDropTarget] = useState<Course | null>(null);

  const batchesReq = useRequest(async () => listCourseSelectionBatches(), []);
  const activeBatchId = batchId || batchesReq.data?.find((batch) => batch.status === "OPEN")?.id || batchesReq.data?.[0]?.id || "";
  const rulesReq = useRequest(async () => (activeBatchId ? listCourseSelectionRules(activeBatchId) : Promise.resolve([])), [activeBatchId]);
  const coursesReq = useRequest(
    async () =>
      (
        await listAvailableCourses({
          page: 1,
          pageSize: 160,
          q: keyword || undefined
        })
      ).items,
    [keyword]
  );

  const selectedCourseIds = useMemo(() => new Set(schedule.map((item) => item.courseId)), [schedule]);
  const selectedCredits = schedule.reduce((total, item) => total + item.credit, 0);
  const courses = useMemo(() => coursesReq.data ?? [], [coursesReq.data]);
  const filteredCourses = useMemo(
    () =>
      courses
        .filter((course) => courseType === "全部类型" || course.type === courseType)
        .sort((left, right) => Number(selectedCourseIds.has(right.id)) - Number(selectedCourseIds.has(left.id))),
    [courseType, courses, selectedCourseIds]
  );
  const activeBatch = (batchesReq.data ?? []).find((item) => item.id === activeBatchId);
  const scheduleCourses = scheduleToCourses(schedule);
  const ruleDescriptions = (rulesReq.data ?? []).map((rule) => rule.description ?? `${rule.ruleKey}:${rule.ruleValue}`);

  const reloadSelection = async () => {
    await Promise.all([coursesReq.reload(), rulesReq.reload(), onSelectionChanged()]);
  };

  const applyFilters = () => {
    setKeyword(keywordInput.trim());
    toast.success("我的选课筛选已更新");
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
    if (course.status === "已满" || course.status === "停用" || course.status === "冲突") {
      toast.error("该课程当前不可选");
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

  const courseColumns = [
    { key: "code", header: "课程代码", render: (row: Course) => <span className="font-mono-num">{row.code}</span> },
    { key: "name", header: "课程", render: (row: Course) => <b>{row.name}</b> },
    { key: "type", header: "类型", render: (row: Course) => <StatusTag value={row.type} /> },
    { key: "teacher", header: "教师", render: (row: Course) => row.teacher || "--" },
    { key: "time", header: "上课时间", render: (row: Course) => row.time || "--" },
    { key: "place", header: "地点", render: (row: Course) => row.place || "--" },
    { key: "credit", header: "学分", render: (row: Course) => row.credit },
    { key: "status", header: "状态", render: (row: Course) => <StatusTag value={selectedCourseIds.has(row.id) ? "已选" : row.status} /> },
    {
      key: "action",
      header: "操作",
      render: (row: Course) => {
        const selected = selectedCourseIds.has(row.id);
        const disabled = !selected && (row.status === "已满" || row.status === "停用" || row.status === "冲突");
        return (
          <Button size="sm" variant={selected ? "secondary" : "default"} disabled={disabled} onClick={() => void toggleCourse(row)}>
            {selected ? "退课" : "选课"}
          </Button>
        );
      }
    }
  ];

  const scheduleRows = buildScheduleRows(schedule);

  return (
    <div className="grid gap-4">
      <ParentMetricCards
        items={[
          { label: "已选课程", value: schedule.length, meta: "仅统计本人已选课程", icon: <BookOpenCheck className="h-4 w-4" /> },
          { label: "已选学分", value: selectedCredits.toFixed(1), meta: `上限 ${activeBatch?.maxCredits ?? "--"} 学分`, icon: <ShieldCheck className="h-4 w-4" /> },
          { label: "可选课程", value: filteredCourses.length, meta: "不展示其他学生名单", icon: <Search className="h-4 w-4" /> },
          { label: "批次状态", value: activeBatch?.status ?? "--", meta: activeBatch?.name ?? "暂无开放批次", icon: <CalendarCheck className="h-4 w-4" /> }
        ]}
      />

      <ActionToolbar>
        <div className="grid w-full gap-2 md:grid-cols-[minmax(220px,1fr)_180px_160px_auto_auto]">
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
            查询
          </Button>
          <Button variant="secondary" onClick={() => void reloadSelection()}>
            <RefreshCw className="h-4 w-4" />
            刷新
          </Button>
        </div>
      </ActionToolbar>

      <section className="nothing-card selection-rules-card p-3">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#111111]">选课规则</h3>
              <StatusTag value={`${ruleDescriptions.length} 条`} />
            </div>
            <p className="mt-1 truncate text-[12px] text-[#6F6F68]">
              {ruleDescriptions.join(" / ") || "暂无特殊规则"}
            </p>
          </div>
          <div className="grid gap-2 text-[12px] sm:grid-cols-3 xl:min-w-[620px]">
            <div className="key-value-cell rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
              <span className="text-[#6F6F68]">批次</span>
              <b className="ml-2">{activeBatch?.name ?? "--"}</b>
            </div>
            <div className="key-value-cell rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
              <span className="text-[#6F6F68]">最大学分</span>
              <b className="ml-2">{activeBatch?.maxCredits ?? "--"}</b>
            </div>
            <div className="key-value-cell rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
              <span className="text-[#6F6F68]">退课截止</span>
              <b className="ml-2">{activeBatch?.dropDeadline ? formatDateTime(activeBatch.dropDeadline) : "--"}</b>
            </div>
          </div>
        </div>
      </section>

      <DataTable data={filteredCourses} pageSize={10} title="可选课程" columns={courseColumns} />

      <section className="nothing-card p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-bold text-[#111111]">我的已选课表</h3>
            <p className="mt-1 text-[12px] text-[#6F6F68]">完整宽度显示课表，避免侧栏压缩导致课程信息显示不全。</p>
          </div>
          <StatusTag value={`${selectedCredits.toFixed(1)} 学分`} />
        </div>
        <ScheduleGrid courses={scheduleCourses} compact />
      </section>

      <DataTable
        data={scheduleRows}
        pageSize={6}
        title="我的已选课程"
        columns={[
          { key: "code", header: "课程代码", render: (row) => <span className="font-mono-num">{row.code}</span> },
          { key: "name", header: "课程", render: (row) => <b>{row.name}</b> },
          { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
          { key: "credit", header: "学分", render: (row) => row.credit },
          { key: "time", header: "时间", render: (row) => row.time },
          { key: "place", header: "地点", render: (row) => row.place }
        ]}
      />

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

function ParentFeatureContent({
  feature,
  student,
  grades,
  attendance,
  schedule,
  onPay
}: {
  feature: PortalFeatureType;
  student: Student;
  grades: GradeItems;
  attendance: AttendanceItems;
  schedule: ScheduleItem[];
  onPay: () => void;
}) {
  const scheduleCourses = scheduleToCourses(schedule);
  const scheduleRows = buildScheduleRows(schedule);
  const gradeDistribution = gradeDistributionData(grades);
  const failedCourses = grades.filter((item) => !item.passed);
  const strongCourses = grades.filter((item) => item.total >= 85).length;
  const lowCourse = [...grades].sort((a, b) => a.total - b.total)[0];
  const late = attendance.filter(isLateAttendance).length;
  const absent = attendance.filter(isAbsentAttendance).length;
  const leave = attendance.filter(isLeaveAttendance).length;
  const abnormalRows = attendance.filter(isAbnormalAttendance);
  const normalAttendance = Math.max(0, attendance.length - late - absent - leave);
  const feeItems = buildPendingFeeItems(student.feeDue);
  const [contactTopic, setContactTopic] = useState<ParentContactTopic>(parentContactTopics[0]);
  const [contactChannel, setContactChannel] = useState<ParentContactChannel>(parentContactChannels[0]);
  const [contactMessage, setContactMessage] = useState("");

  const submitContactRequest = () => {
    const message = contactMessage.trim();
    if (!message) {
      toast.error("请填写沟通内容");
      return;
    }
    toast.success(`${contactTopic}沟通请求已发送`);
    setContactMessage("");
  };

  if (feature === "grades") {
    return (
      <div className="grid gap-4">
        <ParentMetricCards
          items={[
            {
              label: "平均总评",
              value: averageTotalScore(grades),
              meta: `${grades.length} 门已发布成绩`,
              icon: <TrendingUp className="h-4 w-4" />
            },
            {
              label: "平均 GPA",
              value: student.gpa.toFixed(2),
              meta: `已修 ${student.credits} 学分`,
              icon: <FileText className="h-4 w-4" />
            },
            {
              label: "优秀课程",
              value: strongCourses,
              meta: "总评 85 分及以上",
              icon: <ShieldCheck className="h-4 w-4" />
            },
            {
              label: "未通过",
              value: failedCourses.length,
              meta: failedCourses.length ? "建议尽快沟通补救方案" : "暂无未通过课程",
              tone: failedCourses.length ? "red" : "black",
              icon: <AlertTriangle className="h-4 w-4" />
            }
          ]}
        />

        <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
          <DataTable
            data={grades}
            pageSize={8}
            title="绑定学生成绩明细"
            columns={[
              { key: "course", header: "课程", render: (row) => <b>{row.courseName}</b> },
              { key: "regular", header: "平时", render: (row) => row.regular },
              { key: "midterm", header: "期中", render: (row) => row.midterm },
              { key: "final", header: "期末", render: (row) => row.final },
              { key: "total", header: "总评", render: (row) => <span className="font-mono-num font-bold">{row.total}</span> },
              { key: "gpa", header: "绩点", render: (row) => row.gpa },
              { key: "status", header: "状态", render: (row) => <StatusTag value={row.passed ? "通过" : "未通过"} /> }
            ]}
          />
          <ChartCard title="成绩区间" conclusion="家长端按分数区间聚合，低分段会用于风险提示。">
            <BarChart data={gradeDistribution}>
              <CartesianGrid stroke="#E5E5E0" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {gradeDistribution.map((entry) => (
                  <Cell key={entry.range} fill={entry.range === "60以下" ? "#D71920" : "#111111"} />
                ))}
              </Bar>
            </BarChart>
          </ChartCard>
        </section>

        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">家长解读</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">成绩关注建议</h3>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {[
              ["最低课程", lowCourse ? `${lowCourse.courseName} / ${lowCourse.total}` : "--"],
              ["未通过课程", failedCourses.length ? failedCourses.map((item) => item.courseName).join("、") : "暂无"],
              ["建议动作", failedCourses.length ? "联系辅导员确认补考或重修安排" : "保持当前学习节奏"]
            ].map(([label, value]) => (
              <div key={label} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                <p className="text-[11px] font-bold text-[#6F6F68]">{label}</p>
                <b className="mt-1 block text-[13px] leading-5 text-[#111111]">{value}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (feature === "attendance") {
    return (
      <div className="grid gap-4">
        <ParentMetricCards
          items={[
            {
              label: "考勤记录",
              value: attendance.length,
              meta: "已同步课程签到记录",
              icon: <CalendarCheck className="h-4 w-4" />
            },
            {
              label: "正常出勤",
              value: normalAttendance,
              meta: "未标记迟到、请假或旷课",
              icon: <ShieldCheck className="h-4 w-4" />
            },
            {
              label: "迟到",
              value: late,
              meta: "需要关注作息与通勤",
              tone: late ? "red" : "black",
              icon: <AlertTriangle className="h-4 w-4" />
            },
            {
              label: "旷课",
              value: absent,
              meta: absent ? "建议立即联系辅导员" : `${leave} 条请假记录`,
              tone: absent ? "red" : "black",
              icon: <ReceiptText className="h-4 w-4" />
            }
          ]}
        />

        <section className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
          <DataTable
            data={attendance}
            pageSize={8}
            title="绑定学生考勤明细"
            columns={[
              { key: "course", header: "课程", render: (row) => <b>{row.courseName}</b> },
              { key: "time", header: "时间", render: (row) => row.time },
              { key: "place", header: "地点", render: (row) => row.place || "--" },
              { key: "checkIn", header: "签到", render: (row) => row.checkInTime || "--" },
              { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
              { key: "remark", header: "备注", render: (row) => row.remark || "--" }
            ]}
          />
          <section className="nothing-card p-4">
            <div className="mb-3">
              <p className="text-[11px] font-bold text-[#D71920]">异常聚焦</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">需要家长确认</h3>
            </div>
            <div className="grid gap-2">
              {(abnormalRows.length ? abnormalRows.slice(0, 5) : attendance.slice(0, 3)).map((item) => (
                <div key={item.id} className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate text-[13px] text-[#111111]">{item.courseName}</b>
                    <StatusTag value={item.status} />
                  </div>
                  <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">{item.time} / {item.remark || "无备注"}</p>
                </div>
              ))}
            </div>
          </section>
        </section>
      </div>
    );
  }

  if (feature === "schedule") {
    return (
      <div className="grid gap-4">
        <section className="nothing-card p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#D71920]">周课表</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">绑定学生课程安排</h3>
            </div>
            <StatusTag value={`${schedule.length} 门课程`} />
          </div>
          <ScheduleGrid courses={scheduleCourses} compact />
        </section>
        <DataTable
          data={scheduleRows}
          pageSize={8}
          title="课程清单"
          columns={[
            { key: "code", header: "课程代码", render: (row) => <span className="font-mono-num">{row.code}</span> },
            { key: "name", header: "课程", render: (row) => <b>{row.name}</b> },
            { key: "teacher", header: "教师", render: (row) => row.teacher || "--" },
            { key: "credit", header: "学分", render: (row) => row.credit },
            { key: "time", header: "时间", render: (row) => row.time },
            { key: "place", header: "地点", render: (row) => row.place }
          ]}
        />
      </div>
    );
  }

  if (feature === "dorm") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">住宿信息</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">绑定学生住宿概况</h3>
          </div>
          <KeyValueGrid
            rows={[
              ["宿舍位置", student.dorm || "--"],
              ["住宿状态", student.status === "在读" ? "正常住宿" : "需人工核验"],
              ["学生", `${student.name} / ${student.id}`],
              ["院系班级", `${student.department} / ${student.className}`],
              ["紧急联系人", student.guardian || "--"],
              ["联系方式", student.emergency || "--"]
            ]}
          />
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">家长可见范围</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">信息核验说明</h3>
          </div>
          <div className="grid gap-2 text-[12px] leading-5 text-[#6F6F68]">
            <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">家长端仅展示住宿位置和联系人，不开放报修与调宿操作。</div>
            <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">如发现信息不一致，可通过“联系辅导员”发起核验。</div>
          </div>
        </section>
      </div>
    );
  }

  if (feature === "fees") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="nothing-card p-4">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-[#D71920]">缴费账户</p>
              <h3 className="mt-1 text-[17px] font-black text-[#111111]">{student.name} / {student.id}</h3>
              <p className="mt-1 text-[12px] text-[#6F6F68]">支付结果会同步到学生端和财务记录。</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold text-[#6F6F68]">待缴金额</p>
              <div className="font-mono-num text-[32px] font-black leading-none text-[#111111]">{student.feeDue}</div>
            </div>
          </div>
          <div className="grid gap-2">
            {feeItems.length ? (
              feeItems.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
                  <span className="font-bold text-[#111111]">{label}</span>
                  <span className="font-mono-num text-[16px] font-black text-[#111111]">{value} 元</span>
                </div>
              ))
            ) : (
              <div className="rounded-[8px] border border-[#E5E5E0] bg-[#F7F7F5] p-3 text-[13px] font-semibold text-[#111111]">当前无待缴项目。</div>
            )}
          </div>
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">支付确认</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">家长代缴</h3>
          </div>
          <KeyValueGrid
            rows={[
              ["缴费对象", `${student.name} / ${student.id}`],
              ["缴费状态", feeStatus(student)],
              ["支付渠道", "家长端代缴 / 银联 / 微信"],
              ["票据状态", student.feeDue > 0 ? "支付后生成电子票据" : "已归档"]
            ]}
          />
          <Button className="mt-3 w-full" disabled={student.feeDue <= 0} onClick={onPay}>
            <CreditCard className="h-4 w-4" />
            {student.feeDue > 0 ? `支付 ${student.feeDue} 元` : "无需缴费"}
          </Button>
        </section>
      </div>
    );
  }

  if (feature === "contact") {
    return (
      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">辅导员</p>
            <h3 className="mt-1 text-[22px] font-black text-[#111111]">{student.counselor}</h3>
            <p className="mt-1 text-[12px] text-[#6F6F68]">{student.department} / {student.className}</p>
          </div>
          <KeyValueGrid
            rows={[
              ["学生", `${student.name} / ${student.id}`],
              ["响应时段", "工作日 09:00-17:00"],
              ["常见主题", "学业预警 / 考勤说明"],
              ["关联事项", "费用咨询 / 宿舍核验"]
            ]}
          />
        </section>
        <section className="nothing-card p-4">
          <div className="mb-3">
            <p className="text-[11px] font-bold text-[#D71920]">家校沟通</p>
            <h3 className="mt-1 text-[17px] font-black text-[#111111]">发送沟通请求</h3>
          </div>
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            {parentContactTopics.map((topic) => {
              const active = contactTopic === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setContactTopic(topic)}
                  className={[
                    "rounded-[8px] border p-3 text-left text-[13px] font-bold transition hover:border-[#111111] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/20",
                    active ? "border-[#111111] bg-white text-[#111111] shadow-[0_10px_24px_rgba(17,17,17,0.08)]" : "border-[#E5E5E0] bg-[#F7F7F5] text-[#111111]"
                  ].join(" ")}
                >
                  <span className="flex items-center justify-between gap-2">
                    {topic}
                    <StatusTag value={active ? "已选择" : "可选"} />
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mb-3 grid gap-2 sm:grid-cols-3">
            {parentContactChannels.map((channel) => {
              const active = contactChannel === channel;
              return (
                <button
                  key={channel}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setContactChannel(channel)}
                  className={[
                    "rounded-[8px] border px-3 py-2 text-left text-[12px] font-bold transition hover:border-[#111111] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/20",
                    active ? "border-[#111111] bg-white text-[#111111]" : "border-[#E5E5E0] bg-[#F7F7F5] text-[#6F6F68]"
                  ].join(" ")}
                >
                  {channel}
                </button>
              );
            })}
          </div>
          <Textarea
            className="min-h-28"
            value={contactMessage}
            onChange={(event) => setContactMessage(event.target.value)}
            placeholder={`请填写${contactTopic}相关问题，当前沟通方式为${contactChannel}。`}
          />
          <Button className="mt-3" onClick={submitContactRequest}>
            <HeartHandshake className="h-4 w-4" />
            发送沟通请求
          </Button>
        </section>
      </div>
    );
  }

  return null;
}



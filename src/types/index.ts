import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type PageMode = "default" | "loading" | "empty" | "noResult" | "success" | "failure" | "forbidden";

export type StudentStatus = "在读" | "休学" | "退学" | "毕业";
export type ApprovalStatus = "待辅导员审核" | "待院系审核" | "待教务处审核" | "已通过" | "已驳回" | "已撤销" | "已转交";
export type CourseStatus = "正常" | "已满" | "冲突" | "未分配教师" | "停用";
export type GradeAuditStatus = "待审核" | "已通过" | "已退回" | "已发布";
export type AttendanceStatus = "正常" | "迟到" | "请假" | "旷课" | "NORMAL" | "LATE" | "LEAVE" | "ABSENT";

export interface NavItem {
  title: string;
  icon: LucideIcon;
  path?: string;
  children?: Array<{ title: string; path: string }>;
}

export interface Student {
  uuid?: string;
  id: string;
  studentNo?: string;
  name: string;
  gender: "男" | "女" | "其他";
  department: string;
  departmentId?: string;
  major: string;
  majorId?: string;
  className: string;
  classId?: string;
  grade: string;
  entryYear: number;
  status: StudentStatus;
  statusCode?: string;
  phone: string;
  idCard: string;
  counselor: string;
  archiveCompletion: number;
  riskTags: string[];
  updatedAt: string;
  gpa: number;
  credits: number;
  attendanceAlerts: number;
  feeDue: number;
  avatarTone: string;
  nation: string;
  politics: string;
  address: string;
  dorm: string;
  guardian: string;
  emergency: string;
  graduationRisk: string;
  sensitiveMasked?: boolean;
}

export interface Teacher {
  id: string;
  employeeNo: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  departmentId: string;
  department: string;
  isActive: boolean;
  status: "在职" | "停用";
  primaryCourseCount: number;
  counselorClassCount: number;
  adviseeCount: number;
  updatedAt: string;
}

export interface Course {
  id: string;
  code: string;
  courseCode?: string;
  name: string;
  type: "必修" | "选修" | "实践";
  courseType?: "REQUIRED" | "ELECTIVE" | "PRACTICE";
  credit: number;
  hours: number;
  teacherId?: string | null;
  teacher: string;
  time: string;
  place: string;
  capacity: number;
  selected: number;
  selectedCount?: number;
  scheduleCount?: number;
  periodCount?: number;
  status: CourseStatus;
  statusCode?: "NORMAL" | "FULL" | "CONFLICT" | "UNASSIGNED_TEACHER" | "DISABLED";
  department?: string;
  departmentId?: string | null;
  major?: string;
  majorId?: string | null;
  term?: string;
  termId?: string | null;
  conflictReason?: string;
  canDrop: boolean;
  schedules?: CourseScheduleInfo[];
  classes?: Array<{ id: string; code?: string; name: string }>;
  classIds?: string[];
}

export interface CourseScheduleInfo {
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  place: string;
  weekPattern?: string | null;
  weekStart?: number | null;
  weekEnd?: number | null;
}

export interface GradeWeightConfig {
  regular: number;
  midterm: number;
  final: number;
  experiment: number;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
  regular: number;
  midterm: number;
  final: number;
  experiment: number;
  note: string;
}

export interface AttendanceRecord {
  id: string;
  sessionId?: string;
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
  teacher: string;
  time: string;
  sessionStartAt?: string;
  sessionEndAt?: string;
  place: string;
  expected: number;
  present: number;
  leave: number;
  late: number;
  absent: number;
  method: string;
  status: AttendanceStatus;
  checkInTime: string;
  remark: string;
}

export interface ApprovalRecord {
  id: string;
  studentId: string;
  studentName: string;
  type: string;
  from: string;
  to: string;
  node: string;
  status: ApprovalStatus;
  appliedAt: string;
  reason: string;
  attachments: string[];
  timeline: Array<{ node: string; actor: string; time: string; result: string }>;
}

export interface Notice {
  id: string;
  title: string;
  scope: string;
  priority: "普通" | "重要" | "紧急";
  publishedAt: string;
}

export interface PermissionNode {
  id: string;
  label: string;
  highRisk?: boolean;
  children?: PermissionNode[];
}

export interface Role {
  id: string;
  name: string;
  scope: string;
  description: string;
  permissions: string[];
}

export interface Column<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
}

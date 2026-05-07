import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Home,
  Landmark,
  Settings,
  ShieldCheck,
  Users
} from "lucide-react";
import type {
  ApprovalRecord,
  AttendanceRecord,
  Course,
  GradeRecord,
  NavItem,
  Notice,
  PermissionNode,
  Role,
  Student
} from "@/types";

type OrgUnit = {
  department: string;
  major: string;
  className: string;
  counselor: string;
};

const orgUnits: OrgUnit[] = [
  { department: "英语学院", major: "英语", className: "英语2023级1班", counselor: "陆承泽" },
  { department: "翻译学院", major: "翻译", className: "翻译2023级1班", counselor: "叶思涵" },
  { department: "商务英语学院", major: "商务英语", className: "商务英语2023级1班", counselor: "江明远" },
  { department: "法语学院", major: "法语", className: "法语2023级1班", counselor: "宋清妍" },
  { department: "德语学院", major: "德语", className: "德语2023级1班", counselor: "周砚秋" },
  { department: "日语学院", major: "日语", className: "日语2023级1班", counselor: "许嘉言" },
  { department: "西方语言文化学院", major: "西班牙语", className: "西班牙语2023级1班", counselor: "顾明川" },
  { department: "东方语言文化学院", major: "阿拉伯语", className: "阿拉伯语2023级1班", counselor: "方若宁" },
  { department: "新闻传播学院", major: "网络与新媒体", className: "网络与新媒体2023级1班", counselor: "邵文澜" },
  { department: "国际工商管理学院", major: "电子商务", className: "电子商务2023级1班", counselor: "蔡书宁" }
];

const studentNames = [
  "林昱辰", "许知遥", "沈清越", "周砚宁", "罗景行", "程舒然", "韩予澄", "唐语笙", "何嘉砚", "江以宁",
  "宋亦然", "梁夏宁", "魏承安", "叶听澜", "余思齐", "方若棠", "杜明珩", "谢云栖", "田嘉禾", "邵予安",
  "邹景澈", "白书意", "黎沐辰", "夏知微", "曹闻舟", "顾南星", "孟其琛", "陆芷晴", "熊怀瑾", "钟语乔",
  "贺云舟", "任舒白", "乔明煦", "崔星禾", "段清扬", "汤若瑜", "姜景予", "薛知衍", "赖时雨", "彭安澜",
  "秦牧遥", "梅以恒", "石若初", "莫听雪", "尹书衡", "吕清浅", "陶予墨", "金遥岑", "戴云舒", "施知衡"
] as const;

const guardianNames = [
  "林文斌", "许雅琴", "沈国宁", "周瑞芳", "罗志远", "程晓岚", "韩建川", "唐慧敏", "何远航", "江秋月",
  "宋柏成", "梁静宜", "魏立诚", "叶明珠", "余广川", "方淑仪", "杜启明", "谢婉清", "田志恒", "邵丽君",
  "邹承志", "白秀岚", "黎建安", "夏美琳", "曹德润", "顾秋华", "孟维新", "陆慧娟", "熊志远", "钟兰馨",
  "贺守诚", "任嘉敏", "乔远明", "崔雪梅", "段文博", "汤静秋", "姜立言", "薛雅文", "赖志林", "彭秀琴",
  "秦德安", "梅淑兰", "石远洲", "莫婉仪", "尹建华", "吕芳宁", "陶秉文", "金秋雯", "戴启航", "施雅容"
] as const;

const studentProfiles = Array.from({ length: 50 }, (_, index) => {
  const order = index + 1;
  const status: Student["status"] =
    index % 25 === 18 ? "退学" : index % 12 === 7 ? "毕业" : index % 16 === 3 ? "休学" : "在读";
  const gender: Student["gender"] = index % 2 === 0 ? "男" : "女";
  const lowGpa = index % 13 === 1 || index % 17 === 8;
  const gpa = status === "毕业" ? 3.35 + (index % 5) * 0.08 : lowGpa ? 2.25 + (index % 3) * 0.08 : 2.72 + ((index * 11) % 120) / 100;
  const credits = status === "毕业" ? 128 + (index % 8) : lowGpa ? 96 + (index % 16) : 112 + ((index * 7) % 24);
  return {
    id: `2023${String(order).padStart(4, "0")}`,
    name: studentNames[index],
    gender,
    unit: orgUnits[index % orgUnits.length],
    gpa: Number(gpa.toFixed(2)),
    credits,
    status,
    feeDue: index % 10 === 4 ? 1200 : index % 15 === 8 ? 6800 : 0,
    attendanceAlerts: index % 9 === 5 ? 4 + (index % 3) : index % 7 === 2 ? 1 : 0,
    guardian: guardianNames[index]
  };
});

const courseProfiles = [
  { code: "SISU-ENG-2301", name: "综合英语 II", type: "必修", credit: 4, hours: 64, teacher: "陆承泽", unit: orgUnits[0], time: "周一 1-2节", place: "歌乐山校区第一教学楼301" },
  { code: "SISU-TRN-2301", name: "交替传译基础", type: "实践", credit: 2, hours: 32, teacher: "叶思涵", unit: orgUnits[1], time: "周三 3-4节", place: "歌乐山校区同声传译实验室204" },
  { code: "SISU-BE-2301", name: "商务英语阅读与写作", type: "必修", credit: 4, hours: 64, teacher: "江明远", unit: orgUnits[2], time: "周二 1-2节", place: "歌乐山校区第二教学楼302" },
  { code: "SISU-FRA-2301", name: "基础法语 II", type: "必修", credit: 4, hours: 64, teacher: "宋清妍", unit: orgUnits[3], time: "周一 3-4节", place: "歌乐山校区第一教学楼401" },
  { code: "SISU-GER-2301", name: "基础德语 II", type: "必修", credit: 4, hours: 64, teacher: "周砚秋", unit: orgUnits[4], time: "周四 1-2节", place: "歌乐山校区第一教学楼403" },
  { code: "SISU-JPN-2301", name: "基础日语 II", type: "必修", credit: 4, hours: 64, teacher: "许嘉言", unit: orgUnits[5], time: "周二 5-6节", place: "歌乐山校区第二教学楼402" },
  { code: "SISU-SPN-2301", name: "基础西班牙语 II", type: "必修", credit: 4, hours: 64, teacher: "顾明川", unit: orgUnits[6], time: "周五 3-4节", place: "歌乐山校区第三教学楼301" },
  { code: "SISU-ARA-2301", name: "基础阿拉伯语 II", type: "必修", credit: 4, hours: 64, teacher: "方若宁", unit: orgUnits[7], time: "周四 7-8节", place: "歌乐山校区第三教学楼303" },
  { code: "SISU-NWM-2301", name: "融媒体内容生产", type: "实践", credit: 3, hours: 48, teacher: "邵文澜", unit: orgUnits[8], time: "周五 1-2节", place: "歌乐山校区融媒体实验室206" },
  { code: "SISU-ECOM-2301", name: "跨境电子商务运营", type: "必修", credit: 3, hours: 48, teacher: "蔡书宁", unit: orgUnits[9], time: "周五 3-4节", place: "歌乐山校区商务实训室408" },
  { code: "SISU-GEN-2301", name: "跨文化传播导论", type: "选修", credit: 2, hours: 32, teacher: "邵文澜", unit: orgUnits[0], time: "周三 7-8节", place: "歌乐山校区国际报告厅", classNames: ["英语2023级1班", "翻译2023级1班", "商务英语2023级1班", "网络与新媒体2023级1班"] }
] as const;

export const navItems: NavItem[] = [
  { title: "首页工作台", icon: Home, path: "/dashboard" },
  {
    title: "学生管理",
    icon: Users,
    children: [
      { title: "学生档案", path: "/students" },
      { title: "学籍异动", path: "/student-changes" },
      { title: "班级管理", path: "/preview/classes" },
      { title: "院系专业管理", path: "/preview/departments" }
    ]
  },
  {
    title: "教学管理",
    icon: BookOpen,
    children: [
      { title: "教师管理", path: "/teachers" },
      { title: "课程管理", path: "/courses" },
      { title: "选课管理", path: "/course-selection" },
      { title: "课表管理", path: "/preview/schedules" }
    ]
  },
  {
    title: "成绩考勤",
    icon: ClipboardCheck,
    children: [
      { title: "成绩录入", path: "/grades/input" },
      { title: "成绩审核", path: "/grades/audit" },
      { title: "成绩查询", path: "/preview/grade-query" },
      { title: "考勤管理", path: "/attendance" }
    ]
  },
  {
    title: "日常管理",
    icon: CalendarDays,
    children: [
      { title: "奖惩管理", path: "/preview/rewards" },
      { title: "宿舍管理", path: "/preview/dorms" },
      { title: "费用管理", path: "/preview/fees" },
      { title: "实习实践", path: "/preview/internships" }
    ]
  },
  { title: "通知公告", icon: Bell, path: "/preview/notices" },
  { title: "数据分析", icon: BarChart3, path: "/analytics" },
  { title: "毕业离校", icon: GraduationCap, path: "/graduation" },
  {
    title: "系统管理",
    icon: Settings,
    children: [
      { title: "用户管理", path: "/users" },
      { title: "角色权限", path: "/permissions" },
      { title: "数据维护", path: "/preview/maintenance" },
      { title: "操作日志", path: "/preview/logs" }
    ]
  }
];

function idCard(index: number) {
  return `DEMO-ID-${String(index + 1).padStart(4, "0")}`;
}

function dormInfo(index: number) {
  const building = index < 28 ? "兰苑" : "松苑";
  const localIndex = index % 28;
  const floor = building === "兰苑" ? 3 : 4;
  const roomNo = `${floor}${String(Math.floor(localIndex / 4) + 1).padStart(2, "0")}`;
  const bedNo = (localIndex % 4) + 1;
  return `${building}-${roomNo}-${bedNo}床`;
}

function riskTags(profile: (typeof studentProfiles)[number]) {
  return [
    profile.feeDue > 0 ? "欠费" : "",
    profile.attendanceAlerts > 3 ? "考勤异常" : "",
    profile.gpa < 2.5 ? "GPA 预警" : "",
    profile.status === "休学" ? "休学跟进" : ""
  ].filter(Boolean);
}

export const students: Student[] = studentProfiles.map((profile, index) => ({
  id: profile.id,
  name: profile.name,
  gender: profile.gender,
  department: profile.unit.department,
  major: profile.unit.major,
  className: profile.unit.className,
  grade: "2023级",
  entryYear: 2023,
  status: profile.status,
  phone: `100${String(index + 1).padStart(8, "0")}`,
  idCard: idCard(index),
  counselor: profile.unit.counselor,
  archiveCompletion: profile.feeDue > 0 || profile.attendanceAlerts > 3 ? 82 : 96,
  riskTags: riskTags(profile),
  updatedAt: `2026-04-${String((index % 30) + 1).padStart(2, "0")} 09:30`,
  gpa: profile.gpa,
  credits: profile.credits,
  attendanceAlerts: profile.attendanceAlerts,
  feeDue: profile.feeDue,
  avatarTone: ["#111111", "#D71920", "#3B6C5A", "#8A5A44"][index % 4],
  nation: "未采集",
  politics: ["共青团员", "群众", "未采集"][index % 3],
  address: `重庆市沙坪坝区壮志路33号四川外国语大学 ${profile.unit.className}`,
  dorm: dormInfo(index),
  guardian: profile.guardian,
  emergency: `101${String(index + 1).padStart(8, "0")}`,
  graduationRisk: profile.feeDue > 0 ? "欠费未清" : profile.gpa < 2.5 ? "GPA 预警" : "正常"
}));

function studentsForCourse(profile: (typeof courseProfiles)[number]) {
  const classNames: readonly string[] = "classNames" in profile ? profile.classNames : [profile.unit.className];
  return students.filter((student) => classNames.includes(student.className));
}

export const courses: Course[] = courseProfiles.map((profile, index) => {
  const selected = studentsForCourse(profile).filter((student) => student.status !== "退学").length;
  const status: Course["status"] = selected >= 30 ? "已满" : "正常";
  const classNames = "classNames" in profile ? profile.classNames : [profile.unit.className];
  return {
    id: `course-${index + 1}`,
    code: profile.code,
    name: profile.name,
    type: profile.type,
    credit: profile.credit,
    hours: profile.hours,
    teacher: profile.teacher,
    time: profile.time,
    place: profile.place,
    capacity: 30,
    selected,
    status,
    department: profile.unit.department,
    major: profile.unit.major,
    term: "2025-2026 学年第二学期",
    canDrop: profile.type !== "必修",
    classes: classNames.map((name, classIndex) => ({ id: `${profile.code}-${classIndex + 1}`, name })),
    classIds: classNames.map((name) => name)
  };
});

export const gradeRecords: GradeRecord[] = courses.flatMap((course, courseIndex) =>
  studentsForCourse(courseProfiles[courseIndex]).map((student, studentIndex) => {
    const regular = 72 + ((courseIndex + studentIndex) * 5) % 20;
    const midterm = 70 + ((courseIndex + studentIndex) * 7) % 20;
    const final = student.gpa < 2.5 ? 55 : 74 + ((courseIndex + studentIndex) * 3) % 18;
    return {
      id: `grade-${courseIndex + 1}-${student.id}`,
      studentId: student.id,
      studentName: student.name,
      className: student.className,
      courseName: course.name,
      regular,
      midterm,
      final,
      experiment: 80 + ((courseIndex + studentIndex) * 2) % 15,
      note: final < 60 ? "需关注补考安排" : ""
    };
  })
);

export const attendanceRecords: AttendanceRecord[] = courses.map((course, index) => {
  const expected = Math.max(studentsForCourse(courseProfiles[index]).length, 1);
  const absent = index % 5 === 0 ? 1 : 0;
  const late = index % 3 === 0 ? 1 : 0;
  const leave = index % 4 === 0 ? 1 : 0;
  return {
    id: `att-${index + 1}`,
    studentId: studentsForCourse(courseProfiles[index])[0]?.id ?? students[0].id,
    studentName: studentsForCourse(courseProfiles[index])[0]?.name ?? students[0].name,
    className: studentsForCourse(courseProfiles[index])[0]?.className ?? students[0].className,
    courseName: course.name,
    teacher: course.teacher,
    time: course.time,
    place: course.place,
    expected,
    present: Math.max(expected - absent - late - leave, 0),
    leave,
    late,
    absent,
    method: ["二维码签到", "教师点名", "定位签到"][index % 3],
    status: absent > 0 ? "旷课" : late > 0 ? "迟到" : leave > 0 ? "请假" : "正常",
    checkInTime: `08:${String(3 + index * 4).padStart(2, "0")}`,
    remark: absent > 0 ? "未签到，需辅导员复核" : late > 0 ? "迟到超过 10 分钟" : ""
  };
});

export const approvals: ApprovalRecord[] = [
  {
    id: "YD2026040001",
    studentId: "20230001",
    studentName: "林昱辰",
    type: "转专业",
    from: "英语学院/英语/英语2023级1班",
    to: "翻译学院/翻译/翻译2023级1班",
    node: "院系审核",
    status: "待院系审核",
    appliedAt: "2026-04-11 14:00",
    reason: "学生申请从英语转入翻译，培养方向与川外外语类专业体系一致。",
    attachments: ["申请书.pdf", "家长知情书.pdf"],
    timeline: [
      { node: "学生提交", actor: "林昱辰", time: "2026-04-11 14:00", result: "已提交" },
      { node: "辅导员审核", actor: "陆承泽", time: "2026-04-12 09:20", result: "通过" },
      { node: "院系审核", actor: "程思源", time: "2026-04-12 15:30", result: "待处理" }
    ]
  },
  {
    id: "YD2026040002",
    studentId: "20230004",
    studentName: "周砚宁",
    type: "复学",
    from: "法语学院/法语/法语2023级1班",
    to: "法语学院/法语/法语2023级1班",
    node: "教务处审核",
    status: "已通过",
    appliedAt: "2026-04-12 14:00",
    reason: "休学期满申请复学，班级与专业保持一致。",
    attachments: ["复学申请书.pdf", "医院证明.pdf"],
    timeline: [
      { node: "学生提交", actor: "周砚宁", time: "2026-04-12 14:00", result: "已提交" },
      { node: "辅导员审核", actor: "宋清妍", time: "2026-04-13 10:10", result: "通过" },
      { node: "教务处审核", actor: "林知夏", time: "2026-04-14 16:00", result: "通过" }
    ]
  }
];

export const notices: Notice[] = [
  { id: "notice-1", title: "2026 春季学期选课开放通知", scope: "全校", priority: "重要", publishedAt: "2026-04-01 08:30" },
  { id: "notice-2", title: "成绩审核材料提交提醒", scope: "教师", priority: "普通", publishedAt: "2026-04-05 08:30" },
  { id: "notice-3", title: "毕业资格复核安排", scope: "毕业生", priority: "紧急", publishedAt: "2026-04-12 08:30" }
];

export const permissionTree: PermissionNode[] = [
  {
    id: "menu",
    label: "菜单权限",
    children: [
      { id: "menu.dashboard", label: "首页工作台" },
      { id: "menu.students", label: "学生管理" },
      { id: "menu.academic", label: "教学管理" },
      { id: "menu.grades", label: "成绩考勤" },
      { id: "menu.analytics", label: "数据分析" }
    ]
  },
  {
    id: "data",
    label: "数据权限",
    children: [
      { id: "data.all", label: "全校数据", highRisk: true },
      { id: "data.department", label: "本院系数据" },
      { id: "data.class", label: "任课班级数据" }
    ]
  },
  {
    id: "field",
    label: "字段权限",
    children: [
      { id: "field.idcard", label: "身份证号查看", highRisk: true },
      { id: "field.phone", label: "手机号查看" },
      { id: "field.address", label: "家庭住址查看", highRisk: true }
    ]
  },
  {
    id: "approval",
    label: "审批权限",
    children: [
      { id: "approval.student_change", label: "学籍异动审批" },
      { id: "approval.grade_publish", label: "成绩发布", highRisk: true },
      { id: "approval.graduation", label: "毕业资格确认", highRisk: true }
    ]
  },
  {
    id: "export",
    label: "导出权限",
    children: [
      { id: "export.students", label: "导出学生档案", highRisk: true },
      { id: "export.grades", label: "导出成绩明细" },
      { id: "export.audit", label: "导出操作日志", highRisk: true }
    ]
  }
];

export const roles: Role[] = [
  {
    id: "super",
    name: "超级管理员",
    scope: "全校数据",
    description: "拥有全部模块、审批、字段和导出权限。",
    permissions: permissionTree.flatMap((node) => [node.id, ...(node.children ?? []).map((child) => child.id)])
  },
  {
    id: "department",
    name: "院系管理员",
    scope: "本院系",
    description: "管理本院系学生、课程、成绩审核和部分审批。",
    permissions: ["menu.dashboard", "menu.students", "menu.academic", "menu.grades", "data.department", "approval.student_change"]
  },
  {
    id: "teacher",
    name: "教师",
    scope: "任课班级",
    description: "维护任课课程、成绩录入与考勤数据。",
    permissions: ["menu.dashboard", "menu.grades", "data.class", "field.phone"]
  },
  {
    id: "counselor",
    name: "辅导员",
    scope: "所带班级",
    description: "查看学生风险、审批异动、处理日常管理。",
    permissions: ["menu.dashboard", "menu.students", "data.class", "field.phone", "approval.student_change"]
  },
  { id: "student", name: "学生", scope: "本人数据", description: "查看本人档案、课表、成绩和通知。", permissions: ["menu.dashboard"] },
  { id: "parent", name: "家长", scope: "绑定学生", description: "查看绑定学生的成绩、考勤和费用。", permissions: ["menu.dashboard"] }
];

export const departmentStats = Array.from(new Set(orgUnits.map((unit) => unit.department))).map((department) => {
  const scoped = students.filter((student) => student.department === department);
  return {
    name: department,
    students: scoped.length,
    active: scoped.filter((student) => student.status === "在读").length,
    abnormal: scoped.filter((student) => student.riskTags.length > 0).length
  };
});

export const statusStats = ["在读", "休学", "退学", "毕业"].map((name) => ({
  name,
  value: students.filter((student) => student.status === name).length
}));

export const attendanceTrend = ["周一", "周二", "周三", "周四", "周五", "周六"].map((day, index) => ({
  day,
  late: attendanceRecords.filter((_, rowIndex) => rowIndex % 6 === index && attendanceRecords[rowIndex].late > 0).length,
  absent: attendanceRecords.filter((_, rowIndex) => rowIndex % 6 === index && attendanceRecords[rowIndex].absent > 0).length,
  leave: attendanceRecords.filter((_, rowIndex) => rowIndex % 6 === index && attendanceRecords[rowIndex].leave > 0).length
}));

export const scoreDistribution = [
  { range: "90+", value: gradeRecords.filter((record) => record.final >= 90).length },
  { range: "80-89", value: gradeRecords.filter((record) => record.final >= 80 && record.final < 90).length },
  { range: "70-79", value: gradeRecords.filter((record) => record.final >= 70 && record.final < 80).length },
  { range: "60-69", value: gradeRecords.filter((record) => record.final >= 60 && record.final < 70).length },
  { range: "<60", value: gradeRecords.filter((record) => record.final < 60).length }
];

export const analyticsSeries = ["9月", "10月", "11月", "12月", "1月", "2月", "3月", "4月"].map((month, index) => ({
  month,
  gpa: Number((3.08 + index * 0.03).toFixed(2)),
  attendance: 91 + index * 0.5,
  graduation: 84 + index * 1.1,
  employment: 72 + index * 2.2
}));

export const heatmap = departmentStats.flatMap((department, row) =>
  ["学分", "成绩", "考勤", "费用", "住宿", "就业"].map((type, col) => ({
    department: department.name,
    type,
    value: 20 + ((row + 2) * (col + 3)) % 64
  }))
);

export const graduationChecks = students.map((student, index) => ({
  id: student.id,
  name: student.name,
  department: student.department,
  major: student.major,
  className: student.className,
  credit: student.credits >= 120,
  required: true,
  gpa: student.gpa >= 2.5,
  punishment: student.id !== "20230009",
  fee: student.feeDue === 0,
  dorm: student.status === "毕业",
  library: true,
  internship: student.id !== "20230006",
  employment: student.status === "毕业",
  status: student.credits < 120 || student.feeDue > 0 || student.gpa < 2.5 ? "异常" : index % 5 === 0 ? "待复核" : "符合"
}));

export const classRiskRank = orgUnits.map((unit) => ({
  name: unit.className,
  risk: students.filter((student) => student.className === unit.className && student.riskTags.length > 0).length,
  counselor: unit.counselor
}));

export const systemModules = [
  { name: "学生档案主库", owner: "教务处", health: 99.2, icon: Landmark },
  { name: "权限策略中心", owner: "信息办", health: 97.8, icon: ShieldCheck }
];

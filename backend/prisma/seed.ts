import 'dotenv/config';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import {
  ApprovalStatus,
  AttendanceStatus,
  CourseStatus,
  CourseType,
  DataScopeType,
  EnrollmentStatus,
  Gender,
  GradeAuditStatus,
  GraduationReviewStatus,
  NotificationPriority,
  NotificationStatus,
  PrismaClient,
  StudentStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

const roleDefs = [
  ['SUPER_ADMIN', '超级管理员', DataScopeType.ALL],
  ['ACADEMIC_ADMIN', '教务管理员', DataScopeType.ACADEMIC_ALL],
  ['COLLEGE_ADMIN', '院系管理员', DataScopeType.DEPARTMENT],
  ['TEACHER', '教师', DataScopeType.TEACHER_SELF],
  ['COUNSELOR', '辅导员', DataScopeType.CLASS],
  ['STUDENT', '学生', DataScopeType.STUDENT_SELF],
  ['PARENT', '家长', DataScopeType.PARENT_BOUND],
] as const;

type RoleCode = (typeof roleDefs)[number][0];

type StudentSeed = {
  studentNo: string;
  name: string;
  gender: Gender;
  classCode: string;
  phone: string;
  guardian: string;
  emergency: string;
  gpa: number;
  credits: number;
  status: StudentStatus;
  feeDue?: number;
  attendanceAlerts?: number;
};

const permissionDefs = [
  ['auth.me', 'auth', 'read', '查看当前用户', 0],
  ['users.read', 'users', 'read', '查看用户', 1],
  ['users.create', 'users', 'create', '新增用户', 2],
  ['users.update', 'users', 'update', '修改用户', 2],
  ['roles.read', 'roles', 'read', '查看角色', 1],
  ['roles.create', 'roles', 'create', '新增角色', 2],
  ['roles.update', 'roles', 'update', '修改角色', 2],
  ['roles.permissions.update', 'roles', 'update', '修改角色权限', 3],
  ['roles.permissions.preview', 'roles', 'read', '预览角色权限', 1],
  ['permissions.read', 'permissions', 'read', '查看权限', 1],
  ['audit_logs.read', 'audit_logs', 'read', '查看审计日志', 2],
  ['students.read', 'students', 'read', '查看学生', 0],
  ['students.create', 'students', 'create', '新增学生', 2],
  ['students.update', 'students', 'update', '修改学生', 2],
  ['students.delete', 'students', 'delete', '删除学生', 3],
  ['students.sensitive.read', 'students', 'read_sensitive', '查看敏感字段', 3],
  ['courses.read', 'courses', 'read', '查看课程', 0],
  ['courses.manage', 'courses', 'manage', '管理课程', 2],
  ['course_selection.manage', 'course_selection', 'manage', '管理选退课', 2],
  ['grades.input', 'grades', 'input', '录入成绩', 2],
  ['grades.audit', 'grades', 'audit', '审核成绩', 3],
  ['grades.publish', 'grades', 'publish', '发布成绩', 3],
  ['attendance.manage', 'attendance', 'manage', '管理考勤', 2],
  ['notifications.read', 'notifications', 'read', '查看通知公告', 0],
  ['notifications.publish', 'notifications', 'publish', '发布通知公告', 2],
  ['notifications.push', 'notifications', 'push', '推送通知公告', 2],
  ['notifications.export', 'notifications', 'export', '导出阅读记录', 3],
  ['academic_changes.audit', 'academic_changes', 'audit', '审批学籍异动', 3],
  ['graduation.review', 'graduation', 'review', '毕业审核', 3],
  ['analytics.read', 'analytics', 'read', '查看分析', 1],
  ['files.download', 'files', 'download', '下载文件', 2],
  ['exports.create', 'exports', 'create', '导出数据', 3],
] as const;

const departmentSeeds = [
  {
    code: 'SISU-ENG',
    name: '英语学院',
    shortName: '英语学院',
    majors: [
      { code: 'SISU-ENG-MAJOR', name: '英语' },
    ],
  },
  {
    code: 'SISU-TRANS',
    name: '翻译学院',
    shortName: '翻译学院',
    majors: [
      { code: 'SISU-TRN', name: '翻译' },
    ],
  },
  {
    code: 'SISU-BE',
    name: '商务英语学院',
    shortName: '商英学院',
    majors: [
      { code: 'SISU-BE-MAJOR', name: '商务英语' },
    ],
  },
  {
    code: 'SISU-FRENCH',
    name: '法语学院',
    shortName: '法语学院',
    majors: [
      { code: 'SISU-FRA', name: '法语' },
    ],
  },
  {
    code: 'SISU-GERMAN',
    name: '德语学院',
    shortName: '德语学院',
    majors: [
      { code: 'SISU-GER', name: '德语' },
    ],
  },
  {
    code: 'SISU-JAPANESE',
    name: '日语学院',
    shortName: '日语学院',
    majors: [
      { code: 'SISU-JPN', name: '日语' },
    ],
  },
  {
    code: 'SISU-WEST',
    name: '西方语言文化学院',
    shortName: '西语学院',
    majors: [
      { code: 'SISU-SPN', name: '西班牙语' },
      { code: 'SISU-POR', name: '葡萄牙语' },
    ],
  },
  {
    code: 'SISU-EAST',
    name: '东方语言文化学院',
    shortName: '东语学院',
    majors: [
      { code: 'SISU-ARA', name: '阿拉伯语' },
      { code: 'SISU-VIE', name: '越南语' },
    ],
  },
  {
    code: 'SISU-MEDIA',
    name: '新闻传播学院',
    shortName: '新传学院',
    majors: [
      { code: 'SISU-NWM', name: '网络与新媒体' },
    ],
  },
  {
    code: 'SISU-BUS',
    name: '国际工商管理学院',
    shortName: '管院',
    majors: [
      { code: 'SISU-ECOM', name: '电子商务' },
    ],
  },
] as const;

const teacherSeeds = [
  {
    employeeNo: 'T2026001',
    name: '陆承泽',
    departmentCode: 'SISU-ENG',
    email: 'teacher@school.edu',
    phone: '10020000001',
    title: '教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026002',
    name: '叶思涵',
    departmentCode: 'SISU-TRANS',
    email: 'counselor@school.edu',
    phone: '10020000002',
    title: '讲师',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026003',
    name: '江明远',
    departmentCode: 'SISU-BE',
    email: 'teacher03@school.edu',
    phone: '10020000003',
    title: '副教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026004',
    name: '宋清妍',
    departmentCode: 'SISU-FRENCH',
    email: 'teacher04@school.edu',
    phone: '10020000004',
    title: '讲师',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026005',
    name: '周砚秋',
    departmentCode: 'SISU-GERMAN',
    email: 'teacher05@school.edu',
    phone: '10020000005',
    title: '教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026006',
    name: '许嘉言',
    departmentCode: 'SISU-JAPANESE',
    email: 'teacher06@school.edu',
    phone: '10020000006',
    title: '副教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026007',
    name: '顾明川',
    departmentCode: 'SISU-WEST',
    email: 'teacher07@school.edu',
    phone: '10020000007',
    title: '副教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026008',
    name: '方若宁',
    departmentCode: 'SISU-EAST',
    email: 'teacher08@school.edu',
    phone: '10020000008',
    title: '讲师',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026009',
    name: '邵文澜',
    departmentCode: 'SISU-MEDIA',
    email: 'teacher09@school.edu',
    phone: '10020000009',
    title: '副教授',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
  {
    employeeNo: 'T2026010',
    name: '蔡书宁',
    departmentCode: 'SISU-BUS',
    email: 'teacher10@school.edu',
    phone: '10020000010',
    title: '讲师',
    roleCodes: ['TEACHER', 'COUNSELOR'] as RoleCode[],
  },
] as const;

const classSeeds = [
  {
    code: 'C2023-ENG-01',
    name: '英语2023级1班',
    majorCode: 'SISU-ENG-MAJOR',
    entryYear: 2023,
    counselorNo: 'T2026001',
  },
  {
    code: 'C2023-TRN-01',
    name: '翻译2023级1班',
    majorCode: 'SISU-TRN',
    entryYear: 2023,
    counselorNo: 'T2026002',
  },
  {
    code: 'C2023-BE-01',
    name: '商务英语2023级1班',
    majorCode: 'SISU-BE-MAJOR',
    entryYear: 2023,
    counselorNo: 'T2026003',
  },
  {
    code: 'C2023-FRA-01',
    name: '法语2023级1班',
    majorCode: 'SISU-FRA',
    entryYear: 2023,
    counselorNo: 'T2026004',
  },
  {
    code: 'C2023-GER-01',
    name: '德语2023级1班',
    majorCode: 'SISU-GER',
    entryYear: 2023,
    counselorNo: 'T2026005',
  },
  {
    code: 'C2023-JPN-01',
    name: '日语2023级1班',
    majorCode: 'SISU-JPN',
    entryYear: 2023,
    counselorNo: 'T2026006',
  },
  {
    code: 'C2023-SPN-01',
    name: '西班牙语2023级1班',
    majorCode: 'SISU-SPN',
    entryYear: 2023,
    counselorNo: 'T2026007',
  },
  {
    code: 'C2023-ARA-01',
    name: '阿拉伯语2023级1班',
    majorCode: 'SISU-ARA',
    entryYear: 2023,
    counselorNo: 'T2026008',
  },
  {
    code: 'C2023-NWM-01',
    name: '网络与新媒体2023级1班',
    majorCode: 'SISU-NWM',
    entryYear: 2023,
    counselorNo: 'T2026009',
  },
  {
    code: 'C2023-ECOM-01',
    name: '电子商务2023级1班',
    majorCode: 'SISU-ECOM',
    entryYear: 2023,
    counselorNo: 'T2026010',
  },
] as const;

const studentNames = [
  '林昱辰',
  '许知遥',
  '沈清越',
  '周砚宁',
  '罗景行',
  '程舒然',
  '韩予澄',
  '唐语笙',
  '何嘉砚',
  '江以宁',
  '宋亦然',
  '梁夏宁',
  '魏承安',
  '叶听澜',
  '余思齐',
  '方若棠',
  '杜明珩',
  '谢云栖',
  '田嘉禾',
  '邵予安',
  '邹景澈',
  '白书意',
  '黎沐辰',
  '夏知微',
  '曹闻舟',
  '顾南星',
  '孟其琛',
  '陆芷晴',
  '熊怀瑾',
  '钟语乔',
  '贺云舟',
  '任舒白',
  '乔明煦',
  '崔星禾',
  '段清扬',
  '汤若瑜',
  '姜景予',
  '薛知衍',
  '赖时雨',
  '彭安澜',
  '秦牧遥',
  '梅以恒',
  '石若初',
  '莫听雪',
  '尹书衡',
  '吕清浅',
  '陶予墨',
  '金遥岑',
  '戴云舒',
  '施知衡',
] as const;

const guardianNames = [
  '林文斌',
  '许雅琴',
  '沈国宁',
  '周瑞芳',
  '罗志远',
  '程晓岚',
  '韩建川',
  '唐慧敏',
  '何远航',
  '江秋月',
  '宋柏成',
  '梁静宜',
  '魏立诚',
  '叶明珠',
  '余广川',
  '方淑仪',
  '杜启明',
  '谢婉清',
  '田志恒',
  '邵丽君',
  '邹承志',
  '白秀岚',
  '黎建安',
  '夏美琳',
  '曹德润',
  '顾秋华',
  '孟维新',
  '陆慧娟',
  '熊志远',
  '钟兰馨',
  '贺守诚',
  '任嘉敏',
  '乔远明',
  '崔雪梅',
  '段文博',
  '汤静秋',
  '姜立言',
  '薛雅文',
  '赖志林',
  '彭秀琴',
  '秦德安',
  '梅淑兰',
  '石远洲',
  '莫婉仪',
  '尹建华',
  '吕芳宁',
  '陶秉文',
  '金秋雯',
  '戴启航',
  '施雅容',
] as const;

const studentClassCodes = classSeeds.map((item) => item.code);
const DEMO_NORMAL_STUDENT_NO = '20230001';
const DEMO_CHANGE_STUDENT_NO = '20230004';
const DEMO_ATTENDANCE_STUDENT_NO = '20230006';
const DEMO_FEE_STUDENT_NO = '20230009';

const demoStudentOverrides: Record<string, Partial<StudentSeed>> = {
  [DEMO_NORMAL_STUDENT_NO]: {
    gpa: 3.72,
    credits: 126,
    feeDue: 0,
    attendanceAlerts: 0,
    status: StudentStatus.ENROLLED,
  },
  [DEMO_CHANGE_STUDENT_NO]: {
    gpa: 3.08,
    credits: 116,
    feeDue: 0,
    attendanceAlerts: 0,
    status: StudentStatus.SUSPENDED,
  },
  [DEMO_ATTENDANCE_STUDENT_NO]: {
    gpa: 3.21,
    credits: 122,
    feeDue: 0,
    attendanceAlerts: 6,
    status: StudentStatus.ENROLLED,
  },
  [DEMO_FEE_STUDENT_NO]: {
    gpa: 2.32,
    credits: 106,
    feeDue: 8000,
    attendanceAlerts: 1,
    status: StudentStatus.ENROLLED,
  },
};

const studentSeeds: StudentSeed[] = Array.from({ length: 50 }, (_, index) => {
  const order = index + 1;
  const status =
    index % 25 === 18
      ? StudentStatus.DROPPED
      : index % 12 === 7
        ? StudentStatus.GRADUATED
        : index % 16 === 3
          ? StudentStatus.SUSPENDED
          : StudentStatus.ENROLLED;
  const lowGpa = index % 13 === 1 || index % 17 === 8;
  const gpa =
    status === StudentStatus.GRADUATED
      ? 3.35 + (index % 5) * 0.08
      : lowGpa
        ? 2.25 + (index % 3) * 0.08
        : 2.72 + ((index * 11) % 120) / 100;
  const credits =
    status === StudentStatus.GRADUATED
      ? 128 + (index % 8)
      : lowGpa
        ? 96 + (index % 16)
        : 112 + ((index * 7) % 24);
  const seed = {
    studentNo: `2023${String(order).padStart(4, '0')}`,
    name: studentNames[index],
    gender: index % 2 === 0 ? Gender.MALE : Gender.FEMALE,
    classCode: studentClassCodes[index % studentClassCodes.length],
    phone: `100${String(order).padStart(8, '0')}`,
    guardian: guardianNames[index],
    emergency: `101${String(order).padStart(8, '0')}`,
    gpa: Number(gpa.toFixed(2)),
    credits,
    feeDue: index % 10 === 4 ? 1200 : index % 15 === 8 ? 6800 : 0,
    attendanceAlerts: index % 9 === 5 ? 4 + (index % 3) : index % 7 === 2 ? 1 : 0,
    status,
  };
  return { ...seed, ...demoStudentOverrides[seed.studentNo] };
});

const courseSeeds = [
  {
    courseCode: 'SISU-ENG-2301',
    name: '综合英语 II',
    majorCode: 'SISU-ENG-MAJOR',
    classCodes: ['C2023-ENG-01'],
    teacherNo: 'T2026001',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 1,
    startPeriod: 1,
    endPeriod: 2,
    place: '歌乐山校区第一教学楼301',
  },
  {
    courseCode: 'SISU-TRN-2301',
    name: '交替传译基础',
    majorCode: 'SISU-TRN',
    classCodes: ['C2023-TRN-01'],
    teacherNo: 'T2026002',
    courseType: CourseType.PRACTICE,
    credit: 2,
    hours: 32,
    weekday: 3,
    startPeriod: 3,
    endPeriod: 4,
    place: '歌乐山校区同声传译实验室204',
  },
  {
    courseCode: 'SISU-BE-2301',
    name: '商务英语阅读与写作',
    majorCode: 'SISU-BE-MAJOR',
    classCodes: ['C2023-BE-01'],
    teacherNo: 'T2026003',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 2,
    startPeriod: 1,
    endPeriod: 2,
    place: '歌乐山校区第二教学楼302',
  },
  {
    courseCode: 'SISU-FRA-2301',
    name: '基础法语 II',
    majorCode: 'SISU-FRA',
    classCodes: ['C2023-FRA-01'],
    teacherNo: 'T2026004',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 1,
    startPeriod: 3,
    endPeriod: 4,
    place: '歌乐山校区第一教学楼401',
  },
  {
    courseCode: 'SISU-GER-2301',
    name: '基础德语 II',
    majorCode: 'SISU-GER',
    classCodes: ['C2023-GER-01'],
    teacherNo: 'T2026005',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 4,
    startPeriod: 1,
    endPeriod: 2,
    place: '歌乐山校区第一教学楼403',
  },
  {
    courseCode: 'SISU-JPN-2301',
    name: '基础日语 II',
    majorCode: 'SISU-JPN',
    classCodes: ['C2023-JPN-01'],
    teacherNo: 'T2026006',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 2,
    startPeriod: 5,
    endPeriod: 6,
    place: '歌乐山校区第二教学楼402',
  },
  {
    courseCode: 'SISU-SPN-2301',
    name: '基础西班牙语 II',
    majorCode: 'SISU-SPN',
    classCodes: ['C2023-SPN-01'],
    teacherNo: 'T2026007',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 5,
    startPeriod: 3,
    endPeriod: 4,
    place: '歌乐山校区第三教学楼301',
  },
  {
    courseCode: 'SISU-ARA-2301',
    name: '基础阿拉伯语 II',
    majorCode: 'SISU-ARA',
    classCodes: ['C2023-ARA-01'],
    teacherNo: 'T2026008',
    courseType: CourseType.REQUIRED,
    credit: 4,
    hours: 64,
    weekday: 4,
    startPeriod: 7,
    endPeriod: 8,
    place: '歌乐山校区第三教学楼303',
  },
  {
    courseCode: 'SISU-NWM-2301',
    name: '融媒体内容生产',
    majorCode: 'SISU-NWM',
    classCodes: ['C2023-NWM-01'],
    teacherNo: 'T2026009',
    courseType: CourseType.PRACTICE,
    credit: 3,
    hours: 48,
    weekday: 5,
    startPeriod: 1,
    endPeriod: 2,
    place: '歌乐山校区融媒体实验室206',
  },
  {
    courseCode: 'SISU-ECOM-2301',
    name: '跨境电子商务运营',
    majorCode: 'SISU-ECOM',
    classCodes: ['C2023-ECOM-01'],
    teacherNo: 'T2026010',
    courseType: CourseType.REQUIRED,
    credit: 3,
    hours: 48,
    weekday: 5,
    startPeriod: 3,
    endPeriod: 4,
    place: '歌乐山校区商务实训室408',
  },
  {
    courseCode: 'SISU-GEN-2301',
    name: '跨文化传播导论',
    majorCode: 'SISU-ENG-MAJOR',
    classCodes: ['C2023-ENG-01', 'C2023-TRN-01', 'C2023-BE-01', 'C2023-NWM-01'],
    teacherNo: 'T2026009',
    courseType: CourseType.ELECTIVE,
    credit: 2,
    hours: 32,
    weekday: 3,
    startPeriod: 7,
    endPeriod: 8,
    place: '歌乐山校区国际报告厅',
  },
] as const;

type UserSeed = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  departmentId?: string;
  classId?: string;
  teacherId?: string;
  studentId?: string;
  parentStudentId?: string;
  isActive: boolean;
  roleCodes: RoleCode[];
  createdBy?: string;
  updatedBy?: string;
  lastLoginAt?: Date;
};

function id() {
  return randomUUID();
}

function pick<T>(items: readonly T[], index: number) {
  return items[index % items.length];
}

function gradePoint(score: number) {
  if (score >= 90) return 4;
  if (score >= 85) return 3.7;
  if (score >= 80) return 3.3;
  if (score >= 75) return 3;
  if (score >= 70) return 2.7;
  if (score >= 65) return 2.3;
  if (score >= 60) return 2;
  return 0;
}

function idCard(index: number) {
  return `DEMO-ID-${String(index + 1).padStart(4, '0')}`;
}

function dormInfo(index: number) {
  const building = index < 28 ? '兰苑' : '松苑';
  const localIndex = index % 28;
  const floor = building === '兰苑' ? 3 : 4;
  const roomNo = `${floor}${String(Math.floor(localIndex / 4) + 1).padStart(2, '0')}`;
  const bedNo = (localIndex % 4) + 1;
  return `${building}-${roomNo}-${bedNo}床`;
}

function statusRisk(seed: (typeof studentSeeds)[number]) {
  if ((seed.feeDue ?? 0) > 0) return '欠费未清';
  if ((seed.attendanceAlerts ?? 0) > 3) return '考勤预警';
  if (seed.gpa < 2.5) return 'GPA 预警';
  return '正常';
}

function statusLabel(status: StudentStatus) {
  const labels: Record<StudentStatus, string> = {
    ENROLLED: '在读',
    SUSPENDED: '休学',
    DROPPED: '退学',
    GRADUATED: '毕业',
  };
  return labels[status];
}

async function truncatePublicTables() {
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE tables text;
    BEGIN
      SELECT string_agg(format('%I.%I', schemaname, tablename), ', ')
      INTO tables
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename <> '_prisma_migrations';

      IF tables IS NOT NULL THEN
        EXECUTE 'TRUNCATE TABLE ' || tables || ' RESTART IDENTITY CASCADE';
      END IF;
    END $$;
  `);
}

async function main() {
  await truncatePublicTables();

  const now = new Date('2026-04-30T12:00:00.000Z');
  const passwordHash = await bcrypt.hash('Admin@123456', 10);

  const deptRows = departmentSeeds.map((seed) => ({
    id: id(),
    code: seed.code,
    name: seed.name,
    shortName: seed.shortName,
  }));
  await prisma.department.createMany({ data: deptRows });
  const deptByCode = new Map<string, (typeof deptRows)[number]>(
    deptRows.map((row) => [row.code, row]),
  );

  const majorRows = departmentSeeds.flatMap((department) =>
    department.majors.map((major) => ({
      id: id(),
      departmentId: deptByCode.get(department.code)!.id,
      code: major.code,
      name: major.name,
      degreeLevel: '本科',
    })),
  );
  await prisma.major.createMany({ data: majorRows });
  const majorByCode = new Map<string, (typeof majorRows)[number]>(
    majorRows.map((row) => [row.code, row]),
  );

  const teacherRows = teacherSeeds.map((seed) => ({
    id: id(),
    employeeNo: seed.employeeNo,
    name: seed.name,
    email: seed.email,
    phone: seed.phone,
    title: seed.title,
    departmentId: deptByCode.get(seed.departmentCode)!.id,
  }));
  await prisma.teacher.createMany({ data: teacherRows });
  const teacherByNo = new Map<string, (typeof teacherRows)[number]>(
    teacherRows.map((row) => [row.employeeNo, row]),
  );

  const classRows = classSeeds.map((seed) => {
    const major = majorByCode.get(seed.majorCode)!;
    return {
      id: id(),
      departmentId: major.departmentId,
      majorId: major.id,
      code: seed.code,
      name: seed.name,
      entryYear: seed.entryYear,
      counselorId: teacherByNo.get(seed.counselorNo)!.id,
    };
  });
  await prisma.class.createMany({ data: classRows });
  const classByCode = new Map<string, (typeof classRows)[number]>(
    classRows.map((row) => [row.code, row]),
  );

  const term = {
    id: id(),
    termCode: '2025-2026-2',
    name: '2025-2026 学年第二学期',
    startDate: new Date('2026-02-23T00:00:00.000Z'),
    endDate: new Date('2026-07-05T00:00:00.000Z'),
    isCurrent: true,
  };
  await prisma.academicTerm.create({ data: term });

  const permissionRows = permissionDefs.map(
    ([code, module, action, name, riskLevel]) => ({
      id: id(),
      code,
      module,
      action,
      name,
      riskLevel,
    }),
  );
  await prisma.permission.createMany({ data: permissionRows });
  const permissionByCode = new Map<string, (typeof permissionRows)[number]>(
    permissionRows.map((permission) => [permission.code, permission]),
  );

  const roleRows = roleDefs.map(([code, name]) => ({
    id: id(),
    code,
    name,
    description: `${name}默认角色`,
    isSystem: true,
  }));
  await prisma.role.createMany({ data: roleRows });
  const roleByCode = new Map(roleRows.map((role) => [role.code, role]));

  const academicOfficePermissions = [
    'auth.me',
    'students.read',
    'students.create',
    'students.update',
    'students.delete',
    'students.sensitive.read',
    'courses.read',
    'courses.manage',
    'course_selection.manage',
    'grades.input',
    'grades.audit',
    'grades.publish',
    'attendance.manage',
    'notifications.read',
    'notifications.publish',
    'notifications.push',
    'notifications.export',
    'academic_changes.audit',
    'graduation.review',
    'analytics.read',
    'files.download',
    'exports.create',
  ];
  const rolePermissionCodes: Record<RoleCode, string[]> = {
    SUPER_ADMIN: permissionRows.map((permission) => permission.code),
    ACADEMIC_ADMIN: academicOfficePermissions,
    COLLEGE_ADMIN: [
      'auth.me',
      'students.read',
      'students.update',
      'students.sensitive.read',
      'courses.read',
      'grades.audit',
      'attendance.manage',
      'notifications.read',
      'notifications.publish',
      'notifications.push',
      'notifications.export',
      'academic_changes.audit',
      'graduation.review',
      'analytics.read',
      'files.download',
      'exports.create',
    ],
    TEACHER: [
      'auth.me',
      'students.read',
      'courses.read',
      'grades.input',
      'grades.audit',
      'attendance.manage',
      'notifications.read',
    ],
    COUNSELOR: [
      'auth.me',
      'students.read',
      'students.update',
      'students.sensitive.read',
      'attendance.manage',
      'academic_changes.audit',
      'notifications.read',
    ],
    STUDENT: [
      'auth.me',
      'students.read',
      'courses.read',
      'course_selection.manage',
      'notifications.read',
    ],
    PARENT: ['auth.me', 'students.read', 'notifications.read'],
  };
  await prisma.rolePermission.createMany({
    data: roleRows.flatMap((role) =>
      rolePermissionCodes[role.code].map((code) => ({
        id: id(),
        roleId: role.id,
        permissionId: permissionByCode.get(code)!.id,
      })),
    ),
  });
  await prisma.dataScope.createMany({
    data: roleDefs.map(([code, , scopeType]) => ({
      id: id(),
      roleId: roleByCode.get(code)!.id,
      scopeType,
      scopeValue: code,
    })),
  });
  await prisma.fieldPermission.createMany({
    data: roleRows.flatMap((role) =>
      ['idCard', 'phone', 'address'].map((field) => ({
        id: id(),
        roleId: role.id,
        module: 'students',
        field,
        canRead: role.code !== 'STUDENT' && role.code !== 'PARENT',
        canWrite: role.code === 'SUPER_ADMIN' || role.code === 'ACADEMIC_ADMIN',
        isSensitive: true,
      })),
    ),
  });

  const studentEntries = studentSeeds.map((seed, index) => {
    const classItem = classByCode.get(seed.classCode)!;
    const feeDue = seed.feeDue ?? 0;
    const attendanceAlerts = seed.attendanceAlerts ?? 0;
    return {
      classCode: seed.classCode,
      guardian: seed.guardian,
      data: {
        id: id(),
        studentNo: seed.studentNo,
        name: seed.name,
        gender: seed.gender,
        idCard: idCard(index),
        phone: seed.phone,
        address: `重庆市沙坪坝区壮志路33号四川外国语大学 ${classItem.name}`,
        nation: '未采集',
        politics: pick(['共青团员', '群众', '未采集'], index),
        departmentId: classItem.departmentId,
        majorId: classItem.majorId,
        classId: classItem.id,
        counselorId: classItem.counselorId,
        entryYear: classItem.entryYear,
        status: seed.status,
        archiveCompletion: feeDue > 0 || attendanceAlerts > 3 ? 82 : 96,
        gpa: seed.gpa,
        credits: seed.credits,
        attendanceAlerts,
        feeDue,
        graduationRisk: statusRisk(seed),
        dormInfo: dormInfo(index),
        emergencyContact: seed.emergency,
        avatarTone: pick(['#111111', '#D71920', '#3B6C5A', '#8A5A44'], index),
      },
    };
  });
  const studentRows = studentEntries.map((entry) => entry.data);
  const studentRowByNo = new Map(
    studentRows.map((student) => [student.studentNo, student]),
  );
  const studentEntryByNo = new Map(
    studentEntries.map((entry) => [entry.data.studentNo, entry]),
  );
  await prisma.student.createMany({ data: studentRows });
  await prisma.studentContact.createMany({
    data: studentRows.map((student) => ({
      id: id(),
      studentId: student.id,
      type: 'mobile',
      value: student.phone,
      isPrimary: true,
    })),
  });
  await prisma.studentGuardian.createMany({
    data: studentEntries.map((entry, index) => ({
      id: id(),
      studentId: entry.data.id,
      name: entry.guardian,
      relation: index % 2 === 0 ? '父亲' : '母亲',
      phone: entry.data.emergencyContact ?? entry.data.phone,
      isPrimary: true,
    })),
  });
  await prisma.studentAcademicStatus.createMany({
    data: studentRows.map((student) => ({
      id: id(),
      studentId: student.id,
      status: student.status,
      startDate: new Date(`${student.entryYear}-09-01T00:00:00.000Z`),
      reason: `${statusLabel(student.status)}状态初始化`,
      isCurrent: true,
    })),
  });
  await prisma.studentRiskTag.createMany({
    data: studentRows.flatMap((student) => {
      const rows: Array<{ tag: string; level: string }> = [];
      if (student.feeDue > 0) rows.push({ tag: '欠费', level: 'HIGH' });
      if (student.attendanceAlerts > 3)
        rows.push({ tag: '考勤异常', level: 'MEDIUM' });
      if (student.gpa < 2.5) rows.push({ tag: 'GPA 预警', level: 'HIGH' });
      if (student.status === StudentStatus.SUSPENDED)
        rows.push({ tag: '休学跟进', level: 'MEDIUM' });
      return rows.map((row) => ({
        id: id(),
        studentId: student.id,
        tag: row.tag,
        level: row.level,
        source: 'seed',
        isActive: true,
      }));
    }),
  });

  const adminUsers: UserSeed[] = [
    {
      id: id(),
      email: 'admin@school.edu',
      name: '程景明',
      passwordHash,
      isActive: true,
      roleCodes: ['SUPER_ADMIN'],
      lastLoginAt: now,
    },
    {
      id: id(),
      email: 'academic@school.edu',
      name: '林知夏',
      passwordHash,
      isActive: true,
      roleCodes: ['ACADEMIC_ADMIN'],
    },
    {
      id: id(),
      email: 'college@school.edu',
      name: '程思源',
      passwordHash,
      departmentId: deptByCode.get('SISU-ENG')!.id,
      isActive: true,
      roleCodes: ['COLLEGE_ADMIN'],
    },
  ];
  const teacherUsers: UserSeed[] = teacherRows.map((teacher, index) => {
    const seed = teacherSeeds[index];
    const firstCounselorClass = classRows.find(
      (classItem) => classItem.counselorId === teacher.id,
    );
    return {
      id: id(),
      email: seed.email,
      name: teacher.name,
      passwordHash,
      departmentId: teacher.departmentId,
      classId: firstCounselorClass?.id,
      teacherId: teacher.id,
      isActive: true,
      roleCodes: [...seed.roleCodes],
    };
  });
  const studentUsers: UserSeed[] = studentRows.map((student) => ({
    id: id(),
    email: `${student.studentNo}@school.edu`,
    name: student.name,
    passwordHash,
    departmentId: student.departmentId,
    classId: student.classId,
    studentId: student.id,
    isActive: true,
    roleCodes: ['STUDENT'],
  }));
  const parentUsers: UserSeed[] = studentEntries.map((entry) => ({
    id: id(),
    email: `parent.${entry.data.studentNo}@school.edu`,
    name: entry.guardian,
    passwordHash,
    departmentId: entry.data.departmentId,
    classId: entry.data.classId,
    parentStudentId: entry.data.id,
    isActive: true,
    roleCodes: ['PARENT'],
  }));
  const userRows = [
    ...adminUsers,
    ...teacherUsers,
    ...studentUsers,
    ...parentUsers,
  ];
  await prisma.user.createMany({
    data: userRows.map(({ roleCodes: _roleCodes, ...user }) => user),
  });
  await prisma.userRole.createMany({
    data: userRows.flatMap((user) =>
      user.roleCodes.map((roleCode) => ({
        id: id(),
        userId: user.id,
        roleId: roleByCode.get(roleCode)!.id,
      })),
    ),
  });
  const userByEmail = new Map(userRows.map((user) => [user.email, user]));
  const teacherUserByTeacherId = new Map(
    teacherUsers.map((user) => [user.teacherId!, user]),
  );

  const courseEntries = courseSeeds.map((seed) => {
    const major = majorByCode.get(seed.majorCode)!;
    const teacher = teacherByNo.get(seed.teacherNo)!;
    return {
      seed,
      data: {
        id: id(),
        courseCode: seed.courseCode,
        name: seed.name,
        courseType: seed.courseType,
        credit: seed.credit,
        hours: seed.hours,
        capacity: 30,
        selectedCount: 0,
        status: CourseStatus.NORMAL,
        departmentId: major.departmentId,
        majorId: major.id,
        termId: term.id,
        primaryTeacherId: teacher.id,
        description: '四川外国语大学风格示例课程，院系、专业、班级、教师均闭环关联。',
      },
    };
  });
  const courseRows = courseEntries.map((entry) => entry.data);
  await prisma.course.createMany({ data: courseRows });
  const scheduleRows = courseEntries.map((entry) => ({
    id: id(),
    courseId: entry.data.id,
    weekday: entry.seed.weekday,
    startPeriod: entry.seed.startPeriod,
    endPeriod: entry.seed.endPeriod,
    place: entry.seed.place,
    weekPattern: '1-16周',
    weekStart: 1,
    weekEnd: 16,
  }));
  await prisma.courseSchedule.createMany({ data: scheduleRows });
  await prisma.courseTeacher.createMany({
    data: courseRows.map((course) => ({
      id: id(),
      courseId: course.id,
      teacherId: course.primaryTeacherId!,
      role: '主讲',
    })),
  });
  await prisma.courseClass.createMany({
    data: courseEntries.flatMap((entry) =>
      entry.seed.classCodes.map((classCode) => ({
        id: id(),
        courseId: entry.data.id,
        classId: classByCode.get(classCode)!.id,
      })),
    ),
  });
  await prisma.gradeComponent.createMany({
    data: courseRows.flatMap((course) => [
      { id: id(), courseId: course.id, name: '平时', weight: 30, orderNo: 1 },
      { id: id(), courseId: course.id, name: '期中', weight: 20, orderNo: 2 },
      { id: id(), courseId: course.id, name: '期末', weight: 50, orderNo: 3 },
    ]),
  });

  const batch = {
    id: id(),
    batchCode: 'CS202604',
    name: '2026 春季选课批次',
    termId: term.id,
    startAt: new Date('2026-03-01T00:00:00.000Z'),
    endAt: new Date('2026-05-30T23:59:59.000Z'),
    dropDeadline: new Date('2026-06-05T23:59:59.000Z'),
    maxCredits: 24,
    status: 'OPEN',
  };
  await prisma.courseSelectionBatch.create({ data: batch });
  await prisma.courseSelectionRule.createMany({
    data: [
      {
        id: id(),
        batchId: batch.id,
        ruleKey: 'maxCredits',
        ruleValue: '24',
        description: '最大学分限制',
      },
      {
        id: id(),
        batchId: batch.id,
        ruleKey: 'noTimeConflict',
        ruleValue: 'true',
        description: '禁止时间冲突',
      },
      {
        id: id(),
        batchId: batch.id,
        ruleKey: 'capacityRequired',
        ruleValue: 'true',
        description: '容量满不可选',
      },
    ],
  });

  const enrollmentRows = courseEntries.flatMap((entry, courseIndex) => {
    const matchedStudents = studentEntries.filter((student) =>
      (entry.seed.classCodes as readonly string[]).includes(student.classCode),
    );
    return matchedStudents.map((student, studentIndex) => {
      const dropped =
        entry.seed.courseCode === 'SISU-GEN-2301' && studentIndex === 1;
      return {
        id: id(),
        batchId: batch.id,
        courseId: entry.data.id,
        studentId: student.data.id,
        status: dropped ? EnrollmentStatus.DROPPED : EnrollmentStatus.ENROLLED,
        selectedAt: new Date(
          `2026-04-${String(1 + courseIndex).padStart(2, '0')}T08:00:00.000Z`,
        ),
        droppedAt: dropped ? new Date('2026-04-20T08:00:00.000Z') : undefined,
        dropReason: dropped ? '学生自主退课' : undefined,
      };
    });
  });
  await prisma.courseEnrollment.createMany({ data: enrollmentRows });
  const enrollmentCountByCourse = new Map<string, number>();
  for (const enrollment of enrollmentRows) {
    if (enrollment.status !== EnrollmentStatus.ENROLLED) continue;
    enrollmentCountByCourse.set(
      enrollment.courseId,
      (enrollmentCountByCourse.get(enrollment.courseId) ?? 0) + 1,
    );
  }
  await Promise.all(
    courseRows.map((course) =>
      prisma.course.update({
        where: { id: course.id },
        data: { selectedCount: enrollmentCountByCourse.get(course.id) ?? 0 },
      }),
    ),
  );

  const activeEnrollments = enrollmentRows.filter(
    (enrollment) => enrollment.status === EnrollmentStatus.ENROLLED,
  );
  const gradeRows = activeEnrollments.map((enrollment, index) => {
    const course = courseRows.find((item) => item.id === enrollment.courseId)!;
    const regular = 68 + ((index * 7) % 25);
    const midterm = 66 + ((index * 5) % 26);
    const finalScore = index % 9 === 0 ? 55 : 70 + ((index * 3) % 24);
    const experiment = 72 + ((index * 11) % 20);
    const totalScore = Number(
      (regular * 0.3 + midterm * 0.2 + finalScore * 0.5).toFixed(1),
    );
    return {
      id: id(),
      studentId: enrollment.studentId,
      courseId: enrollment.courseId,
      enrollmentId: enrollment.id,
      teacherId: course.primaryTeacherId,
      regularScore: regular,
      midtermScore: midterm,
      finalScore,
      experimentScore: experiment,
      totalScore,
      gpa: gradePoint(totalScore),
      isPassed: totalScore >= 60,
      status:
        index % 4 === 0
          ? GradeAuditStatus.SUBMITTED
          : GradeAuditStatus.PUBLISHED,
      remarks: totalScore < 60 ? '需关注补考安排' : undefined,
      submittedAt: now,
      publishedAt: index % 4 === 0 ? undefined : now,
      visibleToStudent: index % 4 !== 0,
    };
  });
  await prisma.gradeRecord.createMany({ data: gradeRows });

  const gradeAuditRows = courseRows.slice(0, 4).map((course, index) => ({
    id: id(),
    requestNo: `GA202604${String(index + 1).padStart(4, '0')}`,
    courseId: course.id,
    teacherId: course.primaryTeacherId,
    submittedBy:
      teacherUserByTeacherId.get(course.primaryTeacherId ?? '')?.id ??
      userByEmail.get('academic@school.edu')!.id,
    status: pick(
      [
        GradeAuditStatus.SUBMITTED,
        GradeAuditStatus.APPROVED,
        GradeAuditStatus.PUBLISHED,
        GradeAuditStatus.REJECTED,
      ],
      index,
    ),
    studentCount: enrollmentCountByCourse.get(course.id) ?? 0,
    enteredCount: gradeRows.filter((row) => row.courseId === course.id).length,
    missingCount: 0,
    abnormalCount: gradeRows.filter(
      (row) => row.courseId === course.id && !row.isPassed,
    ).length,
    summary: '任课教师已按课程权重提交成绩。',
  }));
  await prisma.gradeAuditRequest.createMany({ data: gradeAuditRows });
  await prisma.gradeAuditLog.createMany({
    data: gradeAuditRows.flatMap((request, index) => [
      {
        id: id(),
        requestId: request.id,
        action: 'SUBMIT',
        actorId: request.submittedBy,
        comment: '教师提交成绩审核。',
      },
      {
        id: id(),
        requestId: request.id,
        action: index === 3 ? 'REJECT' : 'REVIEW',
        actorId: userByEmail.get('academic@school.edu')!.id,
        comment: index === 3 ? '退回修正异常分数。' : '审核通过。',
      },
    ]),
  });

  const sessionRows = courseEntries.map((entry, index) => {
    const schedule = scheduleRows[index];
    const date = new Date(
      `2026-04-${String(6 + index).padStart(2, '0')}T00:00:00.000Z`,
    );
    return {
      id: id(),
      courseId: entry.data.id,
      scheduleId: schedule.id,
      teacherId: entry.data.primaryTeacherId,
      sessionDate: date,
      startAt: new Date(date.getTime() + 8 * 60 * 60 * 1000),
      endAt: new Date(date.getTime() + 10 * 60 * 60 * 1000),
      place: entry.seed.place,
      expectedCount: enrollmentCountByCourse.get(entry.data.id) ?? 0,
      checkInMethod: pick(['二维码签到', '教师点名', '定位签到'], index),
      status: index % 3 === 0 ? 'CLOSED' : 'OPEN',
    };
  });
  await prisma.attendanceSession.createMany({ data: sessionRows });
  const attendanceRows = activeEnrollments.flatMap((enrollment, index) => {
    const session = sessionRows.find((item) => item.courseId === enrollment.courseId);
    if (!session) return [];
    const isDemoAttendanceStudent =
      enrollment.studentId === studentRowByNo.get(DEMO_ATTENDANCE_STUDENT_NO)!.id;
    const status =
      isDemoAttendanceStudent
        ? AttendanceStatus.ABSENT
        : index % 10 === 0
        ? AttendanceStatus.ABSENT
        : index % 6 === 0
          ? AttendanceStatus.LEAVE
          : index % 4 === 0
            ? AttendanceStatus.LATE
            : AttendanceStatus.NORMAL;
    return [
      {
        id: id(),
        sessionId: session.id,
        studentId: enrollment.studentId,
        status,
        checkInTime:
          status === AttendanceStatus.ABSENT
            ? undefined
            : new Date(
                session.startAt.getTime() +
                  (status === AttendanceStatus.LATE ? 14 : 3) * 60 * 1000,
              ),
        leaveStatus: status === AttendanceStatus.LEAVE ? 'APPROVED' : undefined,
        reason: status === AttendanceStatus.ABSENT ? '未签到' : undefined,
        remark: status === AttendanceStatus.LATE ? '迟到超过 10 分钟' : undefined,
      },
    ];
  });
  await prisma.attendanceRecord.createMany({ data: attendanceRows });
  const lateRecord = attendanceRows.find(
    (record) => record.status === AttendanceStatus.LATE,
  );
  if (lateRecord) {
    await prisma.attendanceAdjustment.create({
      data: {
        id: id(),
        recordId: lateRecord.id,
        fromStatus: AttendanceStatus.LATE,
        toStatus: AttendanceStatus.NORMAL,
        fromCheckInTime: lateRecord.checkInTime,
        toCheckInTime: lateRecord.checkInTime,
        reason: '教师复核后确认系统延迟。',
        actorId: userByEmail.get('teacher@school.edu')!.id,
      },
    });
  }
  const leaveEnrollment = activeEnrollments[2];
  const leaveSession = leaveEnrollment
    ? sessionRows.find((session) => session.courseId === leaveEnrollment.courseId)
    : undefined;
  if (leaveEnrollment && leaveSession) {
    await prisma.leaveRequest.create({
      data: {
        id: id(),
        studentId: leaveEnrollment.studentId,
        sessionId: leaveSession.id,
        startAt: leaveSession.startAt,
        endAt: leaveSession.endAt,
        reason: '参加学院统一口语竞赛培训。',
        status: 'APPROVED',
        approverId: userByEmail.get('counselor@school.edu')!.id,
        appliedAt: new Date('2026-04-08T09:00:00.000Z'),
        approvedAt: new Date('2026-04-08T12:00:00.000Z'),
      },
    });
  }

  const changeTargets = [
    {
      student: studentRows[0],
      toClass: classByCode.get('C2023-TRN-01')!,
      status: ApprovalStatus.PENDING_COLLEGE,
      type: '转专业',
      reason: '学生申请从英语转入翻译，培养方向与川外外语类专业体系一致。',
    },
    {
      student: studentRows[3],
      toClass: classByCode.get('C2023-FRA-01')!,
      status: ApprovalStatus.APPROVED,
      type: '复学',
      reason: '休学期满申请复学，班级与专业保持一致。',
    },
  ];
  const changeRows = changeTargets.map((item, index) => ({
    id: id(),
    requestNo: `YD202604${String(index + 1).padStart(4, '0')}`,
    studentId: item.student.id,
    type: item.type,
    fromDepartmentId: item.student.departmentId,
    fromMajorId: item.student.majorId,
    fromClassId: item.student.classId,
    toDepartmentId: item.toClass.departmentId,
    toMajorId: item.toClass.majorId,
    toClassId: item.toClass.id,
    currentNode:
      item.status === ApprovalStatus.APPROVED ? '教务处审核' : '院系审核',
    status: item.status,
    reason: item.reason,
    attachments: ['申请书.pdf', '家长知情书.pdf'],
    appliedAt: new Date(
      `2026-04-${String(11 + index).padStart(2, '0')}T14:00:00.000Z`,
    ),
  }));
  await prisma.academicChangeRequest.createMany({ data: changeRows });
  await prisma.academicChangeApprovalNode.createMany({
    data: changeRows.flatMap((request) =>
      ['辅导员审核', '院系审核', '教务处审核'].map((nodeName, orderIndex) => ({
        id: id(),
        requestId: request.id,
        orderNo: orderIndex + 1,
        nodeCode: `NODE_${orderIndex + 1}`,
        nodeName,
        approverId: [
          userByEmail.get('counselor@school.edu')!.id,
          userByEmail.get('college@school.edu')!.id,
          userByEmail.get('academic@school.edu')!.id,
        ][orderIndex],
        status:
          request.status === ApprovalStatus.APPROVED || orderIndex === 0
            ? ApprovalStatus.APPROVED
            : orderIndex === 1
              ? request.status
              : ApprovalStatus.PENDING_ACADEMIC,
        comment: orderIndex === 0 ? '材料齐全。' : '待节点处理。',
      })),
    ),
  });
  await prisma.academicChangeLog.createMany({
    data: changeRows.map((request) => ({
      id: id(),
      requestId: request.id,
      action: 'SUBMIT',
      actorId: studentUsers.find((user) => user.studentId === request.studentId)!.id,
      comment: '学生提交学籍异动申请。',
    })),
  });

  await prisma.reward.createMany({
    data: [
      {
        id: id(),
        studentId: studentRows[0].id,
        type: '奖励',
        level: '院级',
        title: '英语演讲比赛一等奖',
        description: '英语学院专业竞赛获奖。',
        happenedAt: new Date('2026-03-20T00:00:00.000Z'),
        issuerId: userByEmail.get('college@school.edu')!.id,
      },
      {
        id: id(),
        studentId: studentRows[10].id,
        type: '奖励',
        level: '校级',
        title: '融媒体作品优秀奖',
        description: '新闻传播学院实践项目获奖。',
        happenedAt: new Date('2026-03-24T00:00:00.000Z'),
        issuerId: userByEmail.get('academic@school.edu')!.id,
      },
    ],
  });
  await prisma.punishment.create({
    data: {
      id: id(),
      studentId: studentRows[8].id,
      type: '处分',
      level: '警告',
      title: '考勤违纪警告',
      description: '多次迟到，辅导员已约谈。',
      happenedAt: new Date('2026-02-15T00:00:00.000Z'),
      issuerId: userByEmail.get('counselor@school.edu')!.id,
      isResolved: false,
    },
  });

  const buildingRows = [
    {
      id: id(),
      buildingCode: 'DORM-LY',
      name: '兰苑',
      campus: '歌乐山校区',
      gender: '按楼层分区',
      capacity: 28,
      manager: '杜安宁',
    },
    {
      id: id(),
      buildingCode: 'DORM-SY',
      name: '松苑',
      campus: '歌乐山校区',
      gender: '按楼层分区',
      capacity: 28,
      manager: '梁秋宜',
    },
  ];
  await prisma.dormBuilding.createMany({ data: buildingRows });
  const roomRows = buildingRows.flatMap((building, buildingIndex) =>
    Array.from({ length: 7 }, (_, index) => ({
      id: id(),
      buildingId: building.id,
      roomNo: `${buildingIndex + 3}${String(index + 1).padStart(2, '0')}`,
      floor: buildingIndex + 3,
      capacity: 4,
    })),
  );
  await prisma.dormRoom.createMany({ data: roomRows });
  const bedRows = roomRows.flatMap((room) =>
    Array.from({ length: 4 }, (_, index) => ({
      id: id(),
      roomId: room.id,
      bedNo: `${index + 1}`,
      status: (() => {
        const bedIndex = roomRows.findIndex((item) => item.id === room.id) * 4 + index;
        const student = studentRows[bedIndex];
        return student &&
          student.status !== StudentStatus.GRADUATED &&
          student.status !== StudentStatus.DROPPED
          ? 'OCCUPIED'
          : 'AVAILABLE';
      })(),
    })),
  );
  await prisma.dormBed.createMany({ data: bedRows });
  await prisma.dormAssignment.createMany({
    data: studentRows.map((student, index) => ({
      id: id(),
      studentId: student.id,
      bedId: bedRows[index].id,
      checkInDate: new Date(`${student.entryYear}-09-05T00:00:00.000Z`),
      status:
        student.status === StudentStatus.GRADUATED ||
        student.status === StudentStatus.DROPPED
          ? 'CHECKED_OUT'
          : 'ACTIVE',
      checkOutDate:
        student.status === StudentStatus.GRADUATED ||
        student.status === StudentStatus.DROPPED
          ? new Date('2026-06-20T00:00:00.000Z')
          : undefined,
    })),
  });

  const feeItems = [
    {
      id: id(),
      itemCode: 'FEE-TUITION',
      name: '学费',
      category: 'tuition',
      amount: 6800,
      termId: term.id,
      isMandatory: true,
      dueRule: 'term-start',
    },
    {
      id: id(),
      itemCode: 'FEE-DORM',
      name: '住宿费',
      category: 'dorm',
      amount: 1200,
      termId: term.id,
      isMandatory: true,
      dueRule: 'term-start',
    },
  ];
  await prisma.feeItem.createMany({ data: feeItems });
  await prisma.feeRecord.createMany({
    data: studentRows.flatMap((student, index) =>
      feeItems.map((item, itemIndex) => {
        const unpaid =
          (student.feeDue >= 6800 && item.itemCode === 'FEE-TUITION') ||
          (student.feeDue > 0 &&
            student.feeDue % 6800 !== 0 &&
            item.itemCode === 'FEE-DORM');
        return {
          id: id(),
          studentId: student.id,
          feeItemId: item.id,
          amount: item.amount,
          dueDate: new Date('2026-03-10T00:00:00.000Z'),
          paidAt: unpaid ? undefined : new Date('2026-03-06T00:00:00.000Z'),
          status: unpaid ? 'UNPAID' : 'PAID',
          paymentMethod: unpaid ? undefined : 'ONLINE',
          transactionNo: unpaid
            ? undefined
            : `PAY202604${String(index + 1).padStart(3, '0')}${itemIndex}`,
        };
      }),
    ),
  });

  const internshipRows = [
    {
      id: id(),
      studentId: studentRows[0].id,
      companyName: '四川外国语大学翻译实践中心',
      position: '英语翻译实习生',
      mentor: '沈嘉木',
      startDate: new Date('2026-02-20T00:00:00.000Z'),
      endDate: new Date('2026-06-20T00:00:00.000Z'),
      status: 'COMPLETED',
      score: 91,
    },
    {
      id: id(),
      studentId: studentRows[5].id,
      companyName: '重庆国际传播实训项目组',
      position: '国际传播内容助理',
      mentor: '唐亦舟',
      startDate: new Date('2026-02-20T00:00:00.000Z'),
      status: 'IN_PROGRESS',
      score: undefined,
    },
    {
      id: id(),
      studentId: studentRows[10].id,
      companyName: '西部陆海新通道语言服务项目组',
      position: '跨境电商运营实习生',
      mentor: '顾若宁',
      startDate: new Date('2026-02-20T00:00:00.000Z'),
      endDate: new Date('2026-06-20T00:00:00.000Z'),
      status: 'COMPLETED',
      score: 88,
    },
  ];
  await prisma.internshipRecord.createMany({ data: internshipRows });
  await prisma.internshipReport.createMany({
    data: internshipRows.map((record, index) => ({
      id: id(),
      recordId: record.id,
      reportNo: `IR202604${String(index + 1).padStart(4, '0')}`,
      title: index === 1 ? '实习中期报告' : '实习总结报告',
      content: '实习内容与专业培养目标一致。',
      reviewStatus: index === 1 ? 'PENDING' : 'APPROVED',
      reviewerId: userByEmail.get('academic@school.edu')!.id,
      score: index === 1 ? undefined : 85 + index,
    })),
  });

  const notificationRows = [
    {
      id: id(),
      noticeNo: 'N2026040001',
      title: '2026 春季学期选课开放通知',
      content: '请学生在规定时间内完成选课，退课截止时间为 2026-06-05。',
      scope: '全校',
      priority: NotificationPriority.IMPORTANT,
      status: NotificationStatus.PUBLISHED,
      publisherId: userByEmail.get('academic@school.edu')!.id,
      publishedAt: new Date('2026-04-01T08:30:00.000Z'),
    },
    {
      id: id(),
      noticeNo: 'N2026040002',
      title: '成绩审核材料提交提醒',
      content: '请任课教师按课程权重提交成绩审核。',
      scope: '教师',
      priority: NotificationPriority.NORMAL,
      status: NotificationStatus.PUBLISHED,
      publisherId: userByEmail.get('academic@school.edu')!.id,
      publishedAt: new Date('2026-04-05T08:30:00.000Z'),
    },
    {
      id: id(),
      noticeNo: 'N2026040003',
      title: '毕业资格复核安排',
      content: '请毕业生核对学分、费用、住宿和就业登记状态。',
      scope: '毕业生',
      priority: NotificationPriority.URGENT,
      status: NotificationStatus.PUBLISHED,
      publisherId: userByEmail.get('college@school.edu')!.id,
      publishedAt: new Date('2026-04-12T08:30:00.000Z'),
    },
  ];
  await prisma.notification.createMany({ data: notificationRows });
  await prisma.notificationReceiver.createMany({
    data: notificationRows.flatMap((notice, noticeIndex) =>
      userRows.slice(0, 12).map((user, userIndex) => ({
        id: id(),
        notificationId: notice.id,
        userId: user.id,
        deliveryStatus: 'DELIVERED',
        deliveredAt: new Date(
          now.getTime() - (noticeIndex + userIndex + 1) * 60 * 1000,
        ),
      })),
    ),
  });
  await prisma.notificationRead.createMany({
    data: notificationRows.flatMap((notice) =>
      userRows.slice(0, 5).map((user) => ({
        id: id(),
        notificationId: notice.id,
        userId: user.id,
        readAt: now,
      })),
    ),
  });

  const graduationBatch = {
    id: id(),
    batchCode: 'GR2026-BK',
    name: '2026 届本科毕业批次',
    termId: term.id,
    status: 'RUNNED',
    totalCount: studentRows.length,
    qualifiedCount: 0,
    abnormalCount: 0,
    pendingCount: 0,
    confirmedCount: 0,
    runAt: now,
  };
  await prisma.graduationBatch.create({ data: graduationBatch });
  const graduationRows = studentRows.map((student, index) => {
    const abnormal =
      student.credits < 120 || student.gpa < 2.5 || student.feeDue > 0;
    return {
      id: id(),
      batchId: graduationBatch.id,
      studentId: student.id,
      status: abnormal
        ? GraduationReviewStatus.ABNORMAL
        : index % 5 === 0
          ? GraduationReviewStatus.PENDING_REVIEW
          : GraduationReviewStatus.QUALIFIED,
      reviewSummary: abnormal ? '存在学分、GPA 或欠费阻断项。' : '符合毕业资格。',
      blockers: abnormal
        ? ['credit', 'fee', 'gpa'].filter((_, itemIndex) => {
            if (itemIndex === 0) return student.credits < 120;
            if (itemIndex === 1) return student.feeDue > 0;
            return student.gpa < 2.5;
          })
        : [],
      reminders: index % 4 === 0 ? ['就业登记待完善'] : [],
      reviewerId: userByEmail.get('academic@school.edu')!.id,
      reviewedAt: now,
    };
  });
  await prisma.graduationReview.createMany({ data: graduationRows });
  await prisma.graduationCheckItem.createMany({
    data: graduationRows.flatMap((review) => {
      const student = studentRows.find((row) => row.id === review.studentId)!;
      const checks = [
        ['credit', '学分达标', student.credits >= 120],
        ['required', '必修课通过', true],
        ['gpa', 'GPA 达标', student.gpa >= 2.5],
        ['punishment', '处分解除', student.studentNo !== '20230009'],
        ['fee', '欠费清缴', student.feeDue === 0],
        ['dorm', '宿舍退宿', student.status === StudentStatus.GRADUATED],
        ['library', '图书归还', true],
        ['internship', '实习报告', student.studentNo !== '20230006'],
        ['employment', '就业登记', student.status === StudentStatus.GRADUATED],
      ] as const;
      return checks.map(([itemCode, itemName, passed]) => ({
        id: id(),
        reviewId: review.id,
        itemCode,
        itemName,
        isBlocking: itemCode !== 'employment',
        passed,
        detail: passed ? '已通过' : '需跟进',
      }));
    }),
  });
  const qualifiedCount = graduationRows.filter(
    (row) => row.status === GraduationReviewStatus.QUALIFIED,
  ).length;
  const abnormalCount = graduationRows.filter(
    (row) => row.status === GraduationReviewStatus.ABNORMAL,
  ).length;
  const pendingCount = graduationRows.filter(
    (row) => row.status === GraduationReviewStatus.PENDING_REVIEW,
  ).length;
  await prisma.graduationBatch.update({
    where: { id: graduationBatch.id },
    data: {
      qualifiedCount,
      abnormalCount,
      pendingCount,
      confirmedCount: Math.max(qualifiedCount - 1, 0),
    },
  });
  await prisma.leavingProcess.createMany({
    data: studentRows
      .filter((student) => student.status === StudentStatus.GRADUATED)
      .map((student) => ({
        id: id(),
        batchId: graduationBatch.id,
        studentId: student.id,
        status: 'PENDING',
      })),
  });
  const leavingProcesses = await prisma.leavingProcess.findMany({
    where: { batchId: graduationBatch.id },
  });
  await prisma.leavingProcessNode.createMany({
    data: leavingProcesses.flatMap((process) =>
      ['fee', 'dorm', 'library', 'archive'].map((nodeCode, index) => ({
        id: id(),
        processId: process.id,
        nodeCode,
        nodeName: pick(['费用结清', '宿舍退宿', '图书归还', '档案转递'], index),
        status: index < 2 ? 'DONE' : 'PENDING',
        handlerId: userByEmail.get('academic@school.edu')!.id,
      })),
    ),
  });

  await prisma.dictionaryType.createMany({
    data: [
      { id: id(), typeCode: 'student_status', name: '学籍状态' },
      { id: id(), typeCode: 'course_type', name: '课程类型' },
      { id: id(), typeCode: 'attendance_status', name: '考勤状态' },
    ],
  });
  const dictionaryTypes = await prisma.dictionaryType.findMany();
  const dictionaryItemsByType: Record<string, Array<[string, string]>> = {
    student_status: [
      ['ENROLLED', '在读'],
      ['SUSPENDED', '休学'],
      ['DROPPED', '退学'],
      ['GRADUATED', '毕业'],
    ],
    course_type: [
      ['REQUIRED', '必修'],
      ['ELECTIVE', '选修'],
      ['PRACTICE', '实践'],
    ],
    attendance_status: [
      ['NORMAL', '正常'],
      ['LATE', '迟到'],
      ['LEAVE', '请假'],
      ['ABSENT', '旷课'],
    ],
  };
  await prisma.dictionaryItem.createMany({
    data: dictionaryTypes.flatMap((type) =>
      (dictionaryItemsByType[type.typeCode] ?? []).map(([value, label], index) => ({
        id: id(),
        typeId: type.id,
        itemCode: `${type.typeCode}_${value}`,
        label,
        value,
        sort: index + 1,
      })),
    ),
  });
  await prisma.systemSetting.createMany({
    data: [
      {
        id: id(),
        settingKey: 'graduation.internship.blocking',
        settingValue: 'false',
        valueType: 'BOOLEAN',
        description: '实习报告是否毕业阻断项',
      },
      {
        id: id(),
        settingKey: 'security.sensitive.audit',
        settingValue: 'true',
        valueType: 'BOOLEAN',
        description: '敏感字段查看写审计',
      },
    ],
  });

  await prisma.importTask.createMany({
    data: [
      {
        id: id(),
        taskNo: 'IMP2026040001',
        taskType: 'students',
        status: 'SUCCESS',
        totalRows: studentRows.length,
        successRows: studentRows.length,
        failedRows: 0,
        createdBy: userByEmail.get('academic@school.edu')!.id,
      },
      {
        id: id(),
        taskNo: 'IMP2026040002',
        taskType: 'grades',
        status: 'PENDING',
        totalRows: gradeRows.length,
        successRows: 0,
        failedRows: 0,
        createdBy: userByEmail.get('teacher@school.edu')!.id,
      },
    ],
  });
  await prisma.exportTask.createMany({
    data: [
      {
        id: id(),
        taskNo: 'EXP2026040001',
        taskType: 'students',
        status: 'SUCCESS',
        filters: { department: '西方语言文化学院' },
        createdBy: userByEmail.get('college@school.edu')!.id,
      },
      {
        id: id(),
        taskNo: 'EXP2026040002',
        taskType: 'graduation',
        status: 'PENDING',
        filters: { batchCode: graduationBatch.batchCode },
        createdBy: userByEmail.get('academic@school.edu')!.id,
      },
    ],
  });

  await prisma.loginLog.createMany({
    data: userRows.slice(0, 8).map((user, index) => ({
      id: id(),
      userId: user.id,
      success: true,
      ip: `127.0.0.${index + 1}`,
      userAgent: 'seed',
      refreshTokenHash: undefined,
    })),
  });
  await prisma.auditLog.createMany({
    data: [
      {
        id: id(),
        action: 'AUTH_LOGIN',
        actorId: userByEmail.get('admin@school.edu')!.id,
        targetType: 'user',
        targetId: userByEmail.get('admin@school.edu')!.id,
        details: { seed: true },
        ip: '127.0.0.1',
        userAgent: 'seed',
        path: '/auth/login',
        method: 'POST',
        createdAt: now,
      },
      {
        id: id(),
        action: 'STUDENT_UPDATE',
        actorId: userByEmail.get('college@school.edu')!.id,
        targetType: 'student',
        targetId: studentRows[1].studentNo,
        details: { field: 'riskTags', seed: true },
        ip: '127.0.0.2',
        userAgent: 'seed',
        path: '/students',
        method: 'PATCH',
        createdAt: new Date(now.getTime() - 60 * 1000),
      },
      {
        id: id(),
        action: 'GRADE_SUBMIT',
        actorId: userByEmail.get('teacher@school.edu')!.id,
        targetType: 'grade',
        targetId: gradeAuditRows[0].requestNo,
        details: { course: courseRows[0].courseCode, seed: true },
        ip: '127.0.0.3',
        userAgent: 'seed',
        path: '/grades/audit',
        method: 'POST',
        createdAt: new Date(now.getTime() - 120 * 1000),
      },
    ],
  });

  console.log('Seed complete');
  console.log('Default password: Admin@123456');
  console.log(
    `Closed-loop accounts: ${studentRows.length}/${studentRows.length} students, ${teacherRows.length}/${teacherRows.length} teachers.`,
  );
  console.table([
    ['admin@school.edu', '程景明', 'SUPER_ADMIN'],
    ['academic@school.edu', '林知夏', 'ACADEMIC_ADMIN'],
    ['college@school.edu', '程思源', 'COLLEGE_ADMIN'],
    ['teacher@school.edu', '陆承泽', 'TEACHER'],
    ['counselor@school.edu', '叶思涵', 'TEACHER, COUNSELOR'],
    [
      `${DEMO_NORMAL_STUDENT_NO}@school.edu`,
      studentRowByNo.get(DEMO_NORMAL_STUDENT_NO)!.name,
      'STUDENT',
    ],
    [
      `${DEMO_FEE_STUDENT_NO}@school.edu`,
      studentRowByNo.get(DEMO_FEE_STUDENT_NO)!.name,
      'STUDENT',
    ],
    [
      `${DEMO_ATTENDANCE_STUDENT_NO}@school.edu`,
      studentRowByNo.get(DEMO_ATTENDANCE_STUDENT_NO)!.name,
      'STUDENT',
    ],
    [
      `${DEMO_CHANGE_STUDENT_NO}@school.edu`,
      studentRowByNo.get(DEMO_CHANGE_STUDENT_NO)!.name,
      'STUDENT',
    ],
    [
      `parent.${DEMO_FEE_STUDENT_NO}@school.edu`,
      studentEntryByNo.get(DEMO_FEE_STUDENT_NO)!.guardian,
      'PARENT',
    ],
    [
      `parent.${DEMO_ATTENDANCE_STUDENT_NO}@school.edu`,
      studentEntryByNo.get(DEMO_ATTENDANCE_STUDENT_NO)!.guardian,
      'PARENT',
    ],
  ].map(([email, name, roleCode]) => ({ email, name, roleCode })));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

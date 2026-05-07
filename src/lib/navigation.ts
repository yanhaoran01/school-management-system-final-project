import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Home,
  Settings,
  Users
} from "lucide-react";
import type { NavItem } from "@/types";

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

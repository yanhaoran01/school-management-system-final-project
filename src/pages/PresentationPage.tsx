import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Database,
  FileCheck2,
  Fingerprint,
  GraduationCap,
  Layers3,
  LockKeyhole,
  Network,
  NotebookTabs,
  Route,
  ShieldCheck,
  Sparkles,
  Table2,
  UserRoundCheck,
  Users,
  Workflow
} from "lucide-react";
import stackVisual from "@/assets/hero.png";
import {
  analyticsSeries,
  attendanceRecords,
  attendanceTrend,
  classRiskRank,
  courses,
  departmentStats,
  gradeRecords,
  graduationChecks,
  heatmap,
  permissionTree,
  roles,
  scoreDistribution,
  students
} from "@/mocks/data";
import "./PresentationPage.css";

const campusPoster = "/media/login-background-poster.png";
const generatedHero = "/presentation/campus-hero.png";
const generatedAnalytics = "/presentation/analytics-command.png";
const generatedWorkflow = "/presentation/workflow-security.png";

const sections = [
  { id: "cover", label: "封面" },
  { id: "outline", label: "提纲" },
  { id: "context", label: "背景" },
  { id: "requirements", label: "需求" },
  { id: "value", label: "目标" },
  { id: "architecture", label: "架构" },
  { id: "lifecycle", label: "主线" },
  { id: "modules", label: "功能" },
  { id: "data", label: "数据" },
  { id: "analysis", label: "分析" },
  { id: "security", label: "安全" },
  { id: "flows", label: "流程" },
  { id: "features", label: "特色" },
  { id: "implementation", label: "实现" },
  { id: "testing", label: "测试" },
  { id: "results", label: "成果" },
  { id: "conclusion", label: "结论" }
];

const chartColors = ["#111827", "#C4312D", "#005F73", "#8A6F3D", "#5C6B4E", "#7C3F2D"];

const outlineRows = [
  ["01", "项目背景与需求", "说明高校多角色、多流程管理中存在的数据分散、流程追踪和权限控制问题。"],
  ["02", "总体设计", "从前后端分离架构、请求链路、学生生命周期和数据库分域建模展开。"],
  ["03", "功能与流程实现", "展示登录认证、学生档案、课程选课、成绩考勤、通知公告、毕业离校等模块。"],
  ["04", "安全与数据分析", "说明 JWT、RBAC、数据范围、敏感字段脱敏、审计日志和统计看板。"],
  ["05", "测试、成果与改进", "结合功能测试、异常测试和源码位置，给出项目完成情况与后续优化方向。"]
];

const requirementRows = [
  ["教务处", "课程、成绩审核、毕业资格复核、全校统计分析"],
  ["学院管理员", "本院系学生、教师、课程、成绩和毕业信息管理"],
  ["教师", "任课课程、成绩录入、考勤场次和学生名单维护"],
  ["辅导员", "学生档案、考勤异常、学籍异动和风险跟进"],
  ["学生与家长", "课表、成绩、通知、考勤、费用和个人信息查询"],
  ["系统管理员", "用户、角色、权限、数据范围和审计日志维护"]
];

const resultRows = [
  ["系统架构", "已完成", "React/Vite 前端、NestJS 后端、Prisma 数据层和 PostgreSQL 数据库职责清晰。"],
  ["基础业务", "已完成", "学生、教师、课程、选课、成绩、考勤、通知、毕业离校等模块具备主要能力。"],
  ["数据分析", "已完成", "围绕学生结构、成绩分布、考勤异常和毕业风险形成统计看板。"],
  ["权限安全", "已完成", "实现登录认证、RBAC、数据范围、敏感字段脱敏和审计日志。"],
  ["构建部署", "已完成", "提供本地启动、生产构建、Nginx 转发和中文部署脚本说明。"]
];

const featureRows = [
  ["全生命周期建模", "以学生档案为核心，把学籍、课程、成绩、考勤、通知、毕业和审计串联起来。"],
  ["多角色权限控制", "同时处理教务、学院、教师、辅导员、学生、家长和系统管理员的数据边界。"],
  ["敏感字段保护", "身份证号、手机号、地址等信息默认脱敏，查看敏感字段需要权限并记录审计日志。"],
  ["业务流程状态化", "学籍异动、成绩审核、请假审批和毕业复核均保留节点、状态和处理结果。"],
  ["统计分析可视化", "把学生结构、成绩分布、考勤异常和毕业风险转化为图表和指标。"],
  ["工程化交付", "提供前后端源码、数据库 schema、环境变量说明、构建脚本和部署向导。"]
];

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function countPermissionLeaves(nodes: typeof permissionTree): number {
  return nodes.reduce((total, node) => total + (node.children ? countPermissionLeaves(node.children) : 1), 0);
}

function shortDepartment(name: string) {
  return name
    .replace("学院", "")
    .replace("语言文化", "语文")
    .replace("国际工商管理", "工商")
    .replace("新闻传播", "新传");
}

function numberText(value: number, suffix = "") {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}${suffix}`;
}

function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 42, scale: 0.975, filter: "blur(12px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.24 }}
      transition={{ duration: 0.9, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Slide({
  id,
  eyebrow,
  title,
  intro,
  children,
  tone = "light",
  transition = "ribbon"
}: {
  id: string;
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
  tone?: "light" | "dark" | "photo";
  transition?: "ribbon" | "diagonal" | "data" | "lens" | "steps" | "wave";
}) {
  return (
    <section id={id} className={`presentation-slide presentation-slide-${tone}`}>
      <div className={`presentation-transition presentation-transition-${transition}`} aria-hidden="true" />
      <div className="presentation-slide-inner">
        <Reveal className="presentation-section-heading">
          <span>{eyebrow}</span>
          <h2>{title}</h2>
          {intro ? <p>{intro}</p> : null}
        </Reveal>
        {children}
      </div>
    </section>
  );
}

function MetricTile({
  label,
  value,
  note,
  icon
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
}) {
  return (
    <article className="presentation-metric">
      <div className="presentation-metric-icon">{icon}</div>
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  );
}

function FigurePhoto({
  caption,
  position = "50% 50%",
  src = campusPoster
}: {
  caption: string;
  position?: string;
  src?: string;
}) {
  return (
    <figure className="presentation-photo">
      <img src={src} alt={caption} style={{ objectPosition: position }} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function ChartShell({ title, conclusion, children }: { title: string; conclusion: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);

  return (
    <motion.article
      className="presentation-chart"
      initial={{ opacity: 0.35, scale: 0.96, y: 34 }}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true, amount: 0.36 }}
      transition={{ duration: 0.82, ease: [0.2, 0.8, 0.2, 1] }}
      onViewportEnter={() => setReady(true)}
    >
      <div className="presentation-chart-heading">
        <h3>{title}</h3>
        <p>{conclusion}</p>
      </div>
      <div className="presentation-chart-body">
        {ready ? children : <div className="presentation-chart-loader" aria-hidden="true"><span /><span /><span /><span /></div>}
      </div>
    </motion.article>
  );
}

function ArchitectureNode({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="presentation-arch-node">
      <span>{icon}</span>
      <b>{title}</b>
      <small>{text}</small>
    </div>
  );
}

function Insight({ title, body }: { title: string; body: string }) {
  return (
    <article className="presentation-insight">
      <CheckCircle2 className="h-5 w-5" />
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
    </article>
  );
}

function MiniScreen() {
  const topRisks = [...classRiskRank].sort((a, b) => b.risk - a.risk).slice(0, 4);

  return (
    <div className="presentation-screen" aria-label="系统看板视觉摘要">
      <div className="presentation-screen-top">
        <span />
        <span />
        <span />
      </div>
      <div className="presentation-screen-grid">
        <div className="presentation-screen-panel wide">
          <b>首页工作台</b>
          <div className="presentation-screen-bars">
            <i style={{ height: "78%" }} />
            <i style={{ height: "52%" }} />
            <i style={{ height: "64%" }} />
            <i style={{ height: "38%" }} />
            <i style={{ height: "72%" }} />
          </div>
        </div>
        <div className="presentation-screen-panel">
          <b>风险学生</b>
          <strong>{topRisks.reduce((sum, item) => sum + item.risk, 0)}</strong>
        </div>
        <div className="presentation-screen-panel">
          <b>成绩发布</b>
          <strong>{formatPercent(gradeRecords.filter((item) => item.final >= 60).length / gradeRecords.length * 100)}</strong>
        </div>
        <div className="presentation-screen-panel wide">
          <b>异常排行</b>
          {topRisks.map((item) => (
            <span key={item.name}>
              {item.name.replace("2023级1班", "")}
              <em style={{ width: `${Math.max(16, item.risk * 18)}%` }} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhoneMock() {
  return (
    <div className="presentation-phone" aria-label="学生端和家长端视觉摘要">
      <div className="presentation-phone-notch" />
      <div className="presentation-phone-title">学生自助</div>
      <div className="presentation-phone-card">
        <span>本学期 GPA</span>
        <strong>3.24</strong>
      </div>
      <div className="presentation-phone-lines">
        <i />
        <i />
        <i />
      </div>
      <div className="presentation-phone-actions">
        <span>课表</span>
        <span>成绩</span>
        <span>通知</span>
      </div>
    </div>
  );
}

export function PresentationPage() {
  const [activeSection, setActiveSection] = useState(sections[0].id);
  const [progress, setProgress] = useState(0);

  const metrics = useMemo(() => {
    const activeStudents = students.filter((student) => student.status === "在读").length;
    const riskStudents = students.filter((student) => student.riskTags.length > 0).length;
    const avgGpa = students.reduce((sum, student) => sum + student.gpa, 0) / students.length;
    const present = attendanceRecords.reduce((sum, item) => sum + item.present, 0);
    const expected = attendanceRecords.reduce((sum, item) => sum + item.expected, 0);
    const passRate = gradeRecords.filter((record) => record.final >= 60).length / Math.max(gradeRecords.length, 1) * 100;
    const graduationRisk = graduationChecks.filter((row) => row.status !== "符合").length;
    const feeDueStudents = students.filter((student) => student.feeDue > 0).length;

    return {
      activeStudents,
      riskStudents,
      avgGpa,
      attendanceRate: present / Math.max(expected, 1) * 100,
      passRate,
      graduationRisk,
      feeDueStudents,
      permissionCount: countPermissionLeaves(permissionTree),
      roleCount: roles.length
    };
  }, []);

  const departmentChartData = useMemo(
    () =>
      departmentStats.map((item) => ({
        ...item,
        label: shortDepartment(item.name)
      })),
    []
  );

  const riskComposition = useMemo(
    () => [
      { name: "GPA 预警", value: students.filter((student) => student.gpa < 2.5).length },
      { name: "考勤异常", value: students.filter((student) => student.attendanceAlerts > 0).length },
      { name: "费用未清", value: students.filter((student) => student.feeDue > 0).length },
      { name: "档案待补", value: students.filter((student) => student.archiveCompletion < 90).length }
    ],
    []
  );

  const moduleRows = [
    ["登录认证", "登录挑战、JWT 签发、令牌刷新、当前用户信息查询", "为角色识别和权限控制提供入口"],
    ["首页工作台", "学生数量、课程数量、成绩状态、考勤异常和待办事项汇总", "让管理者快速掌握运行状态"],
    ["学生档案", "学籍、院系专业班级、联系方式、监护人、风险标签、成绩与审计聚合", "形成学生全生命周期数据中心"],
    ["教师课程", "教师、课程、课表、课程容量、授课班级、选课批次和规则", "支撑教学资源配置与选课管理"],
    ["成绩考勤", "成绩构成、批量录入、审核发布、二维码考勤、请假审批", "记录教学过程并支撑质量复盘"],
    ["通知公告", "创建、发布、推送、已读标记和阅读记录导出", "提升通知触达和过程追踪能力"],
    ["毕业离校", "学分、绩点、费用、宿舍、实习、就业等检查项", "提前识别毕业资格阻断因素"],
    ["权限审计", "角色、权限码、数据范围、字段权限、登录日志和操作日志", "控制敏感数据访问并保留证据链"]
  ];

  const testRows = [
    ["登录认证", "/auth/login、/auth/me", "登录挑战、身份令牌签发、刷新、过期拦截", "通过"],
    ["学生档案", "/students、/students/:id", "列表筛选、详情聚合、数据范围校验", "通过"],
    ["敏感字段", "students.sensitive.read", "默认脱敏、主动查看、审计留痕", "通过"],
    ["成绩审核", "/grades/review-requests", "提交、审核、退回、发布状态流转", "通过"],
    ["考勤请假", "/attendance/sessions", "二维码场次、异常记录、请假审批", "通过"],
    ["毕业复核", "/graduation", "检查项聚合、异常名单导出", "通过"],
    ["未授权访问", "RequireAuth / RequireAccess", "未登录跳转、缺权限拦截、生产旁路关闭", "通过"]
  ];

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(doc.scrollHeight - window.innerHeight, 1);
      setProgress(Math.min(100, Math.max(0, doc.scrollTop / max * 100)));

      const current = sections
        .map((section) => {
          const element = document.getElementById(section.id);
          if (!element) return { id: section.id, distance: Number.POSITIVE_INFINITY };
          return { id: section.id, distance: Math.abs(element.getBoundingClientRect().top - 96) };
        })
        .sort((a, b) => a.distance - b.distance)[0];
      if (current) setActiveSection(current.id);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const scrollToHash = () => {
      const id = window.location.hash.replace("#", "");
      if (!id) return;
      window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!["ArrowDown", "ArrowRight", "PageDown", "ArrowUp", "ArrowLeft", "PageUp", "Home", "End"].includes(event.key)) {
        return;
      }
      const currentIndex = Math.max(0, sections.findIndex((section) => section.id === activeSection));
      const nextIndex =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? sections.length - 1
            : ["ArrowDown", "ArrowRight", "PageDown"].includes(event.key)
              ? Math.min(sections.length - 1, currentIndex + 1)
              : Math.max(0, currentIndex - 1);
      document.getElementById(sections[nextIndex].id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSection]);

  return (
    <main className="presentation-page">
      <div className="presentation-ambient" aria-hidden="true">
        <span>DATA</span>
        <span>RBAC</span>
        <span>PRISMA</span>
        <span>POSTGRESQL</span>
      </div>
      <div className="presentation-progress" style={{ transform: `scaleX(${progress / 100})` }} />
      <nav className="presentation-nav" aria-label="汇报章节导航">
        {sections.map((section, index) => (
          <a key={section.id} href={`#${section.id}`} className={activeSection === section.id ? "active" : ""}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {section.label}
          </a>
        ))}
      </nav>

      <section id="cover" className="presentation-cover">
        <img src={generatedHero} alt="高校数字化综合管理校园背景" className="presentation-cover-photo" />
        <div className="presentation-cover-shade" />
        <div className="presentation-cover-content">
          <Reveal>
            <div className="presentation-kicker">
              <span>四川外国语大学</span>
              <span>商业数据分析决策微专业</span>
              <span>课程期末作品汇报</span>
            </div>
            <h1>高校综合管理系统设计与实现</h1>
            <p>
              本项目面向教务处、学院管理员、教师、辅导员、学生、家长和系统管理员，围绕学生全生命周期管理完成前后端分离系统设计、功能实现、权限安全和数据分析展示。
            </p>
            <div className="presentation-cover-meta">
              <span>旅游管理</span>
              <span>高校综合管理系统</span>
              <span>2026 年 5 月 5 日</span>
            </div>
          </Reveal>
          <Reveal className="presentation-cover-visual" delay={0.16}>
            <MiniScreen />
          </Reveal>
        </div>
      </section>

      <Slide
        id="outline"
        eyebrow="00 汇报提纲"
        title="本次汇报围绕“为什么做、如何设计、实现了什么、结果如何”展开"
        intro="相比单纯展示页面，本汇报重点说明系统的业务依据、技术架构、数据模型、关键流程、安全机制、测试结果和改进方向。"
        transition="ribbon"
      >
        <Reveal className="presentation-outline">
          {outlineRows.map(([no, title, body]) => (
            <article key={no}>
              <span>{no}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="context"
        eyebrow="01 项目背景"
        title="高校综合管理需要同时解决数据分散、流程追踪和访问控制问题"
        intro="高校管理涉及学生、教师、课程、成绩、考勤、通知、毕业等多条业务线。如果仍依赖多表格、多系统或线下流转，容易出现重复录入、统计口径不一致和责任追溯困难。"
        transition="lens"
      >
        <div className="presentation-context-grid">
          <Reveal className="presentation-problem-board">
            {[
              ["信息分散", "学生、教师、课程、成绩和考勤数据分布在不同业务场景，重复维护成本高"],
              ["流程追踪不足", "学籍异动、成绩审核、请假审批、毕业复核需要清晰节点和状态记录"],
              ["权限边界复杂", "教务、学院、教师、辅导员、学生和家长的数据可见范围不同"],
              ["统计分析滞后", "成绩、考勤、欠费、毕业资格等风险需要从日常记录中提前识别"]
            ].map(([title, text], index) => (
              <article key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </Reveal>
          <Reveal className="presentation-photo-stack" delay={0.1}>
            <FigurePhoto caption="校园业务场景：教学楼、学生档案与教学活动共同构成管理对象" position="52% 48%" src={campusPoster} />
            <FigurePhoto caption="数字化建设方向：将业务节点转化为统一可维护的数据与流程" position="50% 50%" src={generatedHero} />
          </Reveal>
        </div>
      </Slide>

      <Slide
        id="requirements"
        eyebrow="02 需求分析"
        title="系统需求来自不同角色的职责边界和业务协作关系"
        intro="报告中明确的主要用户包括教务处、学院管理员、教师、辅导员、学生、家长和系统管理员。系统需要为不同角色提供差异化入口，并通过权限控制限定可访问数据。"
        transition="diagonal"
      >
        <Reveal className="presentation-requirement-grid">
          {requirementRows.map(([role, need]) => (
            <article key={role}>
              <UserRoundCheck className="h-5 w-5" />
              <h3>{role}</h3>
              <p>{need}</p>
            </article>
          ))}
        </Reveal>
        <Reveal className="presentation-requirement-summary" delay={0.12}>
          <div>
            <span>需求归纳</span>
            <strong>统一业务入口、统一数据库、统一权限体系、统一统计分析</strong>
          </div>
          <p>
            因此系统设计不能只停留在页面展示层，而要同时处理数据模型、接口边界、流程状态、权限判断和日志审计。
          </p>
        </Reveal>
      </Slide>

      <Slide
        id="value"
        eyebrow="03 建设目标"
        title="围绕业务整合、流程闭环、数据分析和安全审计建立综合管理平台"
        intro="项目目标是把学生、教师、课程、选课、成绩、考勤、通知、毕业离校等核心业务放入统一系统，并保证关键操作可追踪。"
        tone="dark"
        transition="data"
      >
        <Reveal className="presentation-metrics-grid">
          <MetricTile label="样本学生" value={numberText(students.length)} note={`${metrics.activeStudents} 名在读，覆盖 10 个院系`} icon={<Users />} />
          <MetricTile label="课程资源" value={numberText(courses.length)} note="必修、选修、实践课程共同参与分析" icon={<BookOpenCheck />} />
          <MetricTile label="数据库模型" value="63" note="Prisma schema 包含 14 个状态枚举" icon={<Database />} />
          <MetricTile label="角色权限" value={numberText(metrics.roleCount)} note={`${metrics.permissionCount} 个权限节点参与访问控制`} icon={<ShieldCheck />} />
        </Reveal>
        <Reveal className="presentation-value-strip" delay={0.12}>
          {[
            ["业务整合", "核心业务统一进入平台，减少重复录入和信息孤岛"],
            ["流程闭环", "审批、审核、发布、导出等动作形成状态化记录"],
            ["数据分析", "学生结构、成绩分布、考勤异常和毕业风险形成统计视图"],
            ["安全审计", "角色、权限、数据范围、字段脱敏和日志共同控制访问风险"]
          ].map(([title, body]) => (
            <Insight key={title} title={title} body={body} />
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="architecture"
        eyebrow="04 总体架构"
        title="浏览器、前端、后端、Prisma 与 PostgreSQL 形成清晰请求链路"
        intro="源码采用 React/Vite/TypeScript 前端和 NestJS/Prisma/PostgreSQL 后端，开发环境由 Vite 代理，生产环境由 Nginx 反向代理。"
        transition="diagonal"
      >
        <div className="presentation-architecture">
          <Reveal className="presentation-stack-art">
            <img src={stackVisual} alt="分层架构抽象图" />
            <div>
              <span>Architecture</span>
              <strong>前后端分离</strong>
              <p>前端负责交互和路由守卫，后端负责认证、校验、业务规则和数据库读写，部署边界清晰。</p>
            </div>
          </Reveal>
          <Reveal className="presentation-arch-flow" delay={0.12}>
            <ArchitectureNode icon={<Building2 />} title="浏览器层" text="管理端、学生端、家长端入口" />
            <ChevronRight />
            <ArchitectureNode icon={<Layers3 />} title="React 前端" text="路由、组件、权限守卫、图表" />
            <ChevronRight />
            <ArchitectureNode icon={<Network />} title="Nginx / Vite" text="/api 代理与静态资源托管" />
            <ChevronRight />
            <ArchitectureNode icon={<Workflow />} title="NestJS 后端" text="认证、校验、服务层、业务规则" />
            <ChevronRight />
            <ArchitectureNode icon={<Database />} title="PostgreSQL" text="结构化业务数据与审计日志" />
          </Reveal>
        </div>
        <Reveal className="presentation-tech-grid" delay={0.18}>
          {[
            ["前端", "React 19 / Vite 7 / TypeScript / Tailwind CSS / Radix UI / Recharts"],
            ["后端", "NestJS / Passport JWT / class-validator / pino / helmet / compression"],
            ["数据", "Prisma Client / Prisma Migrate / PostgreSQL / 迁移脚本 / 种子数据"],
            ["部署", "Nginx / PM2 或 systemd / 中文部署向导 / 生产构建预览"]
          ].map(([title, body]) => (
            <article key={title}>
              <span>{title}</span>
              <p>{body}</p>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="lifecycle"
        eyebrow="05 业务主线"
        title="以学生为中心，把入学、在读、教学、预警、毕业串成一条线"
        intro="学生档案是主数据入口，课程、成绩、考勤、通知、毕业复核等业务记录都围绕学生身份展开，最终进入统计分析与审计。"
        tone="photo"
        transition="wave"
      >
        <Reveal className="presentation-lifecycle">
          {[
            ["入学建档", "身份、院系、专业、班级、联系方式与监护人信息"],
            ["教学运行", "课程、课表、教师、容量、选课批次和规则"],
            ["过程记录", "成绩构成、考勤场次、请假审批、通知阅读"],
            ["风险识别", "GPA、考勤、欠费、档案完整度与毕业条件"],
            ["毕业离校", "学分、绩点、费用、宿舍、实习、就业检查项"],
            ["审计复盘", "登录日志、操作日志、敏感字段访问记录"]
          ].map(([title, body], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="modules"
        eyebrow="06 功能实现"
        title="功能模块覆盖学生全生命周期和高校核心管理场景"
        intro="系统功能与报告中的模块清单、源码目录和后端模块对应，能够从登录认证进入学生档案、教学运行、成绩考勤、通知公告、毕业离校和权限审计。"
        transition="steps"
      >
        <div className="presentation-module-layout">
          <Reveal className="presentation-module-table">
            <table>
              <thead>
                <tr>
                  <th>模块</th>
                  <th>关键能力</th>
                  <th>实现价值</th>
                </tr>
              </thead>
              <tbody>
                {moduleRows.map((row) => (
                  <tr key={row[0]}>
                    <td>{row[0]}</td>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
          <Reveal className="presentation-module-visual" delay={0.12}>
            <PhoneMock />
            <div className="presentation-module-badges">
              {["Auth", "Students", "Courses", "Grades", "Attendance", "Notifications", "Analytics", "Audit"].map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </Reveal>
        </div>
      </Slide>

      <Slide
        id="data"
        eyebrow="07 数据库设计"
        title="63 个模型和 14 个枚举，让业务状态有结构、有关系、有历史"
        intro="数据库围绕用户权限、组织结构、学生档案、教学运行、成绩考勤、综合事务和系统运维分域建模，支撑业务查询、流程状态和审计记录。"
        tone="dark"
        transition="data"
      >
        <Reveal className="presentation-domain-grid">
          {[
            ["用户权限", "users / roles / permissions / data_scopes", "身份、角色、权限码和数据范围"],
            ["组织结构", "departments / majors / classes / teachers", "院系、专业、班级、教师关系"],
            ["学生档案", "students / contacts / guardians / risk_tags", "学生主数据和风险标签"],
            ["教学运行", "courses / schedules / enrollments", "课程、课表、授课教师、选课结果"],
            ["成绩考勤", "grade_records / attendance_records", "成绩构成、审核、二维码考勤"],
            ["毕业离校", "graduation_reviews / leaving_processes", "资格复核、阻断项和离校节点"],
            ["系统审计", "audit_logs / login_logs / import_tasks", "登录、操作、导入导出和文件记录"]
          ].map(([title, model, desc]) => (
            <article key={title}>
              <Database className="h-5 w-5" />
              <h3>{title}</h3>
              <code>{model}</code>
              <p>{desc}</p>
            </article>
          ))}
        </Reveal>
        <Reveal className="presentation-heatmap-wrap" delay={0.12}>
          <div className="presentation-heatmap-title">
            <h3>风险热力矩阵</h3>
            <p>按院系和业务检查项聚合，适合定位毕业、成绩和考勤风险。</p>
          </div>
          <div className="presentation-heatmap">
            {heatmap.map((item) => (
              <span
                key={`${item.department}-${item.type}`}
                title={`${item.department} ${item.type} ${item.value}`}
                style={{ opacity: 0.25 + item.value / 100, backgroundColor: item.value > 68 ? "#C4312D" : item.value > 48 ? "#8A6F3D" : "#005F73" }}
              >
                {item.type}
              </span>
            ))}
          </div>
        </Reveal>
      </Slide>

      <Slide
        id="analysis"
        eyebrow="08 数据分析"
        title="统计看板将业务记录转化为结构、成绩、考勤和毕业风险指标"
        intro="以下图表基于源码中的样本数据生成，重点展示学生结构、成绩分布、考勤异常、风险来源和综合管理趋势。"
        transition="lens"
      >
        <Reveal className="presentation-cinema-panel">
          <img src={generatedAnalytics} alt="高校综合管理数据分析场景图" />
          <div>
            <span>Data Analysis</span>
            <h3>数据分析服务于管理判断</h3>
            <p>系统将学生结构、成绩、考勤、毕业和就业等指标放入统一统计口径，便于从日常记录中发现异常班级、风险学生和需要优先处理的业务事项。</p>
          </div>
        </Reveal>
        <Reveal className="presentation-metrics-grid">
          <MetricTile label="平均 GPA" value={metrics.avgGpa.toFixed(2)} note={`成绩样本 ${gradeRecords.length} 条`} icon={<BarChart3 />} />
          <MetricTile label="成绩通过率" value={formatPercent(metrics.passRate)} note="低于 60 分自动进入关注口径" icon={<FileCheck2 />} />
          <MetricTile label="考勤到课率" value={formatPercent(metrics.attendanceRate)} note="由场次应到与实到汇总" icon={<CalendarCheck />} />
          <MetricTile label="毕业风险项" value={numberText(metrics.graduationRisk)} note="学分、GPA、费用、宿舍等阻断项" icon={<GraduationCap />} />
        </Reveal>
        <div className="presentation-chart-grid">
          <Reveal>
            <ChartShell title="学生结构分析" conclusion="院系维度对比在读人数与风险数量，用于判断管理资源分配压力。">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={departmentChartData}>
                  <CartesianGrid stroke="#E5E0D5" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="active" name="在读" fill="#111827" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="abnormal" name="风险" fill="#C4312D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>
          </Reveal>
          <Reveal delay={0.08}>
            <ChartShell title="成绩分布分析" conclusion="不及格成绩单独标红，便于识别补考安排和教学复盘重点。">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={scoreDistribution}>
                  <CartesianGrid stroke="#E5E0D5" vertical={false} />
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="人数" radius={[4, 4, 0, 0]}>
                    {scoreDistribution.map((entry) => (
                      <Cell key={entry.range} fill={entry.range === "<60" ? "#C4312D" : "#005F73"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>
          </Reveal>
          <Reveal delay={0.12}>
            <ChartShell title="考勤异常趋势" conclusion="迟到、旷课和请假按周聚合，辅导员可根据趋势跟进班级风险。">
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={attendanceTrend}>
                  <CartesianGrid stroke="#E5E0D5" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="late" name="迟到" stroke="#8A6F3D" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="absent" name="旷课" stroke="#C4312D" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="leave" name="请假" stroke="#005F73" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </ChartShell>
          </Reveal>
          <Reveal delay={0.18}>
            <ChartShell title="风险来源构成" conclusion="成绩、费用、考勤和档案完整度共同构成学生风险识别口径。">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Tooltip />
                  <Pie data={riskComposition} dataKey="value" nameKey="name" innerRadius={58} outerRadius={94} paddingAngle={4}>
                    {riskComposition.map((entry, index) => (
                      <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </ChartShell>
          </Reveal>
          <Reveal className="presentation-chart-wide" delay={0.2}>
            <ChartShell title="管理指标趋势" conclusion="出勤率、毕业通过率和就业率用于观察综合管理状态变化。">
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={analyticsSeries}>
                  <defs>
                    <linearGradient id="trendGpa" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#005F73" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="#005F73" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E5E0D5" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="attendance" name="出勤率" stroke="#005F73" fill="url(#trendGpa)" strokeWidth={2} />
                  <Line type="monotone" dataKey="graduation" name="毕业通过率" stroke="#C4312D" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="employment" name="就业率" stroke="#8A6F3D" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartShell>
          </Reveal>
        </div>
      </Slide>

      <Slide
        id="security"
        eyebrow="09 权限与安全"
        title="权限设计覆盖身份认证、角色权限、数据范围、字段脱敏和操作审计"
        intro="系统在页面入口和接口层同时进行权限控制：先确认用户身份，再判断角色、权限码、数据范围和敏感字段访问资格，并记录关键操作。"
        tone="dark"
        transition="diagonal"
      >
        <Reveal className="presentation-security-layers">
          {[
            ["身份认证", "JWT Access Token / Refresh Token", <LockKeyhole key="i" />],
            ["角色权限", "RBAC 角色关联权限码", <ShieldCheck key="i" />],
            ["数据范围", "全校、院系、班级、教师本人、学生本人", <Route key="i" />],
            ["字段权限", "身份证、手机号、地址默认脱敏", <Fingerprint key="i" />],
            ["操作审计", "登录记录、敏感字段查看和关键业务动作留痕", <NotebookTabs key="i" />]
          ].map(([title, body, icon]) => (
            <article key={title as string}>
              {icon}
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </Reveal>
        <Reveal className="presentation-security-table" delay={0.12}>
          <table>
            <thead>
              <tr>
                <th>角色</th>
                <th>数据范围</th>
                <th>典型能力</th>
              </tr>
            </thead>
            <tbody>
              {roles.slice(0, 7).map((role) => (
                <tr key={role.id}>
                  <td>{role.name}</td>
                  <td>{role.scope}</td>
                  <td>{role.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </Slide>

      <Slide
        id="flows"
        eyebrow="10 关键业务流程"
        title="学籍异动、成绩审核、考勤请假和毕业复核均采用状态化流转"
        intro="这些流程体现了系统的业务深度：每一步都有操作主体、状态变化和后续处理节点，便于审核、追踪和回溯。"
        transition="steps"
      >
        <Reveal className="presentation-flow-board">
          {[
            {
              title: "学籍异动审批",
              steps: ["学生提交", "辅导员审核", "院系审核", "教务处确认", "学籍状态更新"]
            },
            {
              title: "成绩录入发布",
              steps: ["构成配置", "教师录入", "提交审核", "退回或通过", "发布成绩单"]
            },
            {
              title: "二维码考勤请假",
              steps: ["创建场次", "签发二维码", "学生签到", "异常复核", "请假审批归档"]
            },
            {
              title: "毕业资格复核",
              steps: ["批次创建", "检查项聚合", "异常名单", "责任人处理", "离校节点完成"]
            }
          ].map((flow) => (
            <article key={flow.title}>
              <h3>{flow.title}</h3>
              <div>
                {flow.steps.map((step, index) => (
                  <span key={step}>
                    <i>{index + 1}</i>
                    {step}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="features"
        eyebrow="11 项目特色与难点"
        title="项目难点集中在业务覆盖、权限边界、流程状态和数据分析的协同"
        intro="高校综合管理系统需要处理多角色、多业务、多状态之间的数据一致性和责任边界，核心难点在于业务模型、权限模型和流程模型能否协同。"
        tone="dark"
        transition="data"
      >
        <Reveal className="presentation-feature-grid">
          {featureRows.map(([title, body], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="implementation"
        eyebrow="12 源码依据"
        title="页面、接口、权限、数据库和部署脚本在源码中均有对应位置"
        intro="汇报中的功能设计可以回到具体文件和模块，说明系统已经形成可运行、可构建、可扩展的代码基础。"
        tone="photo"
        transition="wave"
      >
        <div className="presentation-implementation-grid">
          <Reveal className="presentation-code-map">
            {[
              ["前端路由", "src/App.tsx", "dashboard、students、grades、attendance、analytics 等页面"],
              ["权限守卫", "src/lib/auth/access-control.ts", "路由规则、角色规则、权限码校验"],
              ["业务接口", "src/lib/api", "按 auth、students、courses、grades、attendance 拆分"],
              ["后端模块", "backend/src", "17 个业务与基础模块"],
              ["数据库模型", "backend/prisma/schema.prisma", "63 个 model、14 个 enum"],
              ["部署脚本", "scripts/deploy-cn.ps1", "本地开发、生产构建、服务器发布"]
            ].map(([title, path, body]) => (
              <article key={title}>
                <span>{title}</span>
                <code>{path}</code>
                <p>{body}</p>
              </article>
            ))}
          </Reveal>
          <Reveal className="presentation-source-photo" delay={0.12}>
            <FigurePhoto caption="实现链路示意：页面操作经过接口、权限校验和服务层后进入数据库" position="50% 50%" src={generatedWorkflow} />
            <div className="presentation-source-lines">
              <span>页面入口</span>
              <span>接口请求</span>
              <span>权限校验</span>
              <span>服务处理</span>
              <span>数据库读写</span>
              <span>结果返回</span>
            </div>
          </Reveal>
        </div>
      </Slide>

      <Slide
        id="testing"
        eyebrow="13 测试分析"
        title="测试重点放在可用性、权限生效、异常提示和安全审计"
        intro="测试内容覆盖登录认证、学生档案、敏感字段、成绩审核、考勤请假、毕业复核和未授权访问，重点验证业务闭环与安全控制是否生效。"
        transition="ribbon"
      >
        <Reveal className="presentation-testing-layout">
          <div className="presentation-test-table">
            <table>
              <thead>
                <tr>
                  <th>测试对象</th>
                  <th>接口或权限点</th>
                  <th>验证重点</th>
                  <th>结果</th>
                </tr>
              </thead>
              <tbody>
                {testRows.map((row) => (
                  <tr key={row[0]}>
                    <td>{row[0]}</td>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                    <td>
                      <span>{row[3]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="presentation-test-summary">
            <Table2 className="h-6 w-6" />
            <h3>异常与安全测试结论</h3>
            <p>
              未登录访问会进入登录链路；缺少权限无法进入受控页面；敏感字段默认脱敏；主动查看敏感字段会写入审计日志；成绩审核、学籍异动和毕业复核均能保留状态记录。
            </p>
            <strong>测试结论：主要功能流程通过验证，权限控制和异常处理具备基本可靠性。</strong>
          </div>
        </Reveal>
      </Slide>

      <Slide
        id="results"
        eyebrow="14 项目成果"
        title="项目完成了从需求、架构、功能、数据到测试的闭环交付"
        intro="根据课程报告的结果概览，系统在架构、基础业务、数据分析、权限安全和构建部署方面均达到期末作品展示要求。"
        transition="lens"
      >
        <Reveal className="presentation-result-grid">
          {resultRows.map(([item, status, desc]) => (
            <article key={item}>
              <CheckCircle2 className="h-5 w-5" />
              <span>{status}</span>
              <h3>{item}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </Reveal>
      </Slide>

      <Slide
        id="conclusion"
        eyebrow="15 总结与改进"
        title="项目结论：系统具备完整业务覆盖、清晰技术架构和可继续扩展的数据基础"
        intro="本项目完成了高校综合管理系统的核心设计与实现，但仍可在自动化测试、真实系统对接、预测分析和移动端体验方面继续完善。"
        tone="dark"
        transition="data"
      >
        <Reveal className="presentation-conclusion-grid">
          <Insight title="业务覆盖较完整" body="从学生档案到毕业离校覆盖主要业务域，能够支撑高校综合管理系统的核心使用场景。" />
          <Insight title="架构边界清晰" body="React 前端、NestJS 后端、Prisma 数据层和 PostgreSQL 数据库职责明确，便于维护和部署。" />
          <Insight title="安全机制明确" body="JWT、RBAC、数据范围、敏感字段脱敏和审计日志构成多层访问控制。" />
          <Insight title="具备分析价值" body="数据看板将成绩、考勤和毕业风险从业务记录转化为管理判断依据。" />
        </Reveal>
        <Reveal className="presentation-next-steps" delay={0.12}>
          <h3>后续优化方向</h3>
          <div>
            <span><Activity /> 补充自动化接口测试与端到端测试，提升回归验证能力</span>
            <span><Sparkles /> 引入成绩趋势预测、考勤异常预警等更深入的数据分析</span>
            <span><Network /> 预留与财务、门禁、图书馆等校内系统的数据对接能力</span>
          </div>
        </Reveal>
      </Slide>
    </main>
  );
}

import {
  cloneElement,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Columns3,
  Database,
  Eye,
  FileWarning,
  Filter,
  GraduationCap,
  Inbox,
  Loader2,
  PanelRightOpen,
  RefreshCw,
  ReceiptText,
  Rows3,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  StretchHorizontal,
  Table2,
  TrendingUp,
  UserRoundCog,
  Users,
  XCircle
} from "lucide-react";
import type { Column, Course, GradeRecord, PageMode, PermissionNode, Student } from "@/types";
import { calcGradePoint, cn, formatPercent } from "@/lib/utils";
import { localizeStatus } from "@/lib/display";
import { runViewTransition } from "@/lib/view-transition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { reportRuntimeError, runSafeAction } from "@/lib/runtime-guard";

function formatDisplayValue(value: unknown, fallback = "--"): string {
  if (value == null || typeof value === "boolean") return fallback;
  if (typeof value === "string") return value.trim() || fallback;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : fallback;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? fallback : value.toISOString().slice(0, 10);
  if (Array.isArray(value)) {
    const items = value.map((item) => formatDisplayValue(item, "")).filter(Boolean);
    return items.length ? items.join(" / ") : fallback;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["name", "label", "title", "value", "text", "id"]) {
      const text = formatDisplayValue(record[key], "");
      if (text) return text;
    }
  }
  return fallback;
}

function safeDisplayNode(value: unknown): ReactNode {
  if (isValidElement(value)) return value;
  if (Array.isArray(value) && value.some((item) => isValidElement(item))) {
    return value.map((item, index) => (
      <span key={index}>
        {index ? " / " : null}
        {isValidElement(item) ? item : formatDisplayValue(item)}
      </span>
    ));
  }
  return formatDisplayValue(value);
}

export function StatusTag({ value }: { value: unknown }) {
  const displayValue = localizeStatus(formatDisplayValue(value));
  const normalized = displayValue.toLowerCase();
  const variant =
    /abnormal|reject|cancel|drop|absent|conflict|arrears|fail|error|danger/.test(normalized) ||
    /异常|驳回|撤销|退学|旷课|冲突|欠费|失败/.test(displayValue)
      ? "red"
      : /pending|warning|late|leave|pause|full/.test(normalized) || /待|预警|迟到|请假|休学|已满/.test(displayValue)
        ? "warning"
      : /pass|normal|ok|active|read|publish|graduation|approved|success/.test(normalized) ||
            /通过|正常|在读|发布|毕业|成功|已通过/.test(displayValue)
          ? "success"
        : "default";
  return <Badge variant={variant}>{displayValue}</Badge>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <section className="nothing-panel relative overflow-hidden p-2.5 sm:p-3.5">
      <div className="dot-matrix absolute right-2 top-2.5 h-12 w-24 opacity-30 sm:right-3.5 sm:h-14 sm:w-36 sm:opacity-40" />
      <div className="relative flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold tracking-normal text-[#D71920]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D71920]" />
            {eyebrow}
          </div>
          <h1 className="text-[20px] font-[680] leading-tight text-[#111111] sm:text-[24px]">{title}</h1>
          <p className="mt-1 max-w-3xl text-[12px] leading-5 text-[#6F6F68] sm:text-[13px]">{description}</p>
        </div>
        {actions ? <div className="relative flex min-w-0 flex-wrap items-center gap-1.5 overflow-x-auto scrollbar-thin empty:hidden">{actions}</div> : null}
      </div>
    </section>
  );
}

export function StateSwitcher({ value, onChange }: { value: PageMode; onChange: (mode: PageMode) => void }) {
  if (!import.meta.env.DEV || import.meta.env.VITE_SHOW_STATE_SWITCHER !== "true") {
    return null;
  }

  const modes: Array<{ value: PageMode; label: string; icon: ReactNode }> = [
    { value: "default", label: "数据", icon: <Database className="h-3.5 w-3.5" /> },
    { value: "loading", label: "骨架", icon: <Loader2 className="h-3.5 w-3.5" /> },
    { value: "empty", label: "空态", icon: <Inbox className="h-3.5 w-3.5" /> },
    { value: "noResult", label: "无结果", icon: <Search className="h-3.5 w-3.5" /> },
    { value: "success", label: "成功", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    { value: "failure", label: "失败", icon: <XCircle className="h-3.5 w-3.5" /> },
    { value: "forbidden", label: "无权限", icon: <ShieldAlert className="h-3.5 w-3.5" /> }
  ];
  return (
    <div className="flex max-w-full overflow-x-auto rounded-[7px] border border-[#E5E5E0] bg-white p-1 scrollbar-thin">
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          onClick={() => runSafeAction(() => runViewTransition(() => onChange(mode.value)), "切换页面状态失败")}
          className={cn(
            "flex h-7 shrink-0 items-center gap-1 rounded-[5px] px-2 text-[11px] font-semibold text-[#6F6F68] transition",
            value === mode.value && "bg-[#111111] text-white"
          )}
        >
          {mode.icon}
          {mode.label}
        </button>
      ))}
    </div>
  );
}

export function PageStateBoundary({
  state,
  children,
  emptyTitle = "当前暂无数据",
  noResultTitle = "没有匹配结果"
}: {
  state: PageMode;
  children: ReactNode;
  emptyTitle?: string;
  noResultTitle?: string;
}) {
  if (state === "loading") {
    return (
      <div className="grid gap-4" aria-busy="true">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="nothing-card grid min-h-[88px] gap-3 p-3">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-8 w-8 rounded-[6px]" />
              </div>
              <Skeleton className="h-7 w-20" />
            </div>
          ))}
        </section>

        <section className="nothing-card grid gap-3 p-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="grid gap-2">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="grid grid-cols-[44px_minmax(0,1fr)_92px] items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-3">
                  <Skeleton className="h-8 w-8 rounded-[6px]" />
                  <div className="grid gap-2">
                    <Skeleton className="h-3 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                  <Skeleton className="h-7 w-full" />
                </div>
              ))}
            </div>
            <div className="hidden gap-2 xl:grid">
              <Skeleton className="h-24" />
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
          </div>
        </section>
      </div>
    );
  }

  const stateView: Partial<Record<PageMode, { icon: ReactNode; title: string; text: string }>> = {
    empty: {
      icon: <FileWarning className="h-7 w-7" />,
      title: emptyTitle,
      text: "当前筛选条件下没有记录。"
    },
    noResult: {
      icon: <Search className="h-7 w-7" />,
      title: noResultTitle,
      text: "请调整关键词或筛选条件。"
    },
    success: {
      icon: <CheckCircle2 className="h-7 w-7" />,
      title: "操作已完成",
      text: "数据视图已更新。"
    },
    failure: {
      icon: <XCircle className="h-7 w-7" />,
      title: "操作失败",
      text: "请稍后重试，或检查输入内容。"
    },
    forbidden: {
      icon: <ShieldAlert className="h-7 w-7" />,
      title: "权限不足",
      text: "当前角色无权执行该操作。"
    }
  };

  if (state !== "default") {
    const view = stateView[state];
    return (
      <div className="nothing-card flex min-h-[360px] items-center justify-center p-8">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#E5E5E0] bg-[#F7F7F5] text-[#D71920]">
            {view?.icon}
          </div>
          <h3 className="text-lg font-bold text-[#111111]">{view?.title}</h3>
          <p className="mt-2 text-[13px] leading-6 text-[#6F6F68]">{view?.text}</p>
        </div>
      </div>
    );
  }

  return children;
}

function getSummaryIcon(label: string) {
  if (/费用|欠费|金额/.test(label)) return <ReceiptText className="h-4 w-4" />;
  if (/异常|风险|冲突|退学|缺失|停用|未分配|旷课|驳回|退回|失败/.test(label)) return <AlertTriangle className="h-4 w-4" />;
  if (/审核|审批|复核|待处理|待审核|待复核|待/.test(label)) return <CheckCircle2 className="h-4 w-4" />;
  if (/考勤|出勤|签到|应到|实到|迟到|请假/.test(label)) return <CalendarCheck className="h-4 w-4" />;
  if (/课程|课|教学|学分|学时/.test(label)) return <BookOpenCheck className="h-4 w-4" />;
  if (/毕业|就业/.test(label)) return <GraduationCap className="h-4 w-4" />;
  if (/权限|角色/.test(label)) return <ShieldCheck className="h-4 w-4" />;
  if (/GPA|平均|率|占用|趋势|分析/.test(label)) return <TrendingUp className="h-4 w-4" />;
  if (/用户|账号|教师|学生|人数|人次|总数|在读|休学|启用|确认/.test(label)) return <Users className="h-4 w-4" />;
  if (/数据|结构/.test(label)) return <BarChart3 className="h-4 w-4" />;
  if (/档案|维护/.test(label)) return <UserRoundCog className="h-4 w-4" />;
  return <CircleDot className="h-4 w-4" />;
}

export function SummaryCard({
  label,
  value,
  delta,
  icon,
  tone = "black",
  onClick
}: {
  label: string;
  value: string | number;
  delta?: string;
  icon?: ReactNode;
  tone?: "black" | "red" | "muted";
  onClick?: () => void;
}) {
  const iconNode = icon ?? getSummaryIcon(label);

  return (
    <button
      type="button"
      onClick={() => runSafeAction(() => onClick?.(), "打开指标失败，请重试")}
      className="nothing-card group flex min-h-[78px] w-full flex-col items-start justify-between p-2.5 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[#111111] sm:min-h-[88px]"
    >
      <div className="flex w-full items-center justify-between">
        <span className="text-[12px] font-semibold text-[#6F6F68]">{label}</span>
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-[6px] border [&_svg]:block [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
            tone === "red" ? "border-[#D71920]/25 text-[#D71920]" : "border-[#E5E5E0] text-[#111111]"
          )}
        >
          {iconNode}
        </span>
      </div>
      <div>
        <div className="font-mono-num text-[20px] font-bold leading-none text-[#111111] sm:text-[24px]">{value}</div>
        {delta ? <div className="mt-1 text-[11px] font-semibold text-[#D71920]">{delta}</div> : null}
      </div>
    </button>
  );
}

export function FilterPanel({
  children,
  advanced,
  title = "筛选条件"
}: {
  children: ReactNode;
  advanced?: ReactNode;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="nothing-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E0] bg-[#F7F7F5] px-3 py-2">
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#111111]">
          <Filter className="h-4 w-4 text-[#D71920]" />
          {title}
        </div>
        {advanced ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen((v) => !v)}>
            <SlidersHorizontal className="h-4 w-4" />
            高级筛选
            <ChevronDown className={cn("h-3.5 w-3.5 transition", open && "rotate-180")} />
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 p-3 [&>button]:shrink-0 [&>input]:min-w-[220px] [&>input]:flex-1 [&>label]:min-w-[180px] [&>label]:flex-1">
        {children}
      </div>
      {advanced && open ? (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E5E5E0] bg-[#FBFBFA] p-3 [&>button]:shrink-0 [&>input]:min-w-[220px] [&>input]:flex-1 [&>label]:min-w-[180px] [&>label]:flex-1">
          {advanced}
        </div>
      ) : null}
    </section>
  );
}

export function ActionToolbar({ children }: { children: ReactNode }) {
  return <div className="nothing-card flex flex-col items-stretch justify-between gap-2 p-2.5 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}

function isTableActionTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && !!target.closest("button, a, input, select, textarea, [role='button'], [role='checkbox']");
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  title,
  onRowClick,
  onRowDoubleClick,
  bulkActions,
  pageSize = 8
}: {
  data: T[];
  columns: Column<T>[];
  title?: string;
  onRowClick?: (row: T) => void | Promise<void>;
  onRowDoubleClick?: (row: T) => void | Promise<void>;
  bulkActions?: Array<{ label: string; onClick: (rows: T[], ids: string[]) => void | Promise<void>; icon?: ReactNode }>;
  pageSize?: number;
}) {
  const [page, setPage] = useState(1);
  const [density, setDensity] = useState<"compact" | "standard">("standard");
  const [selected, setSelected] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [selectionScope, setSelectionScope] = useState<"all" | "selected">("all");

  const selectedRows = useMemo(() => data.filter((row) => selected.includes(row.id)), [data, selected]);
  const tableData = selectionScope === "selected" ? selectedRows : data;
  const visibleColumns = columns.filter((column) => !hidden.includes(column.key));
  const hiddenColumns = columns.filter((column) => hidden.includes(column.key));
  const visibleColumnCount = visibleColumns.length;
  const totalColumnCount = columns.length;
  const hasHiddenColumns = hiddenColumns.length > 0;
  const hiddenColumnNames = hiddenColumns.map((column) => column.header);
  const columnStatusText = hasHiddenColumns
    ? `已显示 ${visibleColumnCount}/${totalColumnCount}，隐藏 ${hiddenColumnNames.join("、")}`
    : `已显示全部 ${totalColumnCount} 列`;
  const tableMinWidth = Math.max(420, 58 + visibleColumns.length * 118);
  const pageCount = Math.max(1, Math.ceil(tableData.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageData = tableData.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const allChecked = pageData.length > 0 && pageData.every((row) => selected.includes(row.id));
  const selectedCount = selectedRows.length;
  const hasSelection = selectedCount > 0;

  useEffect(() => {
    setSelected((value) => value.filter((id) => data.some((row) => row.id === id)));
  }, [data]);

  useEffect(() => {
    setPage(1);
  }, [data, selectionScope]);

  useEffect(() => {
    if (selectedRows.length === 0 && selectionScope === "selected") {
      setSelectionScope("all");
    }
  }, [selectedRows.length, selectionScope]);

  const togglePage = (checked: boolean | "indeterminate") => {
    if (checked) {
      setSelected((value) => Array.from(new Set([...value, ...pageData.map((row) => row.id)])));
      return;
    }
    setSelected((value) => value.filter((id) => !pageData.some((row) => row.id === id)));
  };

  const clearSelection = () => {
    setSelected([]);
    setSelectionScope("all");
  };

  const toggleSelectionScope = () => {
    if (!hasSelection) return;
    setSelectionScope((value) => (value === "selected" ? "all" : "selected"));
  };

  const resetColumns = () => setHidden([]);

  const toggleColumnVisibility = (columnKey: string, checked: boolean | "indeterminate") => {
    setHidden((value) => {
      if (checked) {
        return value.filter((key) => key !== columnKey);
      }

      const isVisible = !value.includes(columnKey);
      if (isVisible && columns.length - value.length <= 1) {
        return value;
      }

      return value.includes(columnKey) ? value : [...value, columnKey];
    });
  };
  const openRow = (row: T) => runSafeAction(() => onRowClick?.(row), "打开记录失败，请重试");
  const openRowDetail = (row: T) => runSafeAction(() => onRowDoubleClick?.(row), "打开详情失败，请重试");

  return (
    <section className="nothing-card data-table-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E0] p-2.5">
        <div className="flex items-center gap-2 text-[13px] font-bold">
          <Table2 className="h-4 w-4 text-[#D71920]" />
          {formatDisplayValue(title, "数据表")}
          <span className="font-mono-num text-[11px] text-[#6F6F68]">已选 {selected.length}</span>
          <span className="hidden text-[11px] font-semibold text-[#6F6F68] sm:inline-flex">显示 {visibleColumnCount}/{totalColumnCount} 列</span>
          {selectionScope === "selected" ? (
            <span className="rounded-[999px] bg-[#FFF3D6] px-2 py-1 text-[11px] font-bold text-[#8A5B00]">只看已选</span>
          ) : null}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button variant={density === "compact" ? "default" : "secondary"} size="sm" onClick={() => setDensity("compact")}>
            <Rows3 className="h-4 w-4" />
            紧凑
          </Button>
          <Button variant={density === "standard" ? "default" : "secondary"} size="sm" onClick={() => setDensity("standard")}>
            <StretchHorizontal className="h-4 w-4" />
            标准
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant={hasHiddenColumns ? "default" : "secondary"}
                size="sm"
                title={columnStatusText}
                aria-label={columnStatusText}
                className="min-w-[124px] justify-between"
              >
                <Columns3 className="h-4 w-4" />
                列配置
                <span
                  className={cn(
                    "rounded-[5px] px-1.5 py-0.5 font-mono-num text-[11px] leading-none",
                    hasHiddenColumns ? "bg-white/15 text-white" : "bg-[#F4F4F0] text-[#111111]"
                  )}
                >
                  {visibleColumnCount}/{totalColumnCount}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={6}
              className="z-50 w-[290px] rounded-[8px] border border-[#D8D8D2] bg-white p-1 shadow-xl"
            >
              <div className="px-2 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#111111]">
                      <Columns3 className="h-3.5 w-3.5 text-[#D71920]" />
                      列配置
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#6F6F68]">已显示 {visibleColumnCount} / {totalColumnCount} 列</div>
                  </div>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      runSafeAction(resetColumns, "恢复列配置失败");
                    }}
                    disabled={!hasHiddenColumns}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[5px] border border-[#E5E5E0] px-2 text-[11px] font-bold text-[#111111] transition hover:bg-[#F4F4F0] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RefreshCw className="h-3 w-3" />
                    全部显示
                  </button>
                </div>
                <div className="mt-2 rounded-[6px] bg-[#F7F7F5] px-2 py-1.5 text-[11px] leading-5 text-[#6F6F68]" title={columnStatusText}>
                  {hasHiddenColumns ? `已隐藏：${hiddenColumnNames.join("、")}` : "所有列都在表格中显示"}
                </div>
              </div>
              <DropdownMenuSeparator className="my-1 h-px bg-[#E5E5E0]" />
              {columns.map((column) => {
                const columnHidden = hidden.includes(column.key);
                const isLastVisibleColumn = !columnHidden && visibleColumnCount <= 1;

                return (
                  <DropdownMenuCheckboxItem
                    key={column.key}
                    checked={!columnHidden}
                    disabled={isLastVisibleColumn}
                    onSelect={(event) => event.preventDefault()}
                    onCheckedChange={(checked) => runSafeAction(() => toggleColumnVisibility(column.key, checked), "调整列配置失败")}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-[6px] px-2 py-2 text-[12px] font-semibold outline-none transition hover:bg-[#F4F4F0] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45",
                      !columnHidden && "bg-[#F7F7F5] text-[#111111]"
                    )}
                    title={isLastVisibleColumn ? "至少保留一列显示" : columnHidden ? "当前隐藏，点击显示" : "当前显示，点击隐藏"}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border",
                        columnHidden ? "border-[#CFCFCA] bg-white text-transparent" : "border-[#111111] bg-[#111111] text-white"
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{column.header}</span>
                    <span
                      className={cn(
                        "rounded-[999px] px-1.5 py-0.5 text-[10px] font-bold",
                        columnHidden ? "bg-[#EFEFEB] text-[#77776F]" : "bg-[#111111] text-white"
                      )}
                    >
                      {columnHidden ? "隐藏" : "显示"}
                    </span>
                  </DropdownMenuCheckboxItem>
                );
              })}
              <DropdownMenuSeparator className="my-1 h-px bg-[#E5E5E0]" />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {hasSelection ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E5E0] bg-[#FFF8E8] px-2.5 py-2 text-[11px] text-[#6F6F68]">
          <span className="inline-flex h-6 items-center gap-1 rounded-[5px] border border-[#E8D7A5] bg-white px-2 font-bold text-[#111111]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#D71920]" />
            已选择
          </span>
          <span className="font-semibold text-[#2E2E2A]">
            已勾选 <b className="font-mono-num">{selectedCount}</b> 条，可批量处理或临时只看已选记录。
          </span>
          <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
            <button
              type="button"
              onClick={() => runSafeAction(toggleSelectionScope, "切换选择视图失败")}
              className={cn(
                "inline-flex h-7 items-center rounded-[5px] border px-2 font-bold transition",
                selectionScope === "selected" ? "border-[#111111] bg-[#111111] text-white" : "border-[#D8D8D2] bg-white text-[#111111] hover:bg-[#F4F4F0]"
              )}
            >
              {selectionScope === "selected" ? "查看全部" : "只看已选"}
            </button>
            {bulkActions?.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => runSafeAction(() => action.onClick(selectedRows, selected), `${action.label}失败，请重试`)}
                className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[#D8D8D2] bg-white px-2 font-bold text-[#111111] transition hover:bg-[#F4F4F0]"
              >
                {action.icon}
                {action.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => runSafeAction(clearSelection, "清空选择失败")}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[#D8D8D2] bg-white px-2 font-bold text-[#111111] transition hover:bg-[#F4F4F0]"
            >
              <XCircle className="h-3.5 w-3.5" />
              清空选择
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E5E0] bg-[#FBFBFA] px-2.5 py-2 text-[11px] text-[#6F6F68]">
        <span className="inline-flex h-6 items-center gap-1 rounded-[5px] border border-[#E5E5E0] bg-white px-2 font-bold text-[#111111]">
          <Eye className="h-3.5 w-3.5 text-[#D71920]" />
          列状态
        </span>
        <span className="font-semibold text-[#2E2E2A]">
          {hasHiddenColumns ? `显示 ${visibleColumnCount}/${totalColumnCount}` : `全部 ${totalColumnCount} 列已显示`}
        </span>
        {hasHiddenColumns ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {hiddenColumns.map((column) => (
              <span key={column.key} className="max-w-[180px] truncate rounded-[999px] bg-[#EFEFEB] px-2 py-1 font-semibold text-[#6F6F68]" title={column.header}>
                隐藏：{column.header}
              </span>
            ))}
          </div>
        ) : (
          <span className="rounded-[999px] bg-[#ECF7EE] px-2 py-1 font-bold text-[#247344]">无隐藏列</span>
        )}
        {hasHiddenColumns ? (
          <button
            type="button"
            onClick={() => runSafeAction(resetColumns, "恢复列配置失败")}
            className="inline-flex h-6 items-center gap-1 rounded-[5px] border border-[#D8D8D2] bg-white px-2 font-bold text-[#111111] transition hover:bg-[#F4F4F0] sm:ml-auto"
          >
            <RefreshCw className="h-3 w-3" />
            恢复全部列
          </button>
        ) : null}
      </div>

      <div className="grid gap-2.5 p-2.5 md:hidden">
        {pageData.length ? pageData.map((row) => (
          <article
            key={row.id}
            onClick={(event) => {
              if (isTableActionTarget(event.target)) return;
              openRow(row);
            }}
            onDoubleClick={() => openRowDetail(row)}
            role={onRowClick || onRowDoubleClick ? "button" : undefined}
            tabIndex={onRowClick || onRowDoubleClick ? 0 : undefined}
            onKeyDown={(event) => {
              if (!onRowClick || isTableActionTarget(event.target)) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openRow(row);
              }
            }}
            className={cn(
              "rounded-[8px] border border-[#E5E5E0] bg-white p-2.5 transition hover:border-[#111111]",
              (onRowClick || onRowDoubleClick) && "cursor-pointer"
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-3 border-b border-[#E5E5E0] pb-2">
              <Checkbox
                checked={selected.includes(row.id)}
                onCheckedChange={(checked) =>
                  runSafeAction(() => setSelected((value) => (checked ? [...value, row.id] : value.filter((id) => id !== row.id))), "选择记录失败")
                }
                aria-label="选择当前行"
                onClick={(event) => event.stopPropagation()}
              />
              <span className="font-mono-num text-[11px] font-bold text-[#6F6F68]">#{row.id}</span>
            </div>
            <div className="grid gap-2">
              {visibleColumns.map((column) => (
                <div key={column.key} className="grid gap-1 rounded-[6px] bg-[#F7F7F5] p-2">
                  <span className="text-[10px] font-bold text-[#6F6F68]">{column.header}</span>
                  <div className="min-w-0 text-[13px] font-medium text-[#2E2E2A]">{safeDisplayNode(column.render(row))}</div>
                </div>
              ))}
            </div>
          </article>
        )) : (
          <div className="rounded-[8px] border border-dashed border-[#D8D8D2] bg-[#FBFBFA] p-6 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#E5E5E0] bg-white text-[#D71920]">
              <Search className="h-4 w-4" />
            </div>
            <div className="text-[13px] font-bold text-[#111111]">当前筛选没有匹配记录</div>
            <p className="mt-1 text-[12px] text-[#6F6F68]">筛选栏仍会保留，可以直接调整关键词或条件继续查询。</p>
          </div>
        )}
      </div>

      <div className="data-table-scroll hidden overflow-x-auto scrollbar-thin md:block">
        {pageData.length ? (
          <table className="w-full border-collapse text-left text-[12px]" style={{ minWidth: `${tableMinWidth}px` }}>
          <thead className="bg-[#F7F7F5] text-[#6F6F68]">
            <tr>
              <th className="w-12 border-b border-[#E5E5E0] px-3 py-3">
                <Checkbox checked={allChecked} onCheckedChange={(checked) => runSafeAction(() => togglePage(checked), "选择当前页失败")} aria-label="选择当前页全部记录" />
              </th>
              {visibleColumns.map((column) => (
                <th key={column.key} className={cn("whitespace-nowrap border-b border-[#E5E5E0] px-3 py-3 font-bold", column.className)}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageData.map((row) => (
              <tr
                key={row.id}
                onClick={(event) => {
                  if (isTableActionTarget(event.target)) return;
                  openRow(row);
                }}
                onDoubleClick={() => openRowDetail(row)}
                tabIndex={onRowClick || onRowDoubleClick ? 0 : undefined}
                onKeyDown={(event) => {
                  if (!onRowClick || isTableActionTarget(event.target)) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openRow(row);
                  }
                }}
                className={cn(
                  "transition duration-[120ms] hover:bg-[#F4F4F0]",
                  (onRowClick || onRowDoubleClick) && "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                )}
              >
                <td className={cn("w-12 border-b border-[#E5E5E0] px-3", density === "compact" ? "py-2" : "py-3")}>
                  <Checkbox
                    checked={selected.includes(row.id)}
                    onCheckedChange={(checked) =>
                      runSafeAction(() => setSelected((value) => (checked ? [...value, row.id] : value.filter((id) => id !== row.id))), "选择记录失败")
                    }
                    aria-label="选择当前行"
                    onClick={(event) => event.stopPropagation()}
                  />
                </td>
                {visibleColumns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "whitespace-nowrap border-b border-[#E5E5E0] px-3 align-middle text-[#2E2E2A]",
                      density === "compact" ? "py-2" : "py-3",
                      column.className
                    )}
                  >
                    {safeDisplayNode(column.render(row))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          </table>
        ) : (
          <div className="flex min-h-[220px] items-center justify-center p-6">
            <div className="max-w-sm text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[8px] border border-[#E5E5E0] bg-white text-[#D71920]">
                <Search className="h-5 w-5" />
              </div>
              <div className="text-[14px] font-bold text-[#111111]">当前筛选没有匹配记录</div>
              <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">筛选栏和列配置会继续保留，调整学号、院系或其它条件即可重新显示结果。</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col items-stretch justify-between gap-2 p-2.5 text-[12px] text-[#6F6F68] sm:flex-row sm:items-center">
        <span>
          共 <b className="font-mono-num text-[#111111]">{tableData.length}</b> 条，第 {currentPage} / {pageCount} 页
          {selectionScope === "selected" ? <span className="ml-1 text-[#8A5B00]">只看已选</span> : null}
        </span>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Button variant="secondary" size="sm" disabled={currentPage <= 1} onClick={() => setPage((v) => v - 1)}>
            <ArrowLeft className="h-4 w-4" />
            上一页
          </Button>
          <Button variant="secondary" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage((v) => v + 1)}>
            下一页
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

export function DetailDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  width = "min(94vw, 680px)"
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  width?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        style={{ width: `min(100vw, ${width})`, maxWidth: `min(100vw, ${width})` }}
        className="detail-drawer flex flex-col overflow-hidden bg-[var(--card)]"
      >
        <SheetHeader className="detail-drawer-header shrink-0 bg-[var(--card)]/95 px-4 py-4 pr-12 backdrop-blur sm:px-5">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span className="text-[11px] font-bold text-[var(--accent)]">详情面板</span>
          </div>
          <SheetTitle className="text-[19px] font-black leading-tight text-[var(--foreground)]">{title}</SheetTitle>
          {description ? <SheetDescription className="mt-1 text-[13px] leading-5 text-[var(--muted)]">{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="detail-drawer-body min-h-0 flex-1 overflow-y-auto p-3.5 scrollbar-thin sm:p-4.5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "确认",
  onConfirm,
  danger,
  confirmTestId
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmText?: string;
  onConfirm: () => unknown | Promise<unknown>;
  danger?: boolean;
  confirmTestId?: string;
}) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) setSubmitting(false);
  }, [open]);

  const confirm = () => {
    if (submitting) return;
    setSubmitting(true);
    void (async () => {
      try {
        await onConfirm();
        onOpenChange(false);
      } catch (error) {
        reportRuntimeError(error, `${confirmText}失败，请重试`);
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !submitting && onOpenChange(nextOpen)}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">{title}</DialogTitle>
          <DialogDescription className="text-[13px] leading-6 text-[#6F6F68]">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" disabled={submitting} onClick={() => onOpenChange(false)}>
            <XCircle className="h-4 w-4" />
            取消
          </Button>
          <Button
            variant={danger ? "destructive" : "default"}
            disabled={submitting}
            onClick={confirm}
            data-testid={confirmTestId}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {submitting ? "处理中" : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ApprovalTimeline({ items }: { items: Array<{ node: string; actor: string; time: string; result: string }> }) {
  return (
    <div className="grid gap-3">
      {items.map((item, index) => (
        <div key={`${item.node}-${index}`} className="grid grid-cols-[20px_1fr] gap-3">
          <div className="flex flex-col items-center">
            <span className={cn("h-3 w-3 rounded-full", /pending|待/.test(item.result) ? "bg-[#D71920]" : "bg-[#111111]")} />
            {index < items.length - 1 ? <span className="mt-1 h-full w-px bg-[#E5E5E0]" /> : null}
          </div>
          <div className="nothing-card p-3">
            <div className="flex items-center justify-between gap-2">
              <b className="text-[13px]">{item.node}</b>
              <StatusTag value={item.result} />
            </div>
            <p className="mt-1 text-[12px] text-[#6F6F68]">
              {item.actor} / {item.time}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function StudentIdentityCard({
  student,
  actions,
  className
}: {
  student: Student;
  actions?: ReactNode;
  className?: string;
}) {
  const studentName = formatDisplayValue(student.name, "未知学生");
  const avatarTone = formatDisplayValue(student.avatarTone, "#111111");
  const gpa = Number(student.gpa);
  const credits = Number(student.credits);
  const attendanceAlerts = Number(student.attendanceAlerts);
  const feeDue = Number(student.feeDue);
  return (
    <aside className={cn("nothing-card w-full p-3.5", className)}>
      <div className="flex items-start gap-3">
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] text-xl font-bold text-white"
          style={{ background: avatarTone }}
        >
          {studentName.slice(0, 1)}
        </div>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{studentName}</h2>
          <p className="font-mono-num text-[12px] text-[#6F6F68]">{formatDisplayValue(student.id)}</p>
          <div className="mt-2">
            <StatusTag value={student.status} />
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
        {[
          ["GPA", Number.isFinite(gpa) ? gpa.toFixed(2) : "--"],
          ["已修学分", Number.isFinite(credits) ? credits : "--"],
          ["考勤异常", Number.isFinite(attendanceAlerts) ? attendanceAlerts : "--"],
          ["欠费状态", Number.isFinite(feeDue) && feeDue > 0 ? `${feeDue}` : "0"]
        ].map(([label, value]) => (
          <div key={label} className="rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-2">
            <p className="text-[#6F6F68]">{label}</p>
            <b className="font-mono-num text-[#111111]">{safeDisplayNode(value)}</b>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-1.5 border-t border-[#E5E5E0] pt-3 text-[12px]">
        <p>
          <span className="text-[#6F6F68]">院系专业：</span>
          {formatDisplayValue(student.department)}/{formatDisplayValue(student.major)}
        </p>
        <p>
          <span className="text-[#6F6F68]">班级：</span>
          {formatDisplayValue(student.className)}
        </p>
        <p>
          <span className="text-[#6F6F68]">辅导员：</span>
          {formatDisplayValue(student.counselor)}
        </p>
      </div>
      {actions ? <div className="mt-3 grid gap-2">{actions}</div> : null}
    </aside>
  );
}

export function CourseCard({
  course,
  selected,
  onToggle
}: {
  course: Course;
  selected: boolean;
  onToggle: () => void;
}) {
  const full = course.selected >= course.capacity;
  const conflict = /冲突|鍐茬獊|conflict/i.test(course.status);
  return (
    <article className={cn("nothing-card p-3 transition duration-150 hover:-translate-y-0.5", conflict && "border-[#D71920]")}>
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <div className="font-mono-num text-[11px] font-bold text-[#D71920]">{course.code}</div>
          <h3 className="mt-0.5 text-[15px] font-bold leading-5">{course.name}</h3>
          <p className="mt-0.5 text-[11px] leading-4 text-[#6F6F68]">
            {course.teacher} / {course.time} / {course.place}
          </p>
        </div>
        <StatusTag value={selected ? "已选" : full ? "已满" : conflict ? "冲突" : course.type} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-[#6F6F68]">
        <span>{course.credit} 学分</span>
        <span>{course.hours} 学时</span>
        <span>
          剩余 <b className="font-mono-num text-[#111111]">{Math.max(0, course.capacity - course.selected)}</b>
        </span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-[#EFEFEB]">
        <div
          className={cn("h-1.5 rounded-full", course.selected / course.capacity > 0.9 ? "bg-[#D71920]" : "bg-[#111111]")}
          style={{ width: `${Math.min(100, (course.selected / course.capacity) * 100)}%` }}
        />
      </div>
      {course.conflictReason ? <p className="mt-2 text-[11px] font-semibold text-[#D71920]">{course.conflictReason}</p> : null}
      <Button size="sm" className="mt-2.5 h-8 w-full" disabled={(full || conflict) && !selected} variant={selected ? "secondary" : "default"} onClick={onToggle}>
        {selected ? "退课" : "选课"}
      </Button>
    </article>
  );
}

export function ScheduleGrid({
  courses,
  compact = false,
  slots,
  weekMode = "all"
}: {
  courses: Course[];
  compact?: boolean;
  slots?: Array<{ key: string; label: string; timeRange?: string }>;
  weekMode?: "all" | "odd" | "even";
}) {
  const allDays = [
    { indices: [1], label: "周一", aliases: ["周一", "周1", "星期一"], defaultVisible: true },
    { indices: [2], label: "周二", aliases: ["周二", "周2", "星期二"], defaultVisible: true },
    { indices: [3], label: "周三", aliases: ["周三", "周3", "星期三"], defaultVisible: true },
    { indices: [4], label: "周四", aliases: ["周四", "周4", "星期四"], defaultVisible: true },
    { indices: [5], label: "周五", aliases: ["周五", "周5", "星期五"], defaultVisible: true },
    { indices: [6], label: "周六", aliases: ["周六", "周6", "星期六"], defaultVisible: false },
    { indices: [0, 7], label: "周日", aliases: ["周日", "周天", "周0", "周7", "星期日", "星期天"], defaultVisible: false }
  ];
  const periodRangeMatches = (time: string) =>
    Array.from(time.matchAll(/(\d+)\D+(\d+)/g)).map((match) => ({
      start: Number(match[1]),
      end: Number(match[2])
    }));
  const maxScheduledPeriod = courses.reduce((maxPeriod, course) => {
    const scheduleMax = course.schedules?.reduce((max, schedule) => Math.max(max, schedule.endPeriod), 0) ?? 0;
    const textMax = periodRangeMatches(course.time).reduce((max, range) => Math.max(max, range.end), 0);
    return Math.max(maxPeriod, scheduleMax, textMax);
  }, 12);
  const defaultPeriodLimit = Math.max(12, Math.ceil(maxScheduledPeriod / 2) * 2);
  const defaultSlots: Array<{ key: string; label: string; timeRange?: string }> = Array.from(
    { length: defaultPeriodLimit / 2 },
    (_, index) => {
      const start = index * 2 + 1;
      const end = start + 1;
      return { key: `${start}-${end}节`, label: `${start}-${end}节` };
    }
  );
  const displaySlots = slots && slots.length ? slots : defaultSlots;
  const hasCourseOnDay = (day: (typeof allDays)[number]) =>
    courses.some((course) =>
      course.schedules?.length
        ? course.schedules.some((schedule) => day.indices.includes(schedule.weekday))
        : day.aliases.some((alias) => course.time.includes(alias))
    );
  const days = allDays.filter((day) => day.defaultVisible || hasCourseOnDay(day));
  const firstColumnWidth = compact ? 56 : 76;
  const dayColumnMinWidth = compact ? 160 : 128;
  const minGridWidth = Math.max(compact ? 860 : 720, firstColumnWidth + days.length * dayColumnMinWidth);
  const courseAccent = (course: Course) => {
    if (course.status === "冲突" || course.conflictReason) return "#9B5A50";
    if (course.type === "实践") return "#7B8F71";
    if (course.type === "选修") return "#8C7A55";
    return "#27584F";
  };
  const slotBounds = (slot: { key: string; label: string }) => {
    const match = `${slot.key} ${slot.label}`.match(/(\d+)\D+(\d+)/);
    const start = Number(match?.[1] ?? 0);
    const end = Number(match?.[2] ?? start);
    return { start, end };
  };
  const matchesWeekMode = (schedule: NonNullable<Course["schedules"]>[number]) => {
    if (weekMode === "all") return true;
    const pattern = schedule.weekPattern ?? "";
    if (/单|odd/i.test(pattern)) return weekMode === "odd";
    if (/双|even/i.test(pattern)) return weekMode === "even";
    return true;
  };
  const cellItems = (day: (typeof days)[number], slot: { key: string; label: string }) => {
    const { start, end } = slotBounds(slot);
    return courses.flatMap((course) => {
      if (course.schedules?.length) {
        return course.schedules
          .filter(
            (schedule) =>
              day.indices.includes(schedule.weekday) &&
              schedule.startPeriod <= end &&
              schedule.endPeriod >= start &&
              matchesWeekMode(schedule)
          )
          .map((schedule) => ({ course, schedule }));
      }
      const periodRanges = periodRangeMatches(course.time);
      const hit =
        day.aliases.some((alias) => course.time.includes(alias)) &&
        (periodRanges.length
          ? periodRanges.some((range) => range.start <= end && range.end >= start)
          : course.time.includes(slot.key) || course.time.includes(slot.label));
      return hit
        ? [
            {
              course,
              schedule: {
                weekday: day.indices[0],
                startPeriod: start,
                endPeriod: end,
                place: course.place,
                weekPattern: ""
              }
            }
          ]
        : [];
    });
  };

  return (
    <div className="schedule-grid-shell overflow-x-auto scrollbar-thin">
      <div
        className={cn(
          "schedule-grid-table grid overflow-hidden rounded-[8px] border border-[#DCDCD4] bg-white shadow-[0_10px_28px_rgba(17,17,17,0.04)]",
          compact ? "text-[10px]" : "text-[11px]"
        )}
        style={{
          gridTemplateColumns: `${firstColumnWidth}px repeat(${days.length}, minmax(${dayColumnMinWidth}px, 1fr))`,
          minWidth: `${minGridWidth}px`
        }}
      >
        <div className={cn("schedule-grid-header border-b border-[#DCDCD4] bg-[#F1F1EC] font-bold text-[#111111]", compact ? "px-1 py-1.5" : "px-2.5 py-3")}>
          时间
        </div>
        {days.map((day) => (
          <div
            key={day.label}
            className={cn(
              "schedule-grid-header min-w-0 truncate border-b border-l border-[#DCDCD4] bg-[#F1F1EC] text-center font-bold text-[#111111]",
              compact ? "px-1 py-2" : "px-2.5 py-3"
            )}
          >
            {day.label}
          </div>
        ))}
        {displaySlots.map((slot) => {
          const { start, end } = slotBounds(slot);
          return (
          <div key={slot.key} className="contents">
            <div className={cn("schedule-grid-time border-t border-[#DCDCD4] bg-[#F7F7F5] font-mono-num text-[#111111]", compact ? "px-1 py-1.5" : "px-2 py-3")}>
              <div className="font-bold">{slot.label}</div>
              {slot.timeRange ? <div className={cn("mt-1 text-[#6F6F68]", compact ? "text-[9px]" : "text-[10px]")}>{slot.timeRange}</div> : null}
            </div>
            {days.map((day) => {
              const items = cellItems(day, slot);
              return (
                <div
                  key={`${day.label}-${slot.key}`}
                  className={cn(
                    "min-w-0 border-l border-t border-[#E5E5E0] bg-[#FEFEFC]",
                    compact ? "min-h-14 p-0.5" : "min-h-[112px] p-2"
                  )}
                >
                  {items.length ? (
                    <div className="grid gap-1.5">
                      {items.map(({ course, schedule }, index) => (
                        <div
                          key={`${course.id}-${day.label}-${start}-${end}-${index}`}
                          className={cn(
                            "schedule-course-card min-w-0 rounded-[7px] border border-[#D8D8D2] bg-white shadow-[0_6px_16px_rgba(17,17,17,0.05)]",
                            compact ? "p-1" : "p-2"
                          )}
                          style={{ ["--course-accent" as string]: courseAccent(course), boxShadow: `inset 3px 0 0 ${courseAccent(course)}, 0 6px 16px rgba(17,17,17,0.05)` }}
                        >
                          <div className="flex min-w-0 items-start justify-between gap-1.5">
                            <b className={cn("block min-w-0 break-words text-[#111111]", compact ? "line-clamp-2 text-[10px] leading-3" : "line-clamp-3 text-[12px] leading-4")}>{course.name}</b>
                            {schedule.weekPattern ? (
                              <span className="shrink-0 rounded-full border border-[#E5E5E0] px-1.5 py-0.5 text-[9px] font-semibold text-[#6F6F68]">
                                {schedule.weekPattern}
                              </span>
                            ) : null}
                          </div>
                          <span className={cn("mt-1 block break-words text-[#6F6F68]", compact ? "line-clamp-2 leading-3" : "line-clamp-2 leading-4")}>{schedule.place || course.place || "--"}</span>
                          {!compact ? (
                            <span className="mt-1 block break-words text-[10px] leading-4 text-[#8A8A84]">
                              {course.teacher || "--"} · 第{schedule.startPeriod}-{schedule.endPeriod}节
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="block h-full min-h-10 rounded-[6px] border border-dashed border-[#ECECE6]" />
                  )}
                </div>
              );
            })}
          </div>
          );
        })}
      </div>
    </div>
  );
}

export function GradeInputTable({
  records,
  onRecordChange,
  weights = { regular: 30, midterm: 20, final: 50, experiment: 0 }
}: {
  records: GradeRecord[];
  onRecordChange?: (record: GradeRecord) => void;
  weights?: { regular: number; midterm: number; final: number; experiment: number };
}) {
  const [rows, setRows] = useState(records.slice(0, 12));

  useEffect(() => {
    setRows(records.slice(0, 12));
  }, [records]);

  const updateScore = (id: string, key: keyof Pick<GradeRecord, "regular" | "midterm" | "final" | "experiment">, value: number) => {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, [key]: Math.max(0, Math.min(100, value || 0)) };
        onRecordChange?.(next);
        return next;
      })
    );
  };

  const focusNext = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" && event.key !== "Tab") return;
    const cells = Array.from(document.querySelectorAll<HTMLInputElement>("[data-grade-cell]"));
    const index = cells.indexOf(event.currentTarget);
    if (event.key === "Enter") event.preventDefault();
    cells[index + 1]?.focus();
    cells[index + 1]?.select();
  };

  const handlePaste = (text: string) => {
    const matrix = text
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(/\t/).map((value) => Number(value)));
    if (!matrix.length || matrix[0].length < 3 || Number.isNaN(matrix[0][0])) return false;
    setRows((current) =>
      current.map((row, index) => {
        const line = matrix[index];
        if (!line) return row;
        const next = {
          ...row,
          regular: line[0] ?? row.regular,
          midterm: line[1] ?? row.midterm,
          final: line[2] ?? row.final,
          experiment: line[3] ?? row.experiment
        };
        onRecordChange?.(next);
        return next;
      })
    );
    return true;
  };

  return (
    <div
      className="nothing-card overflow-hidden"
      onPaste={(event) => {
        if (handlePaste(event.clipboardData.getData("text"))) event.preventDefault();
      }}
    >
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[1060px] text-left text-[12px]">
          <thead className="bg-[#F7F7F5] text-[#6F6F68]">
            <tr>
              {["学号", "姓名", "班级", "平时", "期中", "期末", "实验", "总评", "绩点", "是否及格", "异常提示", "备注"].map((head) => (
                <th key={head} className="border-b border-[#E5E5E0] px-3 py-3 font-bold">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const total =
                row.regular * (weights.regular / 100) +
                row.midterm * (weights.midterm / 100) +
                row.final * (weights.final / 100) +
                row.experiment * (weights.experiment / 100);
              const abnormal = total < 60 || row.final < 50 || (weights.experiment > 0 && row.experiment < 60);
              return (
                <tr key={row.id} className="transition duration-[120ms] hover:bg-[#F4F4F0]">
                  <td className="border-b border-[#E5E5E0] px-3 py-2 font-mono-num">{row.studentId}</td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2 font-bold">{row.studentName}</td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2">{row.className}</td>
                  {(["regular", "midterm", "final", "experiment"] as const).map((key) => (
                    <td key={key} className="border-b border-[#E5E5E0] px-2 py-2">
                      <Input
                        data-grade-cell
                        value={row[key]}
                        onChange={(event) => updateScore(row.id, key, Number(event.target.value))}
                        onKeyDown={focusNext}
                        className={cn("h-8 w-16 px-2 font-mono-num", abnormal && key === "final" && "border-[#D71920] text-[#D71920]")}
                      />
                    </td>
                  ))}
                  <td className="border-b border-[#E5E5E0] px-3 py-2 font-mono-num font-bold">{total.toFixed(1)}</td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2 font-mono-num">{calcGradePoint(total).toFixed(1)}</td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2">
                    <StatusTag value={total >= 60 ? "及格" : "不及格"} />
                  </td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2 text-[#D71920]">{abnormal ? "低分风险" : "--"}</td>
                  <td className="border-b border-[#E5E5E0] px-3 py-2">{row.note || "--"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function flattenPermissions(nodes: PermissionNode[]): PermissionNode[] {
  return nodes.flatMap((node) => [node, ...flattenPermissions(node.children ?? [])]);
}

export function PermissionTree({
  nodes,
  checked,
  onChange
}: {
  nodes: PermissionNode[];
  checked: string[];
  onChange: (ids: string[]) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>(nodes.map((node) => node.id));
  const [query, setQuery] = useState("");

  const visibleNodes = useMemo(() => {
    if (!query) return nodes;
    const filterNode = (node: PermissionNode): PermissionNode | null => {
      const children = (node.children ?? []).map(filterNode).filter(Boolean) as PermissionNode[];
      if (node.label.includes(query) || children.length) return { ...node, children };
      return null;
    };
    return nodes.map(filterNode).filter(Boolean) as PermissionNode[];
  }, [nodes, query]);

  const toggle = (node: PermissionNode, value: boolean | "indeterminate") => {
    const ids = flattenPermissions([node]).map((item) => item.id);
    onChange(value ? Array.from(new Set([...checked, ...ids])) : checked.filter((id) => !ids.includes(id)));
  };

  const renderNode = (node: PermissionNode, level = 0): ReactNode => {
    const descendants = flattenPermissions(node.children ?? []);
    const childIds = descendants.map((item) => item.id);
    const allChildrenChecked = childIds.length > 0 && childIds.every((id) => checked.includes(id));
    const someChildrenChecked = childIds.some((id) => checked.includes(id));
    const isChecked = checked.includes(node.id) || allChildrenChecked;
    const checkState = allChildrenChecked || isChecked ? true : someChildrenChecked ? "indeterminate" : false;
    const isExpanded = expanded.includes(node.id);

    return (
      <div key={node.id}>
        <div className="permission-tree-row flex items-center gap-2 rounded-[6px] px-2 py-1.5 hover:bg-[#F4F4F0]" style={{ paddingLeft: 8 + level * 18 }}>
          {node.children?.length ? (
            <button
              type="button"
              className="rounded p-0.5 hover:bg-white"
              onClick={() => runSafeAction(() => setExpanded((value) => (isExpanded ? value.filter((id) => id !== node.id) : [...value, node.id])), "展开权限节点失败")}
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-5" />
          )}
          <Checkbox checked={checkState} onCheckedChange={(value) => runSafeAction(() => toggle(node, value), "切换权限失败")} />
          <span className="text-[13px] font-medium">{node.label}</span>
          {node.highRisk ? <Badge variant="red">高危</Badge> : null}
        </div>
        {isExpanded && node.children?.map((child) => renderNode(child, level + 1))}
      </div>
    );
  };

  return (
    <div className="grid gap-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F68]" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索权限节点" className="pl-9" />
      </div>
      <div className="permission-tree-panel max-h-[520px] overflow-y-auto rounded-[8px] border border-[#E5E5E0] bg-white p-2 scrollbar-thin">
      {visibleNodes.map((node) => renderNode(node))}
      </div>
    </div>
  );
}

export function ChartCard({
  title,
  conclusion,
  children,
  onClick
}: {
  title: string;
  conclusion: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const [chartSize, setChartSize] = useState({ width: 0, height: 0 });
  const chartReady = chartSize.width > 0 && chartSize.height > 0;

  useEffect(() => {
    const element = chartRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      setChartSize((current) => {
        const nextWidth = Math.max(0, Math.floor(rect.width));
        const nextHeight = Math.max(0, Math.floor(rect.height));
        if (current.width === nextWidth && current.height === nextHeight) return current;
        return { width: nextWidth, height: nextHeight };
      });
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(element);
    return () => resizeObserver.disconnect();
  }, []);

  return (
    <section className="nothing-card flex min-h-[236px] flex-col p-3 sm:min-h-[268px]">
      <div className="mb-2.5 flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h3 className="text-[15px] font-bold">{title}</h3>
          <p className="mt-1 text-[12px] leading-5 text-[#6F6F68]">{conclusion}</p>
        </div>
        {onClick ? (
          <Button variant="secondary" size="sm" onClick={onClick}>
            <PanelRightOpen className="h-4 w-4" />
            钻取
          </Button>
        ) : null}
      </div>
      <div ref={chartRef} className="h-[206px] min-w-[1px] w-full overflow-hidden sm:h-[224px]">
        {chartReady && isValidElement(children)
          ? cloneElement(children as ReactElement<{ width?: number; height?: number }>, {
              width: chartSize.width,
              height: chartSize.height
            })
          : null}
      </div>
    </section>
  );
}

export function MetricList({
  title,
  rows,
  onClick
}: {
  title: string;
  rows: Array<{ name: string; value: number | string; meta?: string }>;
  onClick?: (name: string) => void;
}) {
  return (
    <section className="nothing-card p-3">
      <h3 className="mb-2.5 text-[15px] font-bold">{title}</h3>
      <div className="grid gap-1.5">
        {rows.map((row, index) => (
          <button
            type="button"
            key={`${row.name}-${index}`}
            onClick={() => runSafeAction(() => onClick?.(row.name), "打开明细失败，请重试")}
            className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[6px] border border-[#E5E5E0] bg-white p-2 text-left transition hover:bg-[#F4F4F0]"
          >
            <span className="font-mono-num text-[12px] font-bold text-[#D71920]">{String(index + 1).padStart(2, "0")}</span>
            <span>
              <b className="block text-[13px]">{row.name}</b>
              {row.meta ? <small className="text-[#6F6F68]">{row.meta}</small> : null}
            </span>
            <span className="font-mono-num text-sm font-bold">{row.value}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function RefreshButton({ onDone }: { onDone?: () => void }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        setLoading(true);
        window.setTimeout(() => {
          setLoading(false);
          onDone?.();
        }, 520);
      }}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
      刷新
    </Button>
  );
}

export function KeyValueGrid({ rows }: { rows: Array<[string, unknown]> }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="key-value-cell min-w-0 rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
          <p className="mb-1 text-[11px] font-semibold text-[#6F6F68]">{label}</p>
          <div className="min-w-0 break-words text-[13px] font-semibold leading-5 text-[#111111]">{safeDisplayNode(value)}</div>
        </div>
      ))}
    </div>
  );
}

export function SensitiveField({
  label,
  masked,
  value,
  revealed = false,
  onReveal,
  fieldKey,
  confirming = false,
  revealing = false,
  onCancelReveal,
  onConfirmReveal
}: {
  label: string;
  masked: string;
  value?: unknown;
  revealed?: boolean;
  onReveal: () => void;
  fieldKey?: string;
  confirming?: boolean;
  revealing?: boolean;
  onCancelReveal?: () => void;
  onConfirmReveal?: () => void | Promise<void>;
}) {
  const displayValue = revealed ? formatDisplayValue(value, masked) : formatDisplayValue(masked);
  const needsConfirmation = confirming && !revealed;

  return (
    <div className="grid min-h-[78px] gap-2 rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_78px] items-center gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#6F6F68]">{label}</p>
          <p className="break-all font-mono-num text-[13px] font-bold leading-5 text-[#111111]">{displayValue}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-[78px] justify-center"
          disabled={revealed || revealing}
          onClick={onReveal}
          aria-label={`${revealed ? "已查看" : "查看"}${label}`}
          data-testid={fieldKey ? `sensitive-reveal-${fieldKey}` : undefined}
        >
          {revealing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : revealed ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          {revealing ? "读取中" : revealed ? "已查看" : needsConfirmation ? "待确认" : "查看"}
        </Button>
      </div>
      {needsConfirmation ? (
        <div
          className="grid gap-2 rounded-[6px] border border-[#F2C8C8] bg-[#FFF7F7] p-2 text-[12px] leading-5 text-[#6F6F68]"
          data-testid={fieldKey ? `sensitive-confirm-${fieldKey}` : undefined}
        >
          <p>确认查看将写入审计日志，仅限授权场景使用。</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" disabled={revealing} onClick={onCancelReveal}>
              取消
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={revealing}
              onClick={onConfirmReveal}
              data-testid={fieldKey ? `sensitive-confirm-submit-${fieldKey}` : undefined}
            >
              {revealing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              确认查看
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ApprovalActions({ onAction }: { onAction: (action: string, comment: string) => void }) {
  const [comment, setComment] = useState("");
  return (
    <div className="grid gap-3">
      <Textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="请输入审批意见" />
      <div className="flex flex-wrap justify-end gap-2">
        {["通过", "驳回", "转交", "撤销"].map((action) => (
          <Button
            key={action}
            variant={action === "驳回" || action === "撤销" ? "destructive" : action === "通过" ? "default" : "secondary"}
            onClick={() => onAction(action, comment)}
          >
            {action === "通过" ? <CheckCircle2 className="h-4 w-4" /> : null}
            {action === "驳回" ? <XCircle className="h-4 w-4" /> : null}
            {action === "转交" ? <PanelRightOpen className="h-4 w-4" /> : null}
            {action === "撤销" ? <ShieldAlert className="h-4 w-4" /> : null}
            {action}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function PercentBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 rounded-full bg-[#EFEFEB]">
        <div className={cn("h-1.5 rounded-full", value < 80 ? "bg-[#D71920]" : "bg-[#111111]")} style={{ width: `${value}%` }} />
      </div>
      <span className="font-mono-num text-[12px] font-bold">{formatPercent(value)}</span>
    </div>
  );
}

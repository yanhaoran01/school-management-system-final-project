import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpenCheck, Mail, Pencil, Plus, Search, Trash2, UserRoundCog } from "lucide-react";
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
  StateSwitcher,
  StatusTag,
  SummaryCard
} from "@/components/domain/CoreComponents";
import { createTeacher, deleteTeacher, getTeacherOptions, listTeachers, updateTeacher, type SaveTeacherPayload, type TeacherOptions } from "@/lib/api";
import { useRequest } from "@/lib/hooks/use-request";
import { useAuth } from "@/contexts/AuthContext";
import { formatDateTime } from "@/lib/display";
import type { Column, PageMode, Teacher } from "@/types";

const ALL_DEPARTMENT = "ALL";
const ALL_ACTIVE = "ALL";

interface TeacherFormState {
  employeeNo: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  departmentId: string;
  isActive: string;
}

function buildTeacherForm(options: TeacherOptions | null | undefined, teacher?: Teacher | null): TeacherFormState {
  return {
    employeeNo: teacher?.employeeNo ?? "",
    name: teacher?.name ?? "",
    email: teacher?.email ?? "",
    phone: teacher?.phone ?? "",
    title: teacher?.title ?? "讲师",
    departmentId: teacher?.departmentId ?? options?.departments[0]?.id ?? "",
    isActive: teacher?.isActive === false ? "false" : "true"
  };
}

function TeacherForm({
  options,
  teacher,
  submitLabel,
  onSubmit
}: {
  options: TeacherOptions | null | undefined;
  teacher?: Teacher | null;
  submitLabel: string;
  onSubmit: (payload: SaveTeacherPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<TeacherFormState>(() => buildTeacherForm(options, teacher));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(buildTeacherForm(options, teacher));
  }, [options, teacher]);

  const patchForm = (patch: Partial<TeacherFormState>) => setForm((value) => ({ ...value, ...patch }));

  const submit = async () => {
    const payload: SaveTeacherPayload = {
      employeeNo: form.employeeNo.trim(),
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      title: form.title.trim() || undefined,
      departmentId: form.departmentId,
      isActive: form.isActive === "true"
    };

    if (!payload.employeeNo || !payload.name || !payload.email || !payload.departmentId) {
      toast.error("请补全工号、姓名、邮箱和院系");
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
        <Input value={form.employeeNo} onChange={(event) => patchForm({ employeeNo: event.target.value })} placeholder="教师工号" disabled={!!teacher} />
        <Input value={form.name} onChange={(event) => patchForm({ name: event.target.value })} placeholder="教师姓名" />
        <Input value={form.email} onChange={(event) => patchForm({ email: event.target.value })} placeholder="邮箱" />
        <Input value={form.phone} onChange={(event) => patchForm({ phone: event.target.value })} placeholder="联系电话" />
        <Select
          value={form.title}
          onChange={(value) => patchForm({ title: value })}
          aria-label="职称"
          options={["教授", "副教授", "讲师", "实验师", "辅导员"].map((label) => ({ label, value: label }))}
        />
        <Select
          value={form.departmentId}
          onChange={(value) => patchForm({ departmentId: value })}
          aria-label="所属院系"
          options={(options?.departments ?? []).map((item) => ({ label: item.name, value: item.id }))}
        />
        <Select
          value={form.isActive}
          onChange={(value) => patchForm({ isActive: value })}
          aria-label="任职状态"
          options={[
            { label: "在职", value: "true" },
            { label: "停用", value: "false" }
          ]}
        />
      </div>
      <Button onClick={() => void submit()} disabled={saving}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function TeacherManagementPage() {
  const auth = useAuth();
  const canManage = auth.user?.permissions.includes("courses.manage") ?? false;
  const [mode, setMode] = useState<PageMode>("default");
  const [keyword, setKeyword] = useState("");
  const [departmentId, setDepartmentId] = useState(ALL_DEPARTMENT);
  const [active, setActive] = useState(ALL_ACTIVE);
  const [selected, setSelected] = useState<Teacher | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTeacher, setEditTeacher] = useState<Teacher | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const optionsReq = useRequest(() => getTeacherOptions(), []);
  const teachersReq = useRequest(
    async () =>
      (
        await listTeachers({
          page: 1,
          pageSize: 200,
          q: keyword || undefined,
          departmentId: departmentId === ALL_DEPARTMENT ? undefined : departmentId,
          isActive: active === ALL_ACTIVE ? undefined : active
        })
      ).items,
    [keyword, departmentId, active]
  );

  const teachers = teachersReq.data ?? [];
  const displayState: PageMode =
    mode !== "default"
      ? mode
      : teachersReq.loading
        ? "loading"
        : teachersReq.error
          ? "failure"
          : teachers.length === 0
            ? "empty"
            : "default";

  const saveNewTeacher = async (payload: SaveTeacherPayload) => {
    await createTeacher(payload);
    toast.success("新增教师已保存");
    setCreateOpen(false);
    await teachersReq.reload();
  };

  const saveTeacherEdit = async (payload: SaveTeacherPayload) => {
    if (!editTeacher) return;
    const updated = await updateTeacher(editTeacher.id, payload);
    toast.success("教师信息已修改");
    setEditTeacher(null);
    setSelected((current) => (current?.id === updated.id ? updated : current));
    await teachersReq.reload();
  };

  const confirmDeleteTeacher = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTeacher(deleteTarget.id);
      toast.success(`已删除 ${deleteTarget.name} 的教师档案`);
      setDeleteTarget(null);
      setSelected(null);
      await teachersReq.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  const columns: Column<Teacher>[] = [
    { key: "employeeNo", header: "工号", render: (row) => <span className="font-mono-num">{row.employeeNo}</span> },
    {
      key: "name",
      header: "教师姓名",
      render: (row) => (
        <div>
          <b className="block">{row.name}</b>
          <span className="text-[11px] text-[#6F6F68]">{row.title || "--"}</span>
        </div>
      )
    },
    { key: "department", header: "院系", render: (row) => row.department },
    { key: "email", header: "邮箱", render: (row) => row.email },
    { key: "phone", header: "电话", render: (row) => row.phone || "--" },
    { key: "courses", header: "主讲课程", render: (row) => row.primaryCourseCount },
    { key: "classes", header: "辅导班级", render: (row) => row.counselorClassCount },
    { key: "students", header: "指导学生", render: (row) => row.adviseeCount },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> },
    {
      key: "actions",
      header: "操作",
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setSelected(row)}>
            详情
          </Button>
          {canManage ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setEditTeacher(row)}>
                编辑
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setDeleteTarget(row)}>
                删除
              </Button>
            </>
          ) : null}
        </div>
      )
    }
  ];

  const contactColumns: Column<Teacher>[] = [
    { key: "name", header: "教师", render: (row) => <b>{row.name}</b> },
    { key: "department", header: "院系", render: (row) => row.department },
    { key: "title", header: "职称", render: (row) => row.title || "--" },
    { key: "email", header: "邮箱", render: (row) => row.email },
    { key: "phone", header: "电话", render: (row) => row.phone || "--" },
    { key: "status", header: "状态", render: (row) => <StatusTag value={row.status} /> }
  ];

  const activeCount = teachers.filter((teacher) => teacher.isActive).length;
  const courseCount = teachers.reduce((sum, teacher) => sum + teacher.primaryCourseCount, 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="教学管理"
        title="教师管理"
        description="维护教师工号、姓名、院系、职称与联系方式，课程管理会同步展示真实任课教师。"
        actions={<StateSwitcher value={mode} onChange={setMode} />}
      />
      <PageStateBoundary state={displayState}>
        <section className="grid gap-3 md:grid-cols-4">
          <SummaryCard label="教师总数" value={teachers.length} icon={<UserRoundCog className="h-4 w-4" />} />
          <SummaryCard label="在职教师" value={activeCount} />
          <SummaryCard label="停用教师" value={teachers.length - activeCount} tone="red" />
          <SummaryCard label="主讲课程" value={courseCount} icon={<BookOpenCheck className="h-4 w-4" />} />
        </section>

        <FilterPanel>
          <div className="relative xl:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F68]" />
            <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="工号 / 姓名 / 邮箱 / 电话" className="pl-9" />
          </div>
          <Select
            value={departmentId}
            onChange={setDepartmentId}
            aria-label="院系"
            options={[{ label: "全部院系", value: ALL_DEPARTMENT }, ...(optionsReq.data?.departments ?? []).map((item) => ({ label: item.name, value: item.id }))]}
          />
          <Select
            value={active}
            onChange={setActive}
            aria-label="任职状态"
            options={[
              { label: "全部状态", value: ALL_ACTIVE },
              { label: "在职", value: "true" },
              { label: "停用", value: "false" }
            ]}
          />
        </FilterPanel>

        <ActionToolbar>
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                新增教师
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => setContactOpen(true)}>
              <Mail className="h-4 w-4" />
              通讯录视图
            </Button>
          </div>
          <span className="text-[12px] font-semibold text-[#6F6F68]">当前显示 {teachers.length} 条教师记录</span>
        </ActionToolbar>

        <DataTable data={teachers} columns={columns} title="教师档案主表" pageSize={10} onRowClick={setSelected} />
      </PageStateBoundary>

      <DetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title="教师详情"
        description={selected ? `${selected.employeeNo} / ${selected.name}` : undefined}
        width="min(92vw, 700px)"
      >
        {selected ? (
          <div className="grid gap-4">
            <KeyValueGrid
              rows={[
                ["工号", selected.employeeNo],
                ["姓名", selected.name],
                ["院系", selected.department],
                ["职称", selected.title || "--"],
                ["邮箱", selected.email],
                ["电话", selected.phone || "--"],
                ["主讲课程", selected.primaryCourseCount],
                ["辅导班级", selected.counselorClassCount],
                ["指导学生", selected.adviseeCount],
                ["最近更新", formatDateTime(selected.updatedAt)]
              ]}
            />
            {canManage ? (
              <ActionToolbar>
                <div className="flex gap-2">
                  <Button onClick={() => setEditTeacher(selected)}>
                    <Pencil className="h-4 w-4" />
                    编辑教师
                  </Button>
                  <Button variant="destructive" onClick={() => setDeleteTarget(selected)}>
                    <Trash2 className="h-4 w-4" />
                    删除教师
                  </Button>
                </div>
              </ActionToolbar>
            ) : null}
          </div>
        ) : null}
      </DetailDrawer>

      <DetailDrawer
        open={contactOpen}
        onOpenChange={setContactOpen}
        title="教师通讯录"
        description={`当前筛选结果 ${teachers.length} 位教师`}
        width="min(92vw, 920px)"
      >
        <div className="grid gap-4">
          <section className="grid gap-3 sm:grid-cols-3">
            <SummaryCard label="通讯录人数" value={teachers.length} />
            <SummaryCard label="在职教师" value={activeCount} />
            <SummaryCard label="停用账号" value={teachers.length - activeCount} tone="red" />
          </section>
          <DataTable
            data={teachers}
            columns={contactColumns}
            title="教师通讯录"
            pageSize={12}
            onRowClick={(row) => {
              setContactOpen(false);
              setSelected(row);
            }}
          />
        </div>
      </DetailDrawer>

      <DetailDrawer open={createOpen} onOpenChange={setCreateOpen} title="新增教师" description="保存后写入教师档案主库" width="min(92vw, 700px)">
        <TeacherForm options={optionsReq.data} submitLabel="保存教师" onSubmit={saveNewTeacher} />
      </DetailDrawer>
      <DetailDrawer
        open={!!editTeacher}
        onOpenChange={(open) => !open && setEditTeacher(null)}
        title="编辑教师"
        description={editTeacher ? `${editTeacher.employeeNo} / ${editTeacher.name}` : undefined}
        width="min(92vw, 700px)"
      >
        <TeacherForm options={optionsReq.data} teacher={editTeacher} submitLabel="保存修改" onSubmit={saveTeacherEdit} />
      </DetailDrawer>
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="确认删除教师档案"
        description={deleteTarget ? `将删除 ${deleteTarget.name}（${deleteTarget.employeeNo}），相关课程会保留历史教师名称。` : ""}
        confirmText="确认删除"
        onConfirm={() => void confirmDeleteTeacher()}
        danger
      />
    </div>
  );
}

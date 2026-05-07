const statusMap: Record<string, string> = {
  SUBMITTED: "待审核",
  APPROVED: "已通过",
  REJECTED: "已退回",
  PUBLISHED: "已发布",
  DRAFT: "草稿",
  DRAFTED: "草稿",
  PENDING: "待处理",
  SUCCESS: "成功",
  FAILED: "失败",
  FAILURE: "失败",
  NORMAL: "正常",
  IMPORTANT: "重要",
  URGENT: "紧急",
  ACTIVE: "正常",
  CONFLICT: "冲突",
  FULL: "已满",
  LATE: "迟到",
  ABSENT: "旷课",
  LEAVE: "请假",
  PASS: "通过",
  PASSED: "通过",
  FAIL: "未通过",
  UNPAID: "欠费",
  ARREARS: "欠费",
  CANCELLED: "已撤销",
  CANCELED: "已撤销",
  REVOKED: "已撤回",
  READ: "已读",
  UNREAD: "未读",
  DELIVERED: "已投递",
  PENDING_DELIVERY: "待投递",
  WARNING: "预警",
  SUSPENDED: "休学",
  WITHDRAWN: "退学",
  GRADUATED: "毕业",
  ENROLLED: "在读",
  QUALIFIED: "符合",
  ABNORMAL: "异常",
  PENDING_REVIEW: "待复核"
};

const roleMap: Record<string, string> = {
  SUPER_ADMIN: "超级管理员",
  ACADEMIC_ADMIN: "教务管理员",
  COLLEGE_ADMIN: "院系管理员",
  TEACHER: "教师",
  COUNSELOR: "辅导员",
  STUDENT: "学生",
  PARENT: "家长"
};

export function localizeStatus(value: string) {
  if (!value) return "--";
  const normalized = value.trim();
  return statusMap[normalized] ?? statusMap[normalized.toUpperCase()] ?? normalized;
}

export function localizeRole(value: string) {
  if (!value) return "--";
  const normalized = value.trim();
  return roleMap[normalized] ?? roleMap[normalized.toUpperCase()] ?? normalized;
}

export function formatDateTime(value?: string | null, withSeconds = false) {
  if (!value) return "--";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.replace("T", " ").replace(".000Z", "");
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: withSeconds ? "2-digit" : undefined,
    hour12: false
  })
    .format(date)
    .replace(/\//g, "-");
}

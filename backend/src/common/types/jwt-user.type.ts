import { DataScopeType } from '@prisma/client';

export interface JwtDataScope {
  roleCode: string;
  scopeType: DataScopeType;
  scopeValue?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  classId?: string | null;
}

export interface JwtUser {
  userId: string;
  email: string;
  roles: string[];
  permissions: string[];
  dataScopes: JwtDataScope[];
  departmentId?: string | null;
  classId?: string | null;
  teacherId?: string | null;
  studentId?: string | null;
  parentStudentId?: string | null;
  avatarUrl?: string | null;
}

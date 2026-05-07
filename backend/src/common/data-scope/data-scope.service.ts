import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  CourseStatus,
  DataScopeType,
  EnrollmentStatus,
  Prisma,
} from '@prisma/client';
import type { JwtDataScope, JwtUser } from '@/common/types/jwt-user.type';

export const NO_ACCESS_UUID = '00000000-0000-0000-0000-000000000000';

type StudentValues = {
  id?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  classId?: string | null;
};

type CourseValues = {
  id?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  primaryTeacherId?: string | null;
  courseTeachers?: Array<{ teacherId: string | null }>;
};

@Injectable()
export class DataScopeService {
  studentWhere(actor: JwtUser): Prisma.StudentWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.studentScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  teacherWhere(actor: JwtUser): Prisma.TeacherWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.teacherScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  courseWhere(actor: JwtUser): Prisma.CourseWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.courseScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  gradeRecordWhere(actor: JwtUser): Prisma.GradeRecordWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.gradeRecordScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  gradeAuditRequestWhere(actor: JwtUser): Prisma.GradeAuditRequestWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.gradeAuditRequestScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  attendanceSessionWhere(actor: JwtUser): Prisma.AttendanceSessionWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.attendanceSessionScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  attendanceRecordWhere(actor: JwtUser): Prisma.AttendanceRecordWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.attendanceRecordScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  departmentWhere(actor: JwtUser): Prisma.DepartmentWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.departmentScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  majorWhere(actor: JwtUser): Prisma.MajorWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.majorScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  classWhere(actor: JwtUser): Prisma.ClassWhereInput {
    return this.mergeScopes(
      actor,
      (scope) => this.classScopeWhere(scope, actor),
      { id: NO_ACCESS_UUID },
    );
  }

  canManageAnyStudent(actor: JwtUser) {
    return (
      this.hasAllData(actor) ||
      this.activeScopes(actor).some(
        (scope) =>
          scope.scopeType === DataScopeType.DEPARTMENT ||
          scope.scopeType === DataScopeType.CLASS,
      )
    );
  }

  assertStudentValuesInScope(
    actor: JwtUser,
    student: StudentValues,
    code = 'STUDENT_SCOPE_FORBIDDEN',
  ) {
    if (this.studentValuesInScope(actor, student)) return;
    throw new ForbiddenException({
      code,
      message:
        "The target student is outside the current account's data scope.",
    });
  }

  assertCourseValuesInScope(
    actor: JwtUser,
    course: CourseValues,
    code = 'COURSE_SCOPE_FORBIDDEN',
  ) {
    if (this.courseValuesInScope(actor, course)) return;
    throw new ForbiddenException({
      code,
      message: "The target course is outside the current account's data scope.",
    });
  }

  studentValuesInScope(actor: JwtUser, student: StudentValues) {
    return this.activeScopes(actor).some((scope) =>
      this.matchesStudentScope(scope, actor, student),
    );
  }

  courseValuesInScope(actor: JwtUser, course: CourseValues) {
    return this.activeScopes(actor).some((scope) =>
      this.matchesCourseScope(scope, actor, course),
    );
  }

  private activeScopes(actor: JwtUser) {
    return actor.dataScopes ?? [];
  }

  private hasAllData(actor: JwtUser) {
    return this.activeScopes(actor).some(
      (scope) =>
        scope.scopeType === DataScopeType.ALL ||
        scope.scopeType === DataScopeType.ACADEMIC_ALL,
    );
  }

  private mergeScopes<T extends object>(
    actor: JwtUser,
    build: (scope: JwtDataScope) => T | null,
    noAccess: T,
  ): T {
    const wheres: T[] = [];
    for (const scope of this.activeScopes(actor)) {
      const where = build(scope);
      if (!where) continue;
      if (Object.keys(where).length === 0) return {} as T;
      wheres.push(where);
    }
    if (wheres.length === 0) return noAccess;
    if (wheres.length === 1) return wheres[0];
    return { OR: wheres } as T;
  }

  private effectiveDepartmentId(scope: JwtDataScope, actor: JwtUser) {
    return scope.departmentId ?? actor.departmentId ?? null;
  }

  private effectiveMajorId(scope: JwtDataScope) {
    return scope.majorId ?? null;
  }

  private effectiveClassId(scope: JwtDataScope, actor: JwtUser) {
    return scope.classId ?? actor.classId ?? null;
  }

  private boundStudentId(scope: JwtDataScope, actor: JwtUser) {
    if (scope.scopeType === DataScopeType.STUDENT_SELF)
      return actor.studentId ?? null;
    if (scope.scopeType === DataScopeType.PARENT_BOUND)
      return actor.parentStudentId ?? null;
    return null;
  }

  private teacherCourseWhere(teacherId: string): Prisma.CourseWhereInput {
    return {
      OR: [
        { primaryTeacherId: teacherId },
        { courseTeachers: { some: { teacherId, deletedAt: null } } },
      ],
    };
  }

  private departmentBoundWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.StudentWhereInput | null {
    const classId = this.effectiveClassId(scope, actor);
    if (classId) return { classId };
    const majorId = this.effectiveMajorId(scope);
    if (majorId) return { majorId };
    const departmentId = this.effectiveDepartmentId(scope, actor);
    if (departmentId) return { departmentId };
    return null;
  }

  private studentScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.StudentWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT:
        return this.departmentBoundWhere(scope, actor);
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId ? { classId } : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? {
              enrollments: {
                some: {
                  deletedAt: null,
                  status: EnrollmentStatus.ENROLLED,
                  course: this.teacherCourseWhere(actor.teacherId),
                },
              },
            }
          : null;
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId ? { id: studentId } : null;
      }
    }
  }

  private teacherScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.TeacherWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const departmentId = this.effectiveDepartmentId(scope, actor);
        return departmentId ? { departmentId } : null;
      }
      case DataScopeType.CLASS:
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId ? { id: actor.teacherId } : null;
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId ? this.teacherForStudentWhere(studentId) : null;
      }
    }
  }

  private teacherForStudentWhere(studentId: string): Prisma.TeacherWhereInput {
    return {
      OR: [
        {
          primaryCourses: {
            some: {
              deletedAt: null,
              enrollments: {
                some: {
                  studentId,
                  deletedAt: null,
                  status: EnrollmentStatus.ENROLLED,
                },
              },
            },
          },
        },
        {
          courseTeachers: {
            some: {
              deletedAt: null,
              course: {
                deletedAt: null,
                enrollments: {
                  some: {
                    studentId,
                    deletedAt: null,
                    status: EnrollmentStatus.ENROLLED,
                  },
                },
              },
            },
          },
        },
      ],
    };
  }

  private courseScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.CourseWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const majorId = this.effectiveMajorId(scope);
        if (majorId) return { majorId };
        const departmentId = this.effectiveDepartmentId(scope, actor);
        return departmentId ? { departmentId } : null;
      }
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId
          ? { courseClasses: { some: { classId, deletedAt: null } } }
          : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? this.teacherCourseWhere(actor.teacherId)
          : null;
      case DataScopeType.STUDENT_SELF:
        return { status: { not: CourseStatus.DISABLED } };
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId
          ? {
              enrollments: {
                some: {
                  studentId,
                  deletedAt: null,
                  status: EnrollmentStatus.ENROLLED,
                },
              },
            }
          : null;
      }
    }
  }

  private gradeRecordScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.GradeRecordWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const studentWhere = this.departmentBoundWhere(scope, actor);
        const courseWhere = this.courseScopeWhere(scope, actor);
        if (!studentWhere && !courseWhere) return null;
        return {
          OR: [
            studentWhere ? { student: studentWhere } : {},
            courseWhere ? { course: courseWhere } : {},
          ],
        };
      }
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId ? { student: { classId } } : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? { course: this.teacherCourseWhere(actor.teacherId) }
          : null;
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId ? { studentId, visibleToStudent: true } : null;
      }
    }
  }

  private gradeAuditRequestScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.GradeAuditRequestWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const courseWhere = this.courseScopeWhere(scope, actor);
        return courseWhere ? { course: courseWhere } : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? { course: this.teacherCourseWhere(actor.teacherId) }
          : null;
      default:
        return null;
    }
  }

  private attendanceSessionScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.AttendanceSessionWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const courseWhere = this.courseScopeWhere(scope, actor);
        return courseWhere ? { course: courseWhere } : null;
      }
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId
          ? {
              OR: [
                {
                  course: {
                    courseClasses: { some: { classId, deletedAt: null } },
                  },
                },
                {
                  records: { some: { deletedAt: null, student: { classId } } },
                },
              ],
            }
          : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? {
              OR: [
                { teacherId: actor.teacherId },
                { course: this.teacherCourseWhere(actor.teacherId) },
              ],
            }
          : null;
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId
          ? { records: { some: { deletedAt: null, studentId } } }
          : null;
      }
    }
  }

  private attendanceRecordScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.AttendanceRecordWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT: {
        const studentWhere = this.departmentBoundWhere(scope, actor);
        return studentWhere ? { student: studentWhere } : null;
      }
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId ? { student: { classId } } : null;
      }
      case DataScopeType.TEACHER_SELF:
        return actor.teacherId
          ? {
              session: {
                OR: [
                  { teacherId: actor.teacherId },
                  { course: this.teacherCourseWhere(actor.teacherId) },
                ],
              },
            }
          : null;
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const studentId = this.boundStudentId(scope, actor);
        return studentId ? { studentId } : null;
      }
    }
  }

  private departmentScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.DepartmentWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT:
      case DataScopeType.CLASS:
      case DataScopeType.TEACHER_SELF:
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const departmentId = this.effectiveDepartmentId(scope, actor);
        return departmentId ? { id: departmentId } : null;
      }
    }
  }

  private majorScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.MajorWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.DEPARTMENT:
      case DataScopeType.CLASS:
      case DataScopeType.TEACHER_SELF:
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const majorId = this.effectiveMajorId(scope);
        if (majorId) return { id: majorId };
        const departmentId = this.effectiveDepartmentId(scope, actor);
        return departmentId ? { departmentId } : null;
      }
    }
  }

  private classScopeWhere(
    scope: JwtDataScope,
    actor: JwtUser,
  ): Prisma.ClassWhereInput | null {
    switch (scope.scopeType) {
      case DataScopeType.ALL:
      case DataScopeType.ACADEMIC_ALL:
        return {};
      case DataScopeType.CLASS: {
        const classId = this.effectiveClassId(scope, actor);
        return classId ? { id: classId } : null;
      }
      case DataScopeType.DEPARTMENT:
      case DataScopeType.TEACHER_SELF:
      case DataScopeType.STUDENT_SELF:
      case DataScopeType.PARENT_BOUND: {
        const departmentId = this.effectiveDepartmentId(scope, actor);
        return departmentId ? { departmentId } : null;
      }
    }
  }

  private matchesStudentScope(
    scope: JwtDataScope,
    actor: JwtUser,
    student: StudentValues,
  ) {
    if (
      scope.scopeType === DataScopeType.ALL ||
      scope.scopeType === DataScopeType.ACADEMIC_ALL
    )
      return true;
    if (scope.scopeType === DataScopeType.DEPARTMENT) {
      const departmentId = this.effectiveDepartmentId(scope, actor);
      const majorId = this.effectiveMajorId(scope);
      const classId = this.effectiveClassId(scope, actor);
      if (classId) return student.classId === classId;
      if (majorId) return student.majorId === majorId;
      return !!departmentId && student.departmentId === departmentId;
    }
    if (scope.scopeType === DataScopeType.CLASS) {
      const classId = this.effectiveClassId(scope, actor);
      return !!classId && student.classId === classId;
    }
    if (scope.scopeType === DataScopeType.STUDENT_SELF)
      return !!actor.studentId && student.id === actor.studentId;
    if (scope.scopeType === DataScopeType.PARENT_BOUND)
      return !!actor.parentStudentId && student.id === actor.parentStudentId;
    return false;
  }

  private matchesCourseScope(
    scope: JwtDataScope,
    actor: JwtUser,
    course: CourseValues,
  ) {
    if (
      scope.scopeType === DataScopeType.ALL ||
      scope.scopeType === DataScopeType.ACADEMIC_ALL
    )
      return true;
    if (scope.scopeType === DataScopeType.DEPARTMENT) {
      const majorId = this.effectiveMajorId(scope);
      if (majorId) return course.majorId === majorId;
      const departmentId = this.effectiveDepartmentId(scope, actor);
      return !!departmentId && course.departmentId === departmentId;
    }
    if (scope.scopeType === DataScopeType.TEACHER_SELF) {
      return (
        !!actor.teacherId &&
        (course.primaryTeacherId === actor.teacherId ||
          (course.courseTeachers ?? []).some(
            (item) => item.teacherId === actor.teacherId,
          ))
      );
    }
    return false;
  }
}

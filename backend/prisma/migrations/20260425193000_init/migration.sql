-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."StudentStatus" AS ENUM ('ENROLLED', 'SUSPENDED', 'DROPPED', 'GRADUATED');

-- CreateEnum
CREATE TYPE "public"."CourseType" AS ENUM ('REQUIRED', 'ELECTIVE', 'PRACTICE');

-- CreateEnum
CREATE TYPE "public"."CourseStatus" AS ENUM ('NORMAL', 'FULL', 'CONFLICT', 'UNASSIGNED_TEACHER', 'DISABLED');

-- CreateEnum
CREATE TYPE "public"."EnrollmentStatus" AS ENUM ('ENROLLED', 'DROPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."GradeAuditStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "public"."AttendanceStatus" AS ENUM ('NORMAL', 'LATE', 'LEAVE', 'ABSENT');

-- CreateEnum
CREATE TYPE "public"."ApprovalStatus" AS ENUM ('PENDING_COUNSELOR', 'PENDING_COLLEGE', 'PENDING_ACADEMIC', 'APPROVED', 'REJECTED', 'CANCELLED', 'TRANSFERRED');

-- CreateEnum
CREATE TYPE "public"."NotificationPriority" AS ENUM ('NORMAL', 'IMPORTANT', 'URGENT');

-- CreateEnum
CREATE TYPE "public"."NotificationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'REVOKED');

-- CreateEnum
CREATE TYPE "public"."GraduationReviewStatus" AS ENUM ('QUALIFIED', 'ABNORMAL', 'PENDING_REVIEW', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "public"."LeavingNodeStatus" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'REJECTED');

-- CreateEnum
CREATE TYPE "public"."TaskStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."DataScopeType" AS ENUM ('ALL', 'ACADEMIC_ALL', 'DEPARTMENT', 'CLASS', 'TEACHER_SELF', 'STUDENT_SELF', 'PARENT_BOUND');

-- CreateTable
CREATE TABLE "public"."users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "departmentId" UUID,
    "classId" UUID,
    "teacherId" UUID,
    "studentId" UUID,
    "parentStudentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."roles" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."permissions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT,
    "riskLevel" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_roles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."role_permissions" (
    "id" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."data_scopes" (
    "id" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "scopeType" "public"."DataScopeType" NOT NULL,
    "scopeValue" TEXT,
    "departmentId" UUID,
    "majorId" UUID,
    "classId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "data_scopes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."field_permissions" (
    "id" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "module" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "canRead" BOOLEAN NOT NULL DEFAULT true,
    "canWrite" BOOLEAN NOT NULL DEFAULT false,
    "isSensitive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "field_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."login_logs" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "ip" TEXT,
    "userAgent" TEXT,
    "failedReason" TEXT,
    "refreshTokenHash" TEXT,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "login_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."audit_logs" (
    "id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" UUID,
    "targetType" TEXT,
    "targetId" TEXT,
    "details" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "path" TEXT,
    "method" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."departments" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."majors" (
    "id" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "degreeLevel" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "majors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."classes" (
    "id" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "majorId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "entryYear" INTEGER NOT NULL,
    "counselorId" UUID,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."teachers" (
    "id" UUID NOT NULL,
    "employeeNo" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "title" TEXT,
    "departmentId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."students" (
    "id" UUID NOT NULL,
    "studentNo" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gender" "public"."Gender" NOT NULL,
    "idCard" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "nation" TEXT,
    "politics" TEXT,
    "departmentId" UUID NOT NULL,
    "majorId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "counselorId" UUID,
    "entryYear" INTEGER NOT NULL,
    "status" "public"."StudentStatus" NOT NULL DEFAULT 'ENROLLED',
    "archiveCompletion" INTEGER NOT NULL DEFAULT 100,
    "gpa" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credits" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "attendanceAlerts" INTEGER NOT NULL DEFAULT 0,
    "feeDue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "graduationRisk" TEXT,
    "dormInfo" TEXT,
    "emergencyContact" TEXT,
    "avatarTone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_contacts" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "student_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_guardians" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_academic_status" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "public"."StudentStatus" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "reason" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "student_academic_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_risk_tags" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "tag" TEXT NOT NULL,
    "level" TEXT,
    "source" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clearedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "student_risk_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."student_files" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "student_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_change_requests" (
    "id" UUID NOT NULL,
    "requestNo" TEXT NOT NULL,
    "studentId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "fromDepartmentId" UUID,
    "fromMajorId" UUID,
    "fromClassId" UUID,
    "toDepartmentId" UUID,
    "toMajorId" UUID,
    "toClassId" UUID,
    "currentNode" TEXT NOT NULL,
    "status" "public"."ApprovalStatus" NOT NULL DEFAULT 'PENDING_COUNSELOR',
    "reason" TEXT NOT NULL,
    "attachments" JSONB,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "academic_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_change_approval_nodes" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "orderNo" INTEGER NOT NULL,
    "nodeCode" TEXT NOT NULL,
    "nodeName" TEXT NOT NULL,
    "approverId" UUID,
    "status" "public"."ApprovalStatus" NOT NULL DEFAULT 'PENDING_COUNSELOR',
    "comment" TEXT,
    "actedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "academic_change_approval_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_change_logs" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" UUID,
    "comment" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "academic_change_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."courses" (
    "id" UUID NOT NULL,
    "courseCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "courseType" "public"."CourseType" NOT NULL,
    "credit" DOUBLE PRECISION NOT NULL,
    "hours" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "selectedCount" INTEGER NOT NULL DEFAULT 0,
    "status" "public"."CourseStatus" NOT NULL DEFAULT 'NORMAL',
    "description" TEXT,
    "departmentId" UUID,
    "majorId" UUID,
    "termId" UUID,
    "primaryTeacherId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_schedules" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startPeriod" INTEGER NOT NULL,
    "endPeriod" INTEGER NOT NULL,
    "place" TEXT NOT NULL,
    "weekPattern" TEXT,
    "weekStart" INTEGER,
    "weekEnd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_teachers" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "role" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_classes" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_selection_batches" (
    "id" UUID NOT NULL,
    "batchCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "termId" UUID,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "dropDeadline" TIMESTAMP(3),
    "maxCredits" DOUBLE PRECISION NOT NULL DEFAULT 24,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_selection_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_selection_rules" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "ruleKey" TEXT NOT NULL,
    "ruleValue" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_selection_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."course_enrollments" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "public"."EnrollmentStatus" NOT NULL DEFAULT 'ENROLLED',
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "droppedAt" TIMESTAMP(3),
    "dropReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_components" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "orderNo" INTEGER NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "grade_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_records" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "enrollmentId" UUID,
    "teacherId" UUID,
    "regularScore" DOUBLE PRECISION,
    "midtermScore" DOUBLE PRECISION,
    "finalScore" DOUBLE PRECISION,
    "experimentScore" DOUBLE PRECISION,
    "totalScore" DOUBLE PRECISION,
    "gpa" DOUBLE PRECISION,
    "isPassed" BOOLEAN NOT NULL DEFAULT false,
    "status" "public"."GradeAuditStatus" NOT NULL DEFAULT 'DRAFT',
    "remarks" TEXT,
    "submittedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "visibleToStudent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "grade_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_audit_requests" (
    "id" UUID NOT NULL,
    "requestNo" TEXT NOT NULL,
    "courseId" UUID NOT NULL,
    "teacherId" UUID,
    "submittedBy" UUID,
    "status" "public"."GradeAuditStatus" NOT NULL DEFAULT 'SUBMITTED',
    "studentCount" INTEGER NOT NULL DEFAULT 0,
    "enteredCount" INTEGER NOT NULL DEFAULT 0,
    "missingCount" INTEGER NOT NULL DEFAULT 0,
    "abnormalCount" INTEGER NOT NULL DEFAULT 0,
    "summary" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "grade_audit_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."grade_audit_logs" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" UUID,
    "comment" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "grade_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."transcripts" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "totalCredits" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "earnedCredits" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gpa" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rank" INTEGER,
    "classRank" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'NORMAL',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "transcripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance_sessions" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "scheduleId" UUID,
    "teacherId" UUID,
    "sessionDate" TIMESTAMP(3) NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "place" TEXT NOT NULL,
    "expectedCount" INTEGER NOT NULL DEFAULT 0,
    "checkInMethod" TEXT,
    "qrToken" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attendance_records" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "public"."AttendanceStatus" NOT NULL DEFAULT 'NORMAL',
    "checkInTime" TIMESTAMP(3),
    "leaveStatus" TEXT,
    "reason" TEXT,
    "remark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."leave_requests" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approverId" UUID,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "rejectedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."rewards" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "level" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "happenedAt" TIMESTAMP(3) NOT NULL,
    "issuerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "rewards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."punishments" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "level" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "happenedAt" TIMESTAMP(3) NOT NULL,
    "issuerId" UUID,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "punishments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dorm_buildings" (
    "id" UUID NOT NULL,
    "buildingCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "campus" TEXT,
    "gender" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "manager" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dorm_buildings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dorm_rooms" (
    "id" UUID NOT NULL,
    "buildingId" UUID NOT NULL,
    "roomNo" TEXT NOT NULL,
    "floor" INTEGER,
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dorm_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dorm_beds" (
    "id" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "bedNo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dorm_beds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dorm_assignments" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "bedId" UUID NOT NULL,
    "checkInDate" TIMESTAMP(3) NOT NULL,
    "checkOutDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dorm_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_items" (
    "id" UUID NOT NULL,
    "itemCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "termId" UUID,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "dueRule" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "fee_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."fee_records" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "feeItemId" UUID NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentMethod" TEXT,
    "transactionNo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "fee_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."internship_records" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "companyName" TEXT NOT NULL,
    "position" TEXT,
    "mentor" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "internship_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."internship_reports" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "reportNo" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewStatus" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "reviewerId" UUID,
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "internship_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notifications" (
    "id" UUID NOT NULL,
    "noticeNo" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "priority" "public"."NotificationPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "public"."NotificationStatus" NOT NULL DEFAULT 'DRAFT',
    "publisherId" UUID,
    "publishedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notification_receivers" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "deliveryStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "notification_receivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notification_reads" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "notification_reads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."graduation_batches" (
    "id" UUID NOT NULL,
    "batchCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "termId" UUID,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalCount" INTEGER NOT NULL DEFAULT 0,
    "qualifiedCount" INTEGER NOT NULL DEFAULT 0,
    "abnormalCount" INTEGER NOT NULL DEFAULT 0,
    "pendingCount" INTEGER NOT NULL DEFAULT 0,
    "confirmedCount" INTEGER NOT NULL DEFAULT 0,
    "runAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "graduation_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."graduation_reviews" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "public"."GraduationReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewSummary" TEXT,
    "blockers" JSONB,
    "reminders" JSONB,
    "reviewerId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "graduation_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."graduation_check_items" (
    "id" UUID NOT NULL,
    "reviewId" UUID NOT NULL,
    "itemCode" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "isBlocking" BOOLEAN NOT NULL DEFAULT true,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "graduation_check_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."leaving_processes" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "leaving_processes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."leaving_process_nodes" (
    "id" UUID NOT NULL,
    "processId" UUID NOT NULL,
    "nodeCode" TEXT NOT NULL,
    "nodeName" TEXT NOT NULL,
    "status" "public"."LeavingNodeStatus" NOT NULL DEFAULT 'PENDING',
    "handlerId" UUID,
    "handledAt" TIMESTAMP(3),
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "leaving_process_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."academic_terms" (
    "id" UUID NOT NULL,
    "termCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dictionary_types" (
    "id" UUID NOT NULL,
    "typeCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dictionary_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."dictionary_items" (
    "id" UUID NOT NULL,
    "typeId" UUID NOT NULL,
    "itemCode" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "dictionary_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."system_settings" (
    "id" UUID NOT NULL,
    "settingKey" TEXT NOT NULL,
    "settingValue" TEXT NOT NULL,
    "valueType" TEXT NOT NULL DEFAULT 'STRING',
    "description" TEXT,
    "isSensitive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."import_tasks" (
    "id" UUID NOT NULL,
    "taskNo" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "status" "public"."TaskStatus" NOT NULL DEFAULT 'PENDING',
    "fileId" UUID,
    "errorReportFileId" UUID,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "successRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "import_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."export_tasks" (
    "id" UUID NOT NULL,
    "taskNo" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "status" "public"."TaskStatus" NOT NULL DEFAULT 'PENDING',
    "fileId" UUID,
    "filters" JSONB,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "export_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."uploaded_files" (
    "id" UUID NOT NULL,
    "fileKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "storageMode" TEXT NOT NULL DEFAULT 'LOCAL',
    "bucket" TEXT,
    "objectPath" TEXT NOT NULL,
    "checksum" TEXT,
    "uploadedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "uploaded_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "users_departmentId_deletedAt_idx" ON "public"."users"("departmentId", "deletedAt");

-- CreateIndex
CREATE INDEX "users_classId_deletedAt_idx" ON "public"."users"("classId", "deletedAt");

-- CreateIndex
CREATE INDEX "users_teacherId_deletedAt_idx" ON "public"."users"("teacherId", "deletedAt");

-- CreateIndex
CREATE INDEX "users_studentId_deletedAt_idx" ON "public"."users"("studentId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "public"."roles"("code");

-- CreateIndex
CREATE INDEX "roles_deletedAt_idx" ON "public"."roles"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "public"."permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_module_action_deletedAt_idx" ON "public"."permissions"("module", "action", "deletedAt");

-- CreateIndex
CREATE INDEX "user_roles_roleId_deletedAt_idx" ON "public"."user_roles"("roleId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_userId_roleId_key" ON "public"."user_roles"("userId", "roleId");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_deletedAt_idx" ON "public"."role_permissions"("permissionId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_roleId_permissionId_key" ON "public"."role_permissions"("roleId", "permissionId");

-- CreateIndex
CREATE INDEX "data_scopes_roleId_scopeType_deletedAt_idx" ON "public"."data_scopes"("roleId", "scopeType", "deletedAt");

-- CreateIndex
CREATE INDEX "data_scopes_departmentId_classId_idx" ON "public"."data_scopes"("departmentId", "classId");

-- CreateIndex
CREATE INDEX "field_permissions_module_deletedAt_idx" ON "public"."field_permissions"("module", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "field_permissions_roleId_module_field_key" ON "public"."field_permissions"("roleId", "module", "field");

-- CreateIndex
CREATE INDEX "login_logs_userId_createdAt_idx" ON "public"."login_logs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "login_logs_revokedAt_deletedAt_idx" ON "public"."login_logs"("revokedAt", "deletedAt");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "public"."audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "public"."audit_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_targetType_targetId_idx" ON "public"."audit_logs"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "departments_code_key" ON "public"."departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_name_key" ON "public"."departments"("name");

-- CreateIndex
CREATE INDEX "departments_status_deletedAt_idx" ON "public"."departments"("status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "majors_code_key" ON "public"."majors"("code");

-- CreateIndex
CREATE INDEX "majors_departmentId_status_deletedAt_idx" ON "public"."majors"("departmentId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "classes_code_key" ON "public"."classes"("code");

-- CreateIndex
CREATE INDEX "classes_departmentId_majorId_entryYear_deletedAt_idx" ON "public"."classes"("departmentId", "majorId", "entryYear", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_employeeNo_key" ON "public"."teachers"("employeeNo");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_email_key" ON "public"."teachers"("email");

-- CreateIndex
CREATE INDEX "teachers_departmentId_isActive_deletedAt_idx" ON "public"."teachers"("departmentId", "isActive", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "students_studentNo_key" ON "public"."students"("studentNo");

-- CreateIndex
CREATE UNIQUE INDEX "students_idCard_key" ON "public"."students"("idCard");

-- CreateIndex
CREATE INDEX "students_departmentId_majorId_classId_deletedAt_idx" ON "public"."students"("departmentId", "majorId", "classId", "deletedAt");

-- CreateIndex
CREATE INDEX "students_status_deletedAt_idx" ON "public"."students"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "student_contacts_studentId_type_deletedAt_idx" ON "public"."student_contacts"("studentId", "type", "deletedAt");

-- CreateIndex
CREATE INDEX "student_guardians_studentId_deletedAt_idx" ON "public"."student_guardians"("studentId", "deletedAt");

-- CreateIndex
CREATE INDEX "student_academic_status_studentId_status_isCurrent_deletedA_idx" ON "public"."student_academic_status"("studentId", "status", "isCurrent", "deletedAt");

-- CreateIndex
CREATE INDEX "student_risk_tags_studentId_tag_isActive_deletedAt_idx" ON "public"."student_risk_tags"("studentId", "tag", "isActive", "deletedAt");

-- CreateIndex
CREATE INDEX "student_files_studentId_category_deletedAt_idx" ON "public"."student_files"("studentId", "category", "deletedAt");

-- CreateIndex
CREATE INDEX "student_files_fileId_idx" ON "public"."student_files"("fileId");

-- CreateIndex
CREATE UNIQUE INDEX "academic_change_requests_requestNo_key" ON "public"."academic_change_requests"("requestNo");

-- CreateIndex
CREATE INDEX "academic_change_requests_studentId_status_currentNode_appli_idx" ON "public"."academic_change_requests"("studentId", "status", "currentNode", "appliedAt");

-- CreateIndex
CREATE INDEX "academic_change_approval_nodes_approverId_status_deletedAt_idx" ON "public"."academic_change_approval_nodes"("approverId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "academic_change_approval_nodes_requestId_orderNo_key" ON "public"."academic_change_approval_nodes"("requestId", "orderNo");

-- CreateIndex
CREATE INDEX "academic_change_logs_requestId_createdAt_idx" ON "public"."academic_change_logs"("requestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "courses_courseCode_key" ON "public"."courses"("courseCode");

-- CreateIndex
CREATE INDEX "courses_status_deletedAt_idx" ON "public"."courses"("status", "deletedAt");

-- CreateIndex
CREATE INDEX "courses_departmentId_majorId_termId_idx" ON "public"."courses"("departmentId", "majorId", "termId");

-- CreateIndex
CREATE INDEX "course_schedules_courseId_weekday_deletedAt_idx" ON "public"."course_schedules"("courseId", "weekday", "deletedAt");

-- CreateIndex
CREATE INDEX "course_teachers_teacherId_deletedAt_idx" ON "public"."course_teachers"("teacherId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "course_teachers_courseId_teacherId_key" ON "public"."course_teachers"("courseId", "teacherId");

-- CreateIndex
CREATE INDEX "course_classes_classId_deletedAt_idx" ON "public"."course_classes"("classId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "course_classes_courseId_classId_key" ON "public"."course_classes"("courseId", "classId");

-- CreateIndex
CREATE UNIQUE INDEX "course_selection_batches_batchCode_key" ON "public"."course_selection_batches"("batchCode");

-- CreateIndex
CREATE INDEX "course_selection_batches_termId_status_deletedAt_idx" ON "public"."course_selection_batches"("termId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "course_selection_rules_batchId_ruleKey_key" ON "public"."course_selection_rules"("batchId", "ruleKey");

-- CreateIndex
CREATE INDEX "course_enrollments_studentId_status_deletedAt_idx" ON "public"."course_enrollments"("studentId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "course_enrollments_courseId_status_deletedAt_idx" ON "public"."course_enrollments"("courseId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "course_enrollments_batchId_courseId_studentId_key" ON "public"."course_enrollments"("batchId", "courseId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "grade_components_courseId_orderNo_key" ON "public"."grade_components"("courseId", "orderNo");

-- CreateIndex
CREATE INDEX "grade_records_courseId_status_deletedAt_idx" ON "public"."grade_records"("courseId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "grade_records_studentId_publishedAt_deletedAt_idx" ON "public"."grade_records"("studentId", "publishedAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "grade_records_studentId_courseId_key" ON "public"."grade_records"("studentId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "grade_audit_requests_requestNo_key" ON "public"."grade_audit_requests"("requestNo");

-- CreateIndex
CREATE INDEX "grade_audit_requests_status_submittedAt_deletedAt_idx" ON "public"."grade_audit_requests"("status", "submittedAt", "deletedAt");

-- CreateIndex
CREATE INDEX "grade_audit_logs_requestId_createdAt_idx" ON "public"."grade_audit_logs"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "transcripts_termId_deletedAt_idx" ON "public"."transcripts"("termId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "transcripts_studentId_termId_key" ON "public"."transcripts"("studentId", "termId");

-- CreateIndex
CREATE INDEX "attendance_sessions_status_sessionDate_deletedAt_idx" ON "public"."attendance_sessions"("status", "sessionDate", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_sessions_courseId_sessionDate_startAt_key" ON "public"."attendance_sessions"("courseId", "sessionDate", "startAt");

-- CreateIndex
CREATE INDEX "attendance_records_studentId_status_deletedAt_idx" ON "public"."attendance_records"("studentId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_sessionId_studentId_key" ON "public"."attendance_records"("sessionId", "studentId");

-- CreateIndex
CREATE INDEX "leave_requests_studentId_status_deletedAt_idx" ON "public"."leave_requests"("studentId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "leave_requests_sessionId_status_deletedAt_idx" ON "public"."leave_requests"("sessionId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "rewards_studentId_happenedAt_deletedAt_idx" ON "public"."rewards"("studentId", "happenedAt", "deletedAt");

-- CreateIndex
CREATE INDEX "punishments_studentId_isResolved_deletedAt_idx" ON "public"."punishments"("studentId", "isResolved", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "dorm_buildings_buildingCode_key" ON "public"."dorm_buildings"("buildingCode");

-- CreateIndex
CREATE INDEX "dorm_buildings_campus_deletedAt_idx" ON "public"."dorm_buildings"("campus", "deletedAt");

-- CreateIndex
CREATE INDEX "dorm_rooms_buildingId_deletedAt_idx" ON "public"."dorm_rooms"("buildingId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "dorm_rooms_buildingId_roomNo_key" ON "public"."dorm_rooms"("buildingId", "roomNo");

-- CreateIndex
CREATE INDEX "dorm_beds_status_deletedAt_idx" ON "public"."dorm_beds"("status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "dorm_beds_roomId_bedNo_key" ON "public"."dorm_beds"("roomId", "bedNo");

-- CreateIndex
CREATE INDEX "dorm_assignments_studentId_status_deletedAt_idx" ON "public"."dorm_assignments"("studentId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "dorm_assignments_bedId_status_deletedAt_idx" ON "public"."dorm_assignments"("bedId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "fee_items_itemCode_key" ON "public"."fee_items"("itemCode");

-- CreateIndex
CREATE INDEX "fee_items_termId_category_deletedAt_idx" ON "public"."fee_items"("termId", "category", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "fee_records_transactionNo_key" ON "public"."fee_records"("transactionNo");

-- CreateIndex
CREATE INDEX "fee_records_studentId_status_dueDate_deletedAt_idx" ON "public"."fee_records"("studentId", "status", "dueDate", "deletedAt");

-- CreateIndex
CREATE INDEX "fee_records_feeItemId_deletedAt_idx" ON "public"."fee_records"("feeItemId", "deletedAt");

-- CreateIndex
CREATE INDEX "internship_records_studentId_status_deletedAt_idx" ON "public"."internship_records"("studentId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "internship_reports_reportNo_key" ON "public"."internship_reports"("reportNo");

-- CreateIndex
CREATE INDEX "internship_reports_recordId_reviewStatus_deletedAt_idx" ON "public"."internship_reports"("recordId", "reviewStatus", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_noticeNo_key" ON "public"."notifications"("noticeNo");

-- CreateIndex
CREATE INDEX "notifications_status_priority_publishedAt_deletedAt_idx" ON "public"."notifications"("status", "priority", "publishedAt", "deletedAt");

-- CreateIndex
CREATE INDEX "notification_receivers_userId_deliveryStatus_deletedAt_idx" ON "public"."notification_receivers"("userId", "deliveryStatus", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_receivers_notificationId_userId_key" ON "public"."notification_receivers"("notificationId", "userId");

-- CreateIndex
CREATE INDEX "notification_reads_userId_readAt_deletedAt_idx" ON "public"."notification_reads"("userId", "readAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "notification_reads_notificationId_userId_key" ON "public"."notification_reads"("notificationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "graduation_batches_batchCode_key" ON "public"."graduation_batches"("batchCode");

-- CreateIndex
CREATE INDEX "graduation_batches_status_termId_deletedAt_idx" ON "public"."graduation_batches"("status", "termId", "deletedAt");

-- CreateIndex
CREATE INDEX "graduation_reviews_status_reviewedAt_deletedAt_idx" ON "public"."graduation_reviews"("status", "reviewedAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "graduation_reviews_batchId_studentId_key" ON "public"."graduation_reviews"("batchId", "studentId");

-- CreateIndex
CREATE INDEX "graduation_check_items_reviewId_passed_deletedAt_idx" ON "public"."graduation_check_items"("reviewId", "passed", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "graduation_check_items_reviewId_itemCode_key" ON "public"."graduation_check_items"("reviewId", "itemCode");

-- CreateIndex
CREATE INDEX "leaving_processes_status_deletedAt_idx" ON "public"."leaving_processes"("status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "leaving_processes_batchId_studentId_key" ON "public"."leaving_processes"("batchId", "studentId");

-- CreateIndex
CREATE INDEX "leaving_process_nodes_status_handlerId_deletedAt_idx" ON "public"."leaving_process_nodes"("status", "handlerId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "leaving_process_nodes_processId_nodeCode_key" ON "public"."leaving_process_nodes"("processId", "nodeCode");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_termCode_key" ON "public"."academic_terms"("termCode");

-- CreateIndex
CREATE INDEX "academic_terms_isCurrent_deletedAt_idx" ON "public"."academic_terms"("isCurrent", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "dictionary_types_typeCode_key" ON "public"."dictionary_types"("typeCode");

-- CreateIndex
CREATE INDEX "dictionary_items_typeId_sort_deletedAt_idx" ON "public"."dictionary_items"("typeId", "sort", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "dictionary_items_typeId_itemCode_key" ON "public"."dictionary_items"("typeId", "itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_settingKey_key" ON "public"."system_settings"("settingKey");

-- CreateIndex
CREATE INDEX "system_settings_isSensitive_deletedAt_idx" ON "public"."system_settings"("isSensitive", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "import_tasks_taskNo_key" ON "public"."import_tasks"("taskNo");

-- CreateIndex
CREATE INDEX "import_tasks_status_taskType_createdAt_deletedAt_idx" ON "public"."import_tasks"("status", "taskType", "createdAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "export_tasks_taskNo_key" ON "public"."export_tasks"("taskNo");

-- CreateIndex
CREATE INDEX "export_tasks_status_taskType_createdAt_deletedAt_idx" ON "public"."export_tasks"("status", "taskType", "createdAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "uploaded_files_fileKey_key" ON "public"."uploaded_files"("fileKey");

-- CreateIndex
CREATE INDEX "uploaded_files_uploadedBy_createdAt_deletedAt_idx" ON "public"."uploaded_files"("uploadedBy", "createdAt", "deletedAt");

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_parentStudentId_fkey" FOREIGN KEY ("parentStudentId") REFERENCES "public"."students"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "public"."permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."data_scopes" ADD CONSTRAINT "data_scopes_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."data_scopes" ADD CONSTRAINT "data_scopes_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."data_scopes" ADD CONSTRAINT "data_scopes_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "public"."majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."data_scopes" ADD CONSTRAINT "data_scopes_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."field_permissions" ADD CONSTRAINT "field_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "public"."roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."login_logs" ADD CONSTRAINT "login_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."majors" ADD CONSTRAINT "majors_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "public"."majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."classes" ADD CONSTRAINT "classes_counselorId_fkey" FOREIGN KEY ("counselorId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."teachers" ADD CONSTRAINT "teachers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "public"."majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."students" ADD CONSTRAINT "students_counselorId_fkey" FOREIGN KEY ("counselorId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_contacts" ADD CONSTRAINT "student_contacts_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_academic_status" ADD CONSTRAINT "student_academic_status_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_risk_tags" ADD CONSTRAINT "student_risk_tags_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_files" ADD CONSTRAINT "student_files_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."student_files" ADD CONSTRAINT "student_files_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "public"."uploaded_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_fromDepartmentId_fkey" FOREIGN KEY ("fromDepartmentId") REFERENCES "public"."departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_fromMajorId_fkey" FOREIGN KEY ("fromMajorId") REFERENCES "public"."majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_fromClassId_fkey" FOREIGN KEY ("fromClassId") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_toDepartmentId_fkey" FOREIGN KEY ("toDepartmentId") REFERENCES "public"."departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_toMajorId_fkey" FOREIGN KEY ("toMajorId") REFERENCES "public"."majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_requests" ADD CONSTRAINT "academic_change_requests_toClassId_fkey" FOREIGN KEY ("toClassId") REFERENCES "public"."classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_approval_nodes" ADD CONSTRAINT "academic_change_approval_nodes_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "public"."academic_change_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_approval_nodes" ADD CONSTRAINT "academic_change_approval_nodes_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_logs" ADD CONSTRAINT "academic_change_logs_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "public"."academic_change_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."academic_change_logs" ADD CONSTRAINT "academic_change_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."courses" ADD CONSTRAINT "courses_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."courses" ADD CONSTRAINT "courses_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "public"."majors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."courses" ADD CONSTRAINT "courses_termId_fkey" FOREIGN KEY ("termId") REFERENCES "public"."academic_terms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."courses" ADD CONSTRAINT "courses_primaryTeacherId_fkey" FOREIGN KEY ("primaryTeacherId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_schedules" ADD CONSTRAINT "course_schedules_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_teachers" ADD CONSTRAINT "course_teachers_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_teachers" ADD CONSTRAINT "course_teachers_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_classes" ADD CONSTRAINT "course_classes_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_classes" ADD CONSTRAINT "course_classes_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_selection_batches" ADD CONSTRAINT "course_selection_batches_termId_fkey" FOREIGN KEY ("termId") REFERENCES "public"."academic_terms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_selection_rules" ADD CONSTRAINT "course_selection_rules_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "public"."course_selection_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "public"."course_selection_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."course_enrollments" ADD CONSTRAINT "course_enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_components" ADD CONSTRAINT "grade_components_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_records" ADD CONSTRAINT "grade_records_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_records" ADD CONSTRAINT "grade_records_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_records" ADD CONSTRAINT "grade_records_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "public"."course_enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_records" ADD CONSTRAINT "grade_records_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_audit_requests" ADD CONSTRAINT "grade_audit_requests_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_audit_requests" ADD CONSTRAINT "grade_audit_requests_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_audit_requests" ADD CONSTRAINT "grade_audit_requests_submittedBy_fkey" FOREIGN KEY ("submittedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_audit_logs" ADD CONSTRAINT "grade_audit_logs_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "public"."grade_audit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."grade_audit_logs" ADD CONSTRAINT "grade_audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."transcripts" ADD CONSTRAINT "transcripts_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."transcripts" ADD CONSTRAINT "transcripts_termId_fkey" FOREIGN KEY ("termId") REFERENCES "public"."academic_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attendance_sessions" ADD CONSTRAINT "attendance_sessions_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "public"."courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attendance_sessions" ADD CONSTRAINT "attendance_sessions_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "public"."course_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attendance_sessions" ADD CONSTRAINT "attendance_sessions_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attendance_records" ADD CONSTRAINT "attendance_records_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."attendance_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attendance_records" ADD CONSTRAINT "attendance_records_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leave_requests" ADD CONSTRAINT "leave_requests_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leave_requests" ADD CONSTRAINT "leave_requests_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."attendance_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leave_requests" ADD CONSTRAINT "leave_requests_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."rewards" ADD CONSTRAINT "rewards_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."rewards" ADD CONSTRAINT "rewards_issuerId_fkey" FOREIGN KEY ("issuerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."punishments" ADD CONSTRAINT "punishments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."punishments" ADD CONSTRAINT "punishments_issuerId_fkey" FOREIGN KEY ("issuerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."dorm_rooms" ADD CONSTRAINT "dorm_rooms_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "public"."dorm_buildings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."dorm_beds" ADD CONSTRAINT "dorm_beds_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "public"."dorm_rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."dorm_assignments" ADD CONSTRAINT "dorm_assignments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."dorm_assignments" ADD CONSTRAINT "dorm_assignments_bedId_fkey" FOREIGN KEY ("bedId") REFERENCES "public"."dorm_beds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fee_items" ADD CONSTRAINT "fee_items_termId_fkey" FOREIGN KEY ("termId") REFERENCES "public"."academic_terms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fee_records" ADD CONSTRAINT "fee_records_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."fee_records" ADD CONSTRAINT "fee_records_feeItemId_fkey" FOREIGN KEY ("feeItemId") REFERENCES "public"."fee_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."internship_records" ADD CONSTRAINT "internship_records_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."internship_reports" ADD CONSTRAINT "internship_reports_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "public"."internship_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."internship_reports" ADD CONSTRAINT "internship_reports_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notification_receivers" ADD CONSTRAINT "notification_receivers_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "public"."notifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notification_receivers" ADD CONSTRAINT "notification_receivers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notification_reads" ADD CONSTRAINT "notification_reads_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "public"."notifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notification_reads" ADD CONSTRAINT "notification_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."graduation_batches" ADD CONSTRAINT "graduation_batches_termId_fkey" FOREIGN KEY ("termId") REFERENCES "public"."academic_terms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."graduation_reviews" ADD CONSTRAINT "graduation_reviews_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "public"."graduation_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."graduation_reviews" ADD CONSTRAINT "graduation_reviews_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."graduation_reviews" ADD CONSTRAINT "graduation_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."graduation_check_items" ADD CONSTRAINT "graduation_check_items_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "public"."graduation_reviews"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leaving_processes" ADD CONSTRAINT "leaving_processes_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "public"."graduation_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leaving_processes" ADD CONSTRAINT "leaving_processes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leaving_process_nodes" ADD CONSTRAINT "leaving_process_nodes_processId_fkey" FOREIGN KEY ("processId") REFERENCES "public"."leaving_processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."leaving_process_nodes" ADD CONSTRAINT "leaving_process_nodes_handlerId_fkey" FOREIGN KEY ("handlerId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."dictionary_items" ADD CONSTRAINT "dictionary_items_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "public"."dictionary_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."import_tasks" ADD CONSTRAINT "import_tasks_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "public"."uploaded_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."import_tasks" ADD CONSTRAINT "import_tasks_errorReportFileId_fkey" FOREIGN KEY ("errorReportFileId") REFERENCES "public"."uploaded_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."import_tasks" ADD CONSTRAINT "import_tasks_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."export_tasks" ADD CONSTRAINT "export_tasks_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "public"."uploaded_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."export_tasks" ADD CONSTRAINT "export_tasks_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."uploaded_files" ADD CONSTRAINT "uploaded_files_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

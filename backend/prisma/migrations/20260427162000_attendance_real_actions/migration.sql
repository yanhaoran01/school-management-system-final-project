-- Add QR lifecycle metadata to attendance sessions.
ALTER TABLE "public"."attendance_sessions"
ADD COLUMN "qrIssuedAt" TIMESTAMP(3),
ADD COLUMN "qrTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN "qrRefreshIntervalSec" INTEGER NOT NULL DEFAULT 30;

-- Record every manual attendance correction for auditability.
CREATE TABLE "public"."attendance_adjustments" (
    "id" UUID NOT NULL,
    "recordId" UUID NOT NULL,
    "fromStatus" "public"."AttendanceStatus" NOT NULL,
    "toStatus" "public"."AttendanceStatus" NOT NULL,
    "fromCheckInTime" TIMESTAMP(3),
    "toCheckInTime" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "actorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdBy" UUID,
    "updatedBy" UUID,

    CONSTRAINT "attendance_adjustments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "attendance_adjustments_recordId_createdAt_idx" ON "public"."attendance_adjustments"("recordId", "createdAt");
CREATE INDEX "attendance_adjustments_actorId_createdAt_idx" ON "public"."attendance_adjustments"("actorId", "createdAt");

ALTER TABLE "public"."attendance_adjustments"
ADD CONSTRAINT "attendance_adjustments_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "public"."attendance_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."attendance_adjustments"
ADD CONSTRAINT "attendance_adjustments_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

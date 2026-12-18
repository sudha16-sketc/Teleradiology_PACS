ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'REPORT_SHARE_CREATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'REPORT_SHARE_REVOKED';
ALTER TYPE "AuditResource" ADD VALUE IF NOT EXISTS 'REPORT_SHARE';

CREATE TABLE "ReportShareLink" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "accessCount" INTEGER NOT NULL DEFAULT 0,
    "lastAccessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportShareLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReportShareLink_tokenHash_key" ON "ReportShareLink"("tokenHash");
CREATE INDEX "ReportShareLink_reportId_createdAt_idx" ON "ReportShareLink"("reportId", "createdAt");
CREATE INDEX "ReportShareLink_expiresAt_idx" ON "ReportShareLink"("expiresAt");

ALTER TABLE "ReportShareLink"
ADD CONSTRAINT "ReportShareLink_reportId_fkey"
FOREIGN KEY ("reportId") REFERENCES "Report"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ReportShareLink"
ADD CONSTRAINT "ReportShareLink_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ChangeRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "operation" TEXT NOT NULL,
  "targetId" TEXT,
  "parentId" TEXT,
  "requestedJson" TEXT NOT NULL,
  "beforeJson" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED')),
  "requestedByUserId" TEXT NOT NULL,
  "reviewedByUserId" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" DATETIME,
  CONSTRAINT "ChangeRequest_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ChangeRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ChangeRequest_requestedByUserId_createdAt_idx" ON "ChangeRequest"("requestedByUserId", "createdAt");
CREATE INDEX "ChangeRequest_status_createdAt_idx" ON "ChangeRequest"("status", "createdAt");

-- AlterEnum
ALTER TYPE "ExecutionStatus" ADD VALUE 'IDLE';

-- AlterTable
ALTER TABLE "node_executions" ADD COLUMN     "actionId" TEXT,
ADD COLUMN     "nodeName" TEXT,
ALTER COLUMN "input" DROP NOT NULL,
ALTER COLUMN "output" DROP NOT NULL,
ALTER COLUMN "startedAt" DROP NOT NULL,
ALTER COLUMN "startedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "workflow_executions" ALTER COLUMN "status" SET DEFAULT 'PENDING';

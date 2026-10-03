import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import { isActiveStatus } from "@/lib/execution-ui";
import {
  getRequestUserId,
  unauthorizedResponse,
} from "@/lib/api-utils";

interface DailyStats {
  date: string;
  success: number;
  error: number;
  other: number;
}

interface WorkflowStats {
  id: string;
  name: string;
  total: number;
  success: number;
}

export async function GET(req: Request) {
  try {
    const userId = getRequestUserId(req);

    if (!userId) {
      return unauthorizedResponse();
    }

    const projects = await prisma.projects.findMany({
      where: { userId },
      select: { id: true },
    });
    const projectIds = projects.map((p) => p.id);

    const [executions, workflows] = await Promise.all([
      prisma.workflowExecutions.findMany({
        where: { projectId: { in: projectIds } },
        select: {
          id: true,
          status: true,
          duration: true,
          startedAt: true,
          workflowId: true,
        },
        orderBy: { startedAt: "desc" },
      }),
      prisma.workflows.findMany({
        where: { projectId: { in: projectIds } },
        select: { id: true, name: true, isActive: true },
      }),
    ]);

    const total = executions.length;
    const successCount = executions.filter(
      (e) => e.status === "SUCCESS",
    ).length;
    const errorCount = executions.filter((e) => e.status === "ERROR").length;
    const pendingCount = executions.filter((e) => isActiveStatus(e.status))
      .length;
    const cancelledCount = executions.filter(
      (e) => e.status === "CANCELLED",
    ).length;

    const completedExecutions = executions.filter((e) => e.duration != null);
    const avgDuration =
      completedExecutions.length > 0
        ? Math.round(
            completedExecutions.reduce((sum, e) => sum + (e.duration || 0), 0) /
              completedExecutions.length,
          )
        : 0;

    const dailyExecutions: Record<string, DailyStats> = {};
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split("T")[0];
      dailyExecutions[dateStr] = {
        date: dateStr,
        success: 0,
        error: 0,
        other: 0,
      };
    }

    executions.forEach((e) => {
      const dateStr = e.startedAt.toISOString().split("T")[0];
      if (dailyExecutions[dateStr]) {
        if (e.status === "SUCCESS") dailyExecutions[dateStr].success++;
        else if (e.status === "ERROR") dailyExecutions[dateStr].error++;
        else dailyExecutions[dateStr].other++;
      }
    });

    const dailyData = Object.values(dailyExecutions).reverse();

    const workflowCounts: Record<string, WorkflowStats> = {};
    executions.forEach((e) => {
      if (!workflowCounts[e.workflowId]) {
        const wf = workflows.find((w) => w.id === e.workflowId);
        workflowCounts[e.workflowId] = {
          id: e.workflowId,
          name: wf?.name || "Unknown",
          total: 0,
          success: 0,
        };
      }
      workflowCounts[e.workflowId].total++;
      if (e.status === "SUCCESS") workflowCounts[e.workflowId].success++;
    });

    const topWorkflows = Object.values(workflowCounts)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((w) => ({
        ...w,
        successRate: w.total > 0 ? Math.round((w.success / w.total) * 100) : 0,
      }));

    return NextResponse.json({
      stats: {
        total,
        successCount,
        errorCount,
        pendingCount,
        cancelledCount,
        avgDuration,
        successRate: total > 0 ? Math.round((successCount / total) * 100) : 0,
        activeWorkflows: workflows.filter((w) => w.isActive).length,
        totalWorkflows: workflows.length,
      },
      dailyData,
      topWorkflows,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}

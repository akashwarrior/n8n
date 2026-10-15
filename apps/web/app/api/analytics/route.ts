import { NextResponse } from "next/server"
import { prisma, type ExecutionStatus } from "@n8n/db"
import { withRoute } from "@/lib/api-server"

const DAYS = 30

type DailyRow = { day: Date; status: ExecutionStatus; count: number }

const dayKey = (date: Date) => date.toISOString().slice(0, 10)

export async function GET(req: Request) {
  return withRoute(req, "analytics", async (userId) => {
    const where = { project: { userId } }
    const since = new Date()
    since.setUTCHours(0, 0, 0, 0)
    since.setUTCDate(since.getUTCDate() - (DAYS - 1))

    const [byStatus, duration, daily, byWorkflow, workflows] =
      await Promise.all([
        prisma.execution.groupBy({
          by: ["status"],
          where,
          _count: { _all: true },
        }),
        prisma.execution.aggregate({
          where: { ...where, durationMs: { not: null } },
          _avg: { durationMs: true },
        }),
        prisma.$queryRaw<DailyRow[]>`
          SELECT date_trunc('day', e."startedAt") AS day,
                 e.status,
                 count(*)::int AS count
          FROM executions e
          JOIN projects p ON p.id = e."projectId"
          WHERE p."userId" = ${userId} AND e."startedAt" >= ${since}
          GROUP BY 1, 2`,
        prisma.execution.groupBy({
          by: ["workflowId"],
          where,
          _count: { _all: true },
          orderBy: { _count: { workflowId: "desc" } },
          take: 5,
        }),
        prisma.workflow.groupBy({
          by: ["isActive"],
          where,
          _count: { _all: true },
        }),
      ])

    const count = (status: ExecutionStatus) =>
      byStatus.find((row) => row.status === status)?._count._all ?? 0
    const total = byStatus.reduce((sum, row) => sum + row._count._all, 0)
    const successCount = count("SUCCESS")

    const days = new Map(
      Array.from({ length: DAYS }, (_, index) => {
        const date = new Date(since)
        date.setUTCDate(since.getUTCDate() + index)
        const key = dayKey(date)
        return [key, { date: key, success: 0, error: 0, other: 0 }]
      })
    )
    for (const row of daily) {
      const entry = days.get(dayKey(new Date(row.day)))
      if (!entry) continue
      if (row.status === "SUCCESS") entry.success += row.count
      else if (row.status === "ERROR") entry.error += row.count
      else entry.other += row.count
    }

    const topIds = byWorkflow.map((row) => row.workflowId)
    const [names, successes] = topIds.length
      ? await Promise.all([
          prisma.workflow.findMany({
            where: { id: { in: topIds } },
            select: { id: true, name: true },
          }),
          prisma.execution.groupBy({
            by: ["workflowId"],
            where: { workflowId: { in: topIds }, status: "SUCCESS" },
            _count: { _all: true },
          }),
        ])
      : [[], []]

    const topWorkflows = byWorkflow.map((row) => {
      const runs = row._count._all
      const success =
        successes.find((s) => s.workflowId === row.workflowId)?._count._all ?? 0
      return {
        id: row.workflowId,
        name: names.find((w) => w.id === row.workflowId)?.name ?? "Unknown",
        total: runs,
        success,
        successRate: runs > 0 ? Math.round((success / runs) * 100) : 0,
      }
    })

    const totalWorkflows = workflows.reduce(
      (sum, row) => sum + row._count._all,
      0
    )

    return NextResponse.json({
      stats: {
        total,
        successCount,
        errorCount: count("ERROR"),
        activeCount: count("PENDING") + count("RUNNING"),
        skippedCount: count("SKIPPED"),
        avgDurationMs: Math.round(duration._avg.durationMs ?? 0),
        successRate: total > 0 ? Math.round((successCount / total) * 100) : 0,
        activeWorkflows:
          workflows.find((row) => row.isActive)?._count._all ?? 0,
        totalWorkflows,
      },
      dailyData: Array.from(days.values()),
      topWorkflows,
    })
  })
}

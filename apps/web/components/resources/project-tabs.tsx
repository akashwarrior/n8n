"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { CredentialsTable } from "@/components/resources/credentials-table"
import { RunsTable } from "@/components/resources/runs-table"
import { WorkflowsTable } from "@/components/resources/workflows-table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const TABS = [
  { value: "workflows", label: "Workflows" },
  { value: "runs", label: "Runs" },
  { value: "credentials", label: "Credentials" },
] as const

export function ProjectTabs({ projectId }: { projectId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const requested = searchParams.get("tab")
  const active =
    TABS.find((tab) => tab.value === requested)?.value ?? "workflows"

  return (
    <Tabs
      value={active}
      onValueChange={(tab: string) =>
        router.replace(`${pathname}?tab=${tab}`, { scroll: false })
      }
      className="gap-5"
    >
      <TabsList className="h-10 bg-muted">
        {TABS.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value} className="px-4">
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="workflows">
        <WorkflowsTable projectId={projectId} />
      </TabsContent>
      <TabsContent value="runs">
        <RunsTable projectId={projectId} />
      </TabsContent>
      <TabsContent value="credentials">
        <CredentialsTable projectId={projectId} />
      </TabsContent>
    </Tabs>
  )
}

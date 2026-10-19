import { PageHeader, SectionHeader } from "@/components/page-header"
import { RunsTable } from "@/components/resources/runs-table"
import { CreateButton } from "@/components/shell/create-button"
import { RunSummary } from "@/components/overview/run-summary"

export const metadata = { title: "Runs" }
export default function RunsPage() {
  return (
    <>
      <PageHeader
        label="Runs"
        art="runs"
        title={
          <>
            Run <em>history.</em>
          </>
        }
        description="See when a workflow ran and check each step’s output."
        actions={<CreateButton />}
      />
      <RunSummary />
      <SectionHeader title="Recent runs" />
      <RunsTable />
    </>
  )
}

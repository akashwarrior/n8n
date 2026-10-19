import { PageHeader } from "@/components/page-header"
import { WorkflowsTable } from "@/components/resources/workflows-table"
import { CreateButton } from "@/components/shell/create-button"

export const metadata = { title: "Workflows" }
export default function WorkflowsPage() {
  return (
    <>
      <PageHeader
        label="Workflows"
        art="workflows"
        title={
          <>
            Your <em>workflows.</em>
          </>
        }
        description="Open a workflow to edit its steps or review past runs."
        actions={<CreateButton />}
      />
      <WorkflowsTable />
    </>
  )
}

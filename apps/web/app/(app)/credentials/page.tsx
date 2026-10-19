import { PageHeader } from "@/components/page-header"
import { CredentialsTable } from "@/components/resources/credentials-table"
import { CreateButton } from "@/components/shell/create-button"

export const metadata = { title: "Credentials" }
export default function CredentialsPage() {
  return (
    <>
      <PageHeader
        label="Credentials"
        art="credentials"
        title={
          <>
            Your <em>credentials.</em>
          </>
        }
        description="Manage the connections your workflows use."
        actions={<CreateButton kind="credential" />}
      />
      <CredentialsTable />
    </>
  )
}

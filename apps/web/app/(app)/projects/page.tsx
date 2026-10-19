import { PageHeader } from "@/components/page-header"
import { ProjectList } from "@/components/resources/project-list"
import { CreateButton } from "@/components/shell/create-button"

export const metadata = { title: "Projects" }
export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        label="Projects"
        art="projects"
        title={
          <>
            Your <em>projects.</em>
          </>
        }
        description="Group workflows and credentials by the work they do."
        actions={<CreateButton kind="project" />}
      />
      <ProjectList />
    </>
  )
}

import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { prisma } from "@n8n/db"
import { requireUser } from "@/lib/session"
import { PageHeader } from "@/components/page-header"
import { ProjectTabs } from "@/components/resources/project-tabs"
import { CreateButton } from "@/components/shell/create-button"

type ProjectPageProps = { params: Promise<{ projectId: string }> }

const getProject = cache(async (projectId: string) => {
  const user = await requireUser()
  return prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: {
      id: true,
      name: true,
      _count: {
        select: { workflows: true, credentials: true, executions: true },
      },
    },
  })
})

export async function generateMetadata({
  params,
}: ProjectPageProps): Promise<Metadata> {
  const { projectId } = await params
  const project = await getProject(projectId)
  return { title: project?.name ?? "Project" }
}

export default async function ProjectPage({
  params,
  searchParams,
}: ProjectPageProps & { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams
  const { projectId } = await params
  const project = await getProject(projectId)
  if (!project) notFound()

  const { workflows, credentials, executions } = project._count

  return (
    <>
      <PageHeader
        art="projects"
        label={project.name}
        title={<em>{project.name}</em>}
        back={{ label: "Projects", href: "/projects" }}
        description={`${workflows} workflow${workflows === 1 ? "" : "s"} · ${executions} run${executions === 1 ? "" : "s"} · ${credentials} credential${credentials === 1 ? "" : "s"}`}
        actions={
          <CreateButton
            kind={tab === "credentials" ? "credential" : "workflow"}
          />
        }
      />
      <ProjectTabs projectId={project.id} />
    </>
  )
}

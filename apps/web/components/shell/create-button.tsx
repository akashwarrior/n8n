"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { api, revalidateApi } from "@/lib/api-client"
import { useProjects } from "@/hooks/use-projects"
import { CredentialFormDialog } from "@/components/credentials/credential-form-dialog"
import { NameDialog } from "@/components/name-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function useCreateWorkflow() {
  const router = useRouter()
  return async (projectId: string) => {
    try {
      const workflow = await api.workflows.create({
        projectId,
        name: "Untitled workflow",
        nodes: [],
        edges: [],
      })
      void revalidateApi("/api/workflows", "/api/analytics", "/api/projects")
      router.push(`/workflows/${workflow.id}`)
    } catch {
      toast.error("Could not create the workflow")
    }
  }
}

/** Creates a project and opens it. */
export function NewProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  return (
    <NameDialog
      open={open}
      onOpenChange={onOpenChange}
      title="New project"
      description="Projects group workflows with the credentials they use."
      submitLabel="Create project"
      onSubmit={async (name) => {
        try {
          const project = await api.projects.create({ name })
          await revalidateApi("/api/projects")
          router.push(`/projects/${project.id}`)
        } catch (error) {
          toast.error("Could not create the project")
          throw error
        }
      }}
    />
  )
}

type Kind = "workflow" | "credential" | "project"

const LABELS: Record<Kind, string> = {
  workflow: "New workflow",
  credential: "Add credential",
  project: "New project",
}

/**
 * The page's primary action. Creates directly when the target project is
 * known, otherwise asks which project to use.
 */
export function CreateButton({ kind = "workflow" }: { kind?: Kind }) {
  const router = useRouter()
  const params = useParams<{ projectId?: string }>()
  const { projects, isLoading } = useProjects()
  const createWorkflow = useCreateWorkflow()
  const [projectOpen, setProjectOpen] = useState(false)
  const [credentialProject, setCredentialProject] = useState<string>()

  const target =
    projects.find((project) => project.id === params.projectId) ??
    (projects.length === 1 ? projects[0] : undefined)
  const create = (projectId: string) =>
    kind === "credential"
      ? setCredentialProject(projectId)
      : createWorkflow(projectId)
  const needsProject = kind === "project" || (!isLoading && !projects.length)
  const label = LABELS[needsProject ? "project" : kind]
  const button = (
    <Button size="lg" disabled={isLoading}>
      <Plus data-icon="inline-start" />
      {label}
    </Button>
  )

  return (
    <>
      {needsProject ? (
        <Button size="lg" onClick={() => setProjectOpen(true)}>
          <Plus data-icon="inline-start" />
          {label}
        </Button>
      ) : target ? (
        <Button size="lg" onClick={() => create(target.id)}>
          <Plus data-icon="inline-start" />
          {label}
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger render={button} />
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Choose a project</DropdownMenuLabel>
              {projects.map((project) => (
                <DropdownMenuItem
                  key={project.id}
                  onClick={() => create(project.id)}
                >
                  <span className="truncate">{project.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <NewProjectDialog open={projectOpen} onOpenChange={setProjectOpen} />
      <CredentialFormDialog
        open={credentialProject !== undefined}
        onOpenChange={(open) => !open && setCredentialProject(undefined)}
        projectId={credentialProject}
        onSaved={() => {
          void revalidateApi("/api/credentials", "/api/projects")
          if (params.projectId) router.refresh()
        }}
      />
    </>
  )
}

"use client"

import Link from "next/link"
import { ArrowUpRight, Folder } from "lucide-react"
import type { Project } from "@n8n/db"
import { cn } from "@/lib/utils"
import { usePaginatedList } from "@/hooks/use-paginated-list"
import { Face, tintOf } from "@/components/illustrations/face"
import { ListFrame } from "@/components/resources/list-frame"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"

type ProjectItem = Project & {
  _count: { workflows: number; credentials: number }
  workflows: { id: string }[]
}

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`

export function ProjectList() {
  const list = usePaginatedList<ProjectItem>({
    endpoint: "/api/projects",
    initial: { sort: "name", order: "asc" },
  })

  return (
    <ListFrame
      list={list}
      searchPlaceholder="Search projects"
      sorts={[
        { id: "name", label: "Name A–Z", sort: "name", order: "asc" },
        { id: "recent", label: "Newest", sort: "createdAt", order: "desc" },
      ]}
      empty={
        <Empty className="mt-5 rounded-3xl bg-surface">
          <EmptyHeader>
            <EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>
              Create a project to get started.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    >
      <div className="mt-10 grid gap-x-3 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-4.5">
        {list.items.map((project) => (
          <Card
            key={project.id}
            className={cn(
              // The ::before draws the folder tab above the card.
              "relative overflow-visible rounded-3xl rounded-tl-none p-5 text-tint-foreground ring-0 transition-transform before:absolute before:bottom-[calc(100%-1px)] before:left-0 before:h-5 before:w-[38%] before:origin-bottom before:skew-x-24 before:rounded-t-xl before:bg-inherit hover:-translate-y-0.5 lg:p-6",
              tintOf(project.id).bg
            )}
          >
            <CardHeader className="gap-2 px-0">
              <Folder className="size-6" />
              <CardAction>
                <ArrowUpRight className="size-5" />
              </CardAction>
              <CardTitle className="mt-2 text-2xl leading-tight font-medium tracking-[-0.04em] wrap-anywhere lg:mt-4">
                <Link
                  href={`/projects/${project.id}`}
                  className="after:absolute after:inset-0"
                >
                  {project.name}
                </Link>
              </CardTitle>
              <CardDescription className="text-tint-foreground">
                {plural(project._count.workflows, "workflow")} ·{" "}
                {plural(project._count.credentials, "credential")}
              </CardDescription>
            </CardHeader>
            <CardFooter className="min-h-8 gap-1 px-0">
              {project.workflows.length
                ? project.workflows.map((workflow) => (
                    <Face key={workflow.id} id={workflow.id} />
                  ))
                : "Empty project"}
            </CardFooter>
          </Card>
        ))}
      </div>
    </ListFrame>
  )
}

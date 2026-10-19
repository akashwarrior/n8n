"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import {
  Ellipsis,
  Folder,
  History,
  House,
  KeyRound,
  PanelLeft,
  Pencil,
  Plus,
  Trash2,
  Workflow as WorkflowIcon,
} from "lucide-react"
import type { Project } from "@n8n/db"
import {
  api,
  fetchAllPages,
  revalidateApi,
  STARRED_WORKFLOWS_KEY,
  type WorkflowItem,
} from "@/lib/api-client"
import { site } from "@/lib/site"
import { cn } from "@/lib/utils"
import { useProjects } from "@/hooks/use-projects"
import { Logo, LogoMark } from "@/components/brand/logo"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Face, tintOf } from "@/components/illustrations/face"
import { NameDialog } from "@/components/name-dialog"
import { NewProjectDialog } from "@/components/shell/create-button"
import { NavUser, type SidebarUser } from "@/components/shell/nav-user"
import { WorkspaceSearch } from "@/components/shell/workspace-search"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const NAV = [
  { title: "Home", href: "/", icon: House },
  { title: "Workflows", href: "/workflows", icon: WorkflowIcon },
  { title: "Runs", href: "/runs", icon: History },
  { title: "Credentials", href: "/credentials", icon: KeyRound },
  { title: "Projects", href: "/projects", icon: Folder },
]

/** Roomier rows than the shadcn default, with the lavender active state. */
const ITEM =
  "h-10 gap-3 rounded-xl px-3 text-[15px] data-active:bg-accent data-active:text-accent-foreground [&_svg]:size-4.5"

export function AppSidebar({ user }: { user: SidebarUser }) {
  const pathname = usePathname()
  const { setOpenMobile, state, isMobile, toggleSidebar } = useSidebar()
  const collapsed = !isMobile && state === "collapsed"
  const closeMobile = () => setOpenMobile(false)
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3.5 px-3.5 pt-6">
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Expand sidebar"
                  onClick={toggleSidebar}
                  className="group/logo-toggle relative rounded-xl hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                />
              }
            >
              <LogoMark className="size-5 transition-[opacity,transform] duration-200 ease-out group-hover/logo-toggle:scale-75 group-hover/logo-toggle:opacity-0 group-focus-visible/logo-toggle:scale-75 group-focus-visible/logo-toggle:opacity-0 motion-reduce:transition-none" />
              <PanelLeft className="absolute size-4.5 scale-75 opacity-0 transition-[opacity,transform] duration-200 ease-out group-hover/logo-toggle:scale-100 group-hover/logo-toggle:opacity-100 group-focus-visible/logo-toggle:scale-100 group-focus-visible/logo-toggle:opacity-100 motion-reduce:transition-none" />
            </TooltipTrigger>
            <TooltipContent side="right" align="center">
              Expand sidebar
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              onClick={closeMobile}
              aria-label={`${site.name} home`}
              className="rounded-lg px-1.5"
            >
              <Logo size="sm" />
            </Link>
            <SidebarTrigger
              aria-label={isMobile ? "Close sidebar" : "Collapse sidebar"}
            />
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceSearch className={ITEM} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-1.5">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    className={ITEM}
                    tooltip={item.title}
                    isActive={isActive(item.href)}
                    render={<Link href={item.href} onClick={closeMobile} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <ProjectsGroup onNavigate={closeMobile} />
        <StarredGroup onNavigate={closeMobile} />
      </SidebarContent>

      <SidebarFooter className="px-3.5 pb-4">
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function ProjectsGroup({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { projects, isLoading, mutate } = useProjects()
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState<Project | null>(null)
  const [deleting, setDeleting] = useState<Project | null>(null)

  const renameProject = async (name: string) => {
    if (!renaming) return
    try {
      await api.projects.update(renaming.id, { name })
      await mutate()
      void revalidateApi("/api/")
      router.refresh()
    } catch (error) {
      toast.error("Could not rename the project")
      throw error
    }
  }

  const deleteProject = async () => {
    if (!deleting) return
    try {
      await api.projects.delete(deleting.id)
      await mutate()
      void revalidateApi("/api/")
      toast.success("Project deleted")
      if (pathname.startsWith(`/projects/${deleting.id}`)) router.replace("/")
    } catch (error) {
      toast.error("Could not delete the project")
      throw error
    }
  }

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarGroupAction title="New project" onClick={() => setCreating(true)}>
        <Plus />
        <span className="sr-only">New project</span>
      </SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {isLoading &&
            [0, 1].map((index) => (
              <SidebarMenuItem key={index}>
                <Skeleton className="h-9 w-full rounded-xl" />
              </SidebarMenuItem>
            ))}
          {projects.map((project) => {
            const href = `/projects/${project.id}`
            return (
              <SidebarMenuItem key={project.id}>
                <SidebarMenuButton
                  className={ITEM}
                  isActive={pathname.startsWith(href)}
                  render={<Link href={href} onClick={onNavigate} />}
                >
                  <Folder className={cn(tintOf(project.id).fill)} />
                  <span>{project.name}</span>
                </SidebarMenuButton>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<SidebarMenuAction showOnHover className="top-2" />}
                  >
                    <Ellipsis />
                    <span className="sr-only">{project.name} options</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="right"
                    align="start"
                    className="w-44"
                  >
                    <DropdownMenuItem onClick={() => setRenaming(project)}>
                      <Pencil />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeleting(project)}
                    >
                      <Trash2 />
                      Delete project
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>

      <NewProjectDialog
        open={creating}
        onOpenChange={(open) => {
          setCreating(open)
          if (!open) onNavigate()
        }}
      />
      <NameDialog
        open={renaming !== null}
        onOpenChange={(open) => !open && setRenaming(null)}
        title="Rename project"
        initialName={renaming?.name}
        onSubmit={renameProject}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "project"}?`}
        description="Its workflows, credentials and run history are deleted with it. This cannot be undone."
        confirmLabel="Delete project"
        onConfirm={deleteProject}
      />
    </SidebarGroup>
  )
}

function StarredGroup({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname()
  const { data } = useSWR<WorkflowItem[]>(STARRED_WORKFLOWS_KEY, fetchAllPages)
  if (!data?.length) return null

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>Starred</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {data.map((workflow) => {
            const href = `/workflows/${workflow.id}`
            return (
              <SidebarMenuItem key={workflow.id}>
                <SidebarMenuButton
                  className={ITEM}
                  isActive={pathname === href}
                  render={<Link href={href} onClick={onNavigate} />}
                >
                  <Face id={workflow.id} className="size-5.5!" />
                  <span>{workflow.name}</span>
                </SidebarMenuButton>
                {workflow.lastExecution?.status === "ERROR" && (
                  <SidebarMenuBadge>
                    <span
                      title="Last run failed"
                      className="size-1.5 rounded-full bg-destructive"
                    />
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

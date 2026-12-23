"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { Search } from "lucide-react"
import { fetcher, type WorkflowItem } from "@/lib/api-client"
import type { Page } from "@/lib/pagination"
import { cn } from "@/lib/utils"
import { Face } from "@/components/illustrations/face"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar"

export function WorkspaceSearch({ className }: { className?: string }) {
  const router = useRouter()
  const { setOpenMobile } = useSidebar()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 200)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"]')
      ) {
        event.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  const { data, error } = useSWR<Page<WorkflowItem>>(
    open
      ? `/api/workflows?sort=updatedAt&order=desc&limit=10&q=${encodeURIComponent(search)}`
      : null,
    fetcher
  )

  return (
    <>
      <SidebarMenuButton
        variant="outline"
        tooltip="Search workflows"
        className={cn("text-muted-foreground", className)}
        onClick={() => setOpen(true)}
      >
        <Search />
        <span>Search</span>
        <Kbd className="ml-auto group-data-[collapsible=icon]:hidden">⌘ K</Kbd>
      </SidebarMenuButton>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search workflows"
        description="Find a workflow across your projects."
      >
        <Command shouldFilter={false} label="Search workflows">
          <CommandInput
            placeholder="Search workflows"
            aria-label="Search workflows"
            maxLength={50}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            {error ? (
              <p role="alert" className="p-3 text-destructive">
                Could not load workflows.
              </p>
            ) : !data || query.trim() !== search ? (
              <p role="status" className="p-3 text-muted-foreground">
                Searching…
              </p>
            ) : (
              <>
                <CommandEmpty>No matching workflows.</CommandEmpty>
                <CommandGroup>
                  {data.items.map((workflow) => (
                    <CommandItem
                      key={workflow.id}
                      value={workflow.id}
                      onSelect={() => {
                        setOpen(false)
                        setOpenMobile(false)
                        router.push(`/workflows/${workflow.id}`)
                      }}
                    >
                      <Face id={workflow.id} />
                      <span className="truncate">{workflow.name}</span>
                      <CommandShortcut className="truncate tracking-normal">
                        {workflow.project?.name}
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

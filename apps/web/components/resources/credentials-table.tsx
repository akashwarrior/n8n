"use client"

import { Fragment, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  LockKeyhole,
  Ellipsis,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { CREDENTIAL_PROVIDERS, findProvider } from "@n8n/actions"
import { api, revalidateApi, type CredentialItem } from "@/lib/api-client"
import { formatDateTime, formatRelative } from "@/lib/format"
import { usePaginatedList } from "@/hooks/use-paginated-list"
import { ActionTile } from "@/components/action-icon"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { CredentialFormDialog } from "@/components/credentials/credential-form-dialog"
import {
  ListFrame,
  FilterSelect,
  ProjectFilter,
  type SortOption,
} from "@/components/resources/list-frame"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

const SORTS: readonly SortOption[] = [
  { id: "updated", label: "Last updated", sort: "updatedAt", order: "desc" },
  { id: "newest", label: "Newest", sort: "createdAt", order: "desc" },
  { id: "nameAsc", label: "Name A–Z", sort: "name", order: "asc" },
]

export function CredentialsTable({ projectId }: { projectId?: string }) {
  const router = useRouter()
  function refreshProjects() {
    if (projectId) router.refresh()
    void revalidateApi("/api/projects")
  }
  const list = usePaginatedList<CredentialItem>({
    endpoint: "/api/credentials",
    scope: projectId ? { projectId } : undefined,
    initial: { sort: "updatedAt", order: "desc" },
  })
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<CredentialItem | null>(null)
  const [deleting, setDeleting] = useState<CredentialItem | null>(null)

  const remove = async () => {
    if (!deleting) return
    try {
      await api.credentials.delete(deleting.id)
      refreshProjects()
      await list.mutate()
      toast.success("Credential deleted")
    } catch (error) {
      toast.error("Could not delete the credential")
      throw error
    }
  }

  return (
    <>
      <ListFrame
        list={list}
        searchPlaceholder="Search credentials"
        sorts={SORTS}
        filters={
          <>
            {!projectId && <ProjectFilter list={list} />}
            <FilterSelect
              label="Service"
              allLabel="All services"
              options={CREDENTIAL_PROVIDERS.map((p) => ({
                label: p.label,
                value: p.id,
              }))}
              value={list.query.filters.provider}
              onChange={(provider) => list.setQuery({ filters: { provider } })}
            />
          </>
        }
        empty={
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <KeyRound />
              </EmptyMedia>
              <EmptyTitle>No credentials stored</EmptyTitle>
              <EmptyDescription>
                Steps like Send email, AI prompt, HTTP auth, and Webhook auth
                use encrypted credentials.
              </EmptyDescription>
            </EmptyHeader>
            {projectId && (
              <EmptyContent>
                <Button onClick={() => setCreating(true)}>
                  <Plus data-icon="inline-start" />
                  Add credential
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      >
        <ItemGroup className="gap-0">
          {list.items.map((credential, index) => (
            <Fragment key={credential.id}>
              {index > 0 && <ItemSeparator className="my-0" />}
              <Item className="relative hover:bg-surface">
                <ItemMedia>
                  <ActionTile size="lg" provider={credential.provider} />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="text-base">
                    <button
                      type="button"
                      onClick={() => setEditing(credential)}
                      className="truncate text-left after:absolute after:inset-0"
                    >
                      {credential.name}
                    </button>
                  </ItemTitle>
                  <ItemDescription>
                    {findProvider(credential.provider)?.label ??
                      credential.provider}
                    {credential.project && ` · ${credential.project.name}`}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <time
                    title={formatDateTime(credential.updatedAt)}
                    className="text-muted-foreground max-sm:hidden"
                  >
                    {formatRelative(credential.updatedAt)}
                  </time>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="relative text-muted-foreground"
                          aria-label={`${credential.name} options`}
                        />
                      }
                    >
                      <Ellipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onClick={() => setEditing(credential)}>
                        <Pencil />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleting(credential)}
                      >
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      </ListFrame>
      <p className="my-5 flex items-center gap-2.5 text-sm text-muted-foreground">
        <LockKeyhole className="size-3.5 shrink-0" />
        Credential values are encrypted with AES-256-GCM at rest.
      </p>

      <CredentialFormDialog
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (open) return
          setCreating(false)
          setEditing(null)
        }}
        projectId={projectId}
        credential={editing}
        onSaved={() => {
          void list.mutate()
          refreshProjects()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "credential"}?`}
        description="Workflows using this credential will not run until another credential is selected."
        confirmLabel="Delete credential"
        onConfirm={remove}
      />
    </>
  )
}

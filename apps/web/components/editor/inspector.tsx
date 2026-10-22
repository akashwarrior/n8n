"use client"

import { useSyncExternalStore } from "react"
import { useAtomValue, useSetAtom } from "jotai"
import { useReactFlow } from "@xyflow/react"
import { ArrowLeft, ArrowRight, CircleAlert, Trash2, X } from "lucide-react"
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  findNodeAction,
  findProvider,
  getActionDefaults,
  getActionId,
  getNodeDisplayName,
  isFieldVisible,
  isJsonField,
  PROVIDER_IDS,
  type ActionId,
  type Provider,
  type ProviderId,
} from "@n8n/actions"
import { getUpstreamNodes, type WorkflowNode } from "@/lib/workflow"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { ActionIcon, ActionTile, stepStyle } from "@/components/action-icon"
import { getSelectableProviders } from "@/components/editor/action-menu"
import { ConfigField } from "@/components/editor/config-fields"
import { CredentialPicker } from "@/components/editor/credential-picker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  deleteNodeAtom,
  deleteSelectedNodesAtom,
  edgesAtom,
  hasWebhookTriggerAtom,
  inspectorOpenAtom,
  inspectorVisibleAtom,
  nodesAtom,
  problemsAtom,
  projectIdAtom,
  triggerAtom,
  selectedNodesAtom,
  selectNodeAtom,
  setNodeActionAtom,
  updateNodeConfigAtom,
  updateNodeDataAtom,
  workflowIdAtom,
} from "@/store/workflow-store"

export function Inspector() {
  const isMobile = useIsMobile()
  const setOpen = useSetAtom(inspectorOpenAtom)
  const selected = useAtomValue(selectedNodesAtom)
  const visible = useAtomValue(inspectorVisibleAtom)
  const close = () => setOpen(false)

  if (isMobile) {
    return (
      <Drawer
        open={visible}
        onOpenChange={setOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="rounded-t-3xl rounded-b-none border-x-0 border-b-0 [--drawer-content-height:85dvh] [--drawer-inset:0px] data-[swipe-axis=y]:[--drawer-content-max-height:85dvh]">
          <DrawerTitle className="sr-only">Step settings</DrawerTitle>
          <DrawerDescription className="sr-only">
            Configure the selected step
          </DrawerDescription>
          <InspectorBody selected={selected} onClose={close} />
        </DrawerContent>
      </Drawer>
    )
  }

  if (!visible) return null

  return (
    <Card className="absolute top-3 right-3 bottom-3 z-20 flex w-[23rem] animate-in flex-col gap-0 overflow-hidden rounded-3xl py-0 shadow-lg shadow-foreground/5 duration-200 fade-in slide-in-from-right-4">
      <InspectorBody selected={selected} onClose={close} />
    </Card>
  )
}

function InspectorBody({
  selected,
  onClose,
}: {
  selected: WorkflowNode[]
  onClose: () => void
}) {
  if (selected.length > 1) {
    return <MultiSelection count={selected.length} onClose={onClose} />
  }
  const node = selected[0]
  if (!node) return null
  return <NodeInspector key={node.id} node={node} onClose={onClose} />
}

function PanelHeader({
  provider,
  actionId,
  children,
  onClose,
}: {
  provider?: string
  actionId?: string
  children: React.ReactNode
  onClose: () => void
}) {
  return (
    <div
      className={cn(
        "flex min-h-16 shrink-0 items-center gap-3 border-b px-5 py-3",
        actionId &&
          cn(
            "border-transparent py-4.5 text-tint-foreground max-md:mx-3 max-md:mt-2 max-md:rounded-2xl",
            stepStyle(provider, actionId).tint
          )
      )}
    >
      {children}
      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto text-current opacity-70 hover:bg-tint-surface hover:opacity-100"
        aria-label="Close panel"
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  )
}

function MultiSelection({
  count,
  onClose,
}: {
  count: number
  onClose: () => void
}) {
  const deleteSelected = useSetAtom(deleteSelectedNodesAtom)
  return (
    <>
      <PanelHeader onClose={onClose}>
        <p className="text-sm font-medium">{count} steps selected</p>
      </PanelHeader>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <p className="text-sm text-muted-foreground">
          Drag any of them to move the group, or delete them together. Undo
          brings them back.
        </p>
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => deleteSelected()}
        >
          <Trash2 />
          Delete {count} steps
        </Button>
      </div>
    </>
  )
}

function StepNavigation({ id }: { id: string }) {
  const edges = useAtomValue(edgesAtom)
  const nodes = useAtomValue(nodesAtom)
  const select = useSetAtom(selectNodeAtom)
  const { setCenter, getZoom } = useReactFlow()
  const mobile = useIsMobile()
  const before = nodes.filter((n) =>
    edges.some((e) => e.target === id && e.source === n.id)
  )
  const after = nodes.filter((n) =>
    edges.some((e) => e.source === id && e.target === n.id)
  )
  if (!before.length && !after.length) return null

  function jump(node: WorkflowNode) {
    select(node.id)
    const zoom = getZoom()
    // Keep the step centered in the part of the canvas beside the inspector.
    const offset = mobile ? 0 : 196 / zoom
    void setCenter(
      node.position.x + NODE_WIDTH / 2 + offset,
      node.position.y + NODE_HEIGHT / 2,
      { zoom, duration: 180 }
    )
  }
  const title = ({ data }: WorkflowNode) =>
    getNodeDisplayName(data) || "New step"
  function control(choices: WorkflowNode[], next: boolean) {
    if (!choices.length) return null
    const label = next ? "Next" : "Previous"
    const single = choices.length === 1
    const text = single ? title(choices[0]!) : choices.length + " steps"
    const button = (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-w-0 flex-1 justify-center rounded-xl text-xs hover:bg-card hover:shadow-xs"
        aria-label={label + " · " + text}
        title={text}
        onClick={single ? () => jump(choices[0]!) : undefined}
      >
        {!next && <ArrowLeft className="size-3.5 shrink-0" />}
        <span className="truncate">{text}</span>
        {next && <ArrowRight className="size-3.5 shrink-0" />}
      </Button>
    )
    if (single) return button
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={button} />
        <DropdownMenuContent className="max-h-64 w-60">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{label} steps</DropdownMenuLabel>
            {choices.map((node) => (
              <DropdownMenuItem key={node.id} onClick={() => jump(node)}>
                <ActionIcon
                  provider={node.data.provider}
                  actionId={getActionId(node.data)}
                />
                <span className="truncate">{title(node)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <nav
      aria-label="Connected steps"
      className="flex shrink-0 items-center gap-1 border-b bg-surface px-3 py-1"
    >
      {control(before, false)}
      {control(after, true)}
    </nav>
  )
}

function NodeInspector({
  node,
  onClose,
}: {
  node: WorkflowNode
  onClose: () => void
}) {
  const nodes = useAtomValue(nodesAtom)
  const edges = useAtomValue(edgesAtom)
  const projectId = useAtomValue(projectIdAtom)
  const workflowId = useAtomValue(workflowIdAtom)
  const problem = useAtomValue(problemsAtom).nodeProblems.get(node.id)
  const trigger = useAtomValue(triggerAtom)
  const hasWebhookTrigger = useAtomValue(hasWebhookTriggerAtom)
  const updateData = useSetAtom(updateNodeDataAtom)
  const updateConfig = useSetAtom(updateNodeConfigAtom)
  const setAction = useSetAtom(setNodeActionAtom)
  const deleteNode = useSetAtom(deleteNodeAtom)
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  )

  const { data } = node
  const actionId = getActionId(data)
  const provider = findProvider(data.provider)
  const action = findNodeAction(data)
  const credential = action?.credential
  const upstream = getUpstreamNodes(nodes, edges, node.id)
  const defaults =
    action && data.provider ? getActionDefaults(data.provider, action.id) : {}
  const isTrigger = data.provider === PROVIDER_IDS.TRIGGER
  // An unconfigured step can become the trigger while the workflow has none.
  const pickerMode =
    isTrigger ||
    (!action && !trigger && !edges.some((e) => e.target === node.id))
      ? "triggers"
      : "actions"
  const selectableProviders = getSelectableProviders(pickerMode, {
    hasWebhookTrigger,
    currentActionId: actionId,
  })
  const selectItems = selectableProviders.flatMap((group) =>
    group.actions.map((option) => ({
      value: `${group.id}:${option.id}`,
      label: option.label,
    }))
  )
  const visibleFields = (action?.config ?? []).filter((field) =>
    isFieldVisible(field.showWhen, data.config, defaults)
  )

  const configValue = (name: string): unknown => {
    if (name === "webhookUrl") return `${origin}/api/webhooks/${workflowId}`
    const value = data.config?.[name]
    return value === undefined ? defaults[name] : value
  }

  return (
    <>
      <PanelHeader
        provider={data.provider}
        actionId={actionId}
        onClose={onClose}
      >
        {action ? (
          <ActionTile
            provider={data.provider}
            actionId={actionId}
            className="size-10 rounded-2xl bg-tint-surface"
          />
        ) : (
          <span className="size-8 rounded-xl border border-dashed" />
        )}
        <div className="min-w-0">
          <p className="truncate text-lg leading-tight font-medium tracking-[-0.035em]">
            {data.label || action?.label || "New step"}
          </p>
          <p className="truncate text-xs opacity-70">
            {action
              ? isTrigger
                ? "Workflow trigger"
                : `${provider?.label} · Step`
              : "Not configured"}
          </p>
        </div>
      </PanelHeader>

      <StepNavigation id={node.id} />
      <ScrollArea className="min-h-0 flex-1">
        {problem && (
          <Alert
            variant="destructive"
            className="rounded-none border-x-0 border-t-0 bg-destructive/5"
          >
            <CircleAlert />
            <AlertDescription>{problem}</AlertDescription>
          </Alert>
        )}

        {!action ? (
          <ActionPicker
            title={
              pickerMode === "triggers"
                ? "How should this workflow start?"
                : "What should this step do?"
            }
            providers={selectableProviders}
            onPick={(providerId, id) =>
              setAction({ id: node.id, provider: providerId, actionId: id })
            }
          />
        ) : (
          <FieldGroup className="gap-6 p-5">
            <FieldSet>
              <FieldLegend variant="label">
                {isTrigger ? "Trigger" : "Action"}
              </FieldLegend>
              <Field>
                <Select
                  value={`${data.provider}:${actionId}`}
                  items={selectItems}
                  onValueChange={(value) => {
                    if (!value) return
                    const [providerId, id] = value.split(":") as [
                      ProviderId,
                      ActionId,
                    ]
                    setAction({
                      id: node.id,
                      provider: providerId,
                      actionId: id,
                    })
                  }}
                >
                  <SelectTrigger
                    aria-label={isTrigger ? "Trigger" : "Action"}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableProviders.map((group) => (
                      <SelectGroup key={group.id}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {group.actions.map((option) => (
                          <SelectItem
                            key={option.id}
                            value={`${group.id}:${option.id}`}
                          >
                            <ActionIcon
                              provider={group.id}
                              actionId={option.id}
                            />
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>{action.description}</FieldDescription>
              </Field>
              {credential && (
                <CredentialPicker
                  id={`${node.id}-credential`}
                  projectId={projectId}
                  provider={credential.provider}
                  required={credential.required}
                  label={credential.label}
                  description={credential.description}
                  value={(data.config?.credentialId as string) ?? ""}
                  onChange={(value) =>
                    updateConfig({ id: node.id, key: "credentialId", value })
                  }
                />
              )}
            </FieldSet>

            {visibleFields.length > 0 && (
              <>
                <FieldSeparator />
                <FieldSet>
                  <FieldLegend variant="label">Parameters</FieldLegend>
                  {upstream.length > 0 && (
                    <FieldDescription>
                      Type <code className="font-mono">{"{{"}</code> to use the
                      output of an earlier step.
                    </FieldDescription>
                  )}
                  <FieldGroup className="gap-5">
                    {visibleFields.map((field) => (
                      <ConfigField
                        key={field.name}
                        nodeId={node.id}
                        field={
                          field.type === "json" &&
                          !isJsonField(field, data.config)
                            ? { ...field, type: "textarea" }
                            : field
                        }
                        upstream={upstream}
                        value={configValue(field.name)}
                        onChange={(value) =>
                          updateConfig({ id: node.id, key: field.name, value })
                        }
                      />
                    ))}
                  </FieldGroup>
                </FieldSet>
              </>
            )}

            <FieldSeparator />
            <FieldSet>
              <FieldLegend variant="label">Settings</FieldLegend>
              <FieldGroup className="gap-5">
                <Field>
                  <FieldLabel htmlFor={`${node.id}-label`}>Name</FieldLabel>
                  <Input
                    id={`${node.id}-label`}
                    maxLength={100}
                    placeholder={action.label}
                    value={data.label ?? ""}
                    onChange={(event) =>
                      updateData({
                        id: node.id,
                        data: { label: event.target.value },
                      })
                    }
                  />
                  <FieldDescription>
                    Later steps refer to this one by its name.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${node.id}-notes`}>Notes</FieldLabel>
                  <Textarea
                    id={`${node.id}-notes`}
                    maxLength={500}
                    className="min-h-16"
                    placeholder="What this step is for"
                    value={data.description ?? ""}
                    onChange={(event) =>
                      updateData({
                        id: node.id,
                        data: { description: event.target.value },
                      })
                    }
                  />
                </Field>
                {!isTrigger && (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor={`${node.id}-enabled`}>
                        Enabled
                      </FieldLabel>
                      <FieldDescription>
                        A disabled step is skipped, along with everything after
                        it.
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id={`${node.id}-enabled`}
                      checked={data.enabled !== false}
                      onCheckedChange={(enabled) =>
                        updateData({ id: node.id, data: { enabled } })
                      }
                    />
                  </Field>
                )}
              </FieldGroup>
            </FieldSet>
          </FieldGroup>
        )}
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-between border-t px-4 py-2.5">
        <code className="truncate font-mono text-[10.5px] text-muted-foreground">
          {node.id}
        </code>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => deleteNode(node.id)}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 data-icon="inline-start" />
          Delete
        </Button>
      </div>
    </>
  )
}

function ActionPicker({
  title,
  providers,
  onPick,
}: {
  title: string
  providers: Provider[]
  onPick: (provider: ProviderId, actionId: ActionId) => void
}) {
  return (
    <div className="flex flex-col gap-5 p-4">
      <p className="text-sm text-muted-foreground">{title}</p>
      {providers.map((provider) => (
        <div key={provider.id} className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            {provider.label}
          </p>
          <ItemGroup className="gap-1.5">
            {provider.actions.map((action) => (
              <Item
                key={action.id}
                variant="outline"
                size="sm"
                render={
                  <button
                    type="button"
                    className="w-full text-left hover:bg-muted"
                    onClick={() => onPick(provider.id, action.id)}
                  />
                }
              >
                <ItemMedia>
                  <ActionTile provider={provider.id} actionId={action.id} />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{action.label}</ItemTitle>
                  <ItemDescription>{action.description}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        </div>
      ))}
    </div>
  )
}

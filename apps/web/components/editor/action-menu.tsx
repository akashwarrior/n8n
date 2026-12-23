"use client"

import { Fragment } from "react"
import {
  ACTION_IDS,
  ACTION_PROVIDERS,
  PROVIDER_IDS,
  type ActionId,
  type Provider,
  type ProviderId,
} from "@n8n/actions"
import { ActionTile } from "@/components/action-icon"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

export type ActionChoice = { provider: ProviderId; actionId: ActionId }
type ActionMenuMode = "triggers" | "actions"

export function getSelectableProviders(
  mode: ActionMenuMode,
  options?: { hasWebhookTrigger?: boolean; currentActionId?: string }
): Provider[] {
  const allowRespond =
    Boolean(options?.hasWebhookTrigger) ||
    options?.currentActionId === ACTION_IDS.RESPOND_WEBHOOK

  return ACTION_PROVIDERS.filter((provider) =>
    mode === "triggers"
      ? provider.id === PROVIDER_IDS.TRIGGER
      : provider.id !== PROVIDER_IDS.TRIGGER
  )
    .map((provider) => ({
      ...provider,
      actions: provider.actions.filter(
        (action) => action.id !== ACTION_IDS.RESPOND_WEBHOOK || allowRespond
      ),
    }))
    .filter((provider) => provider.actions.length > 0)
}

// Dropdown items grouped by provider. The separator sits outside the group,
// as Base UI expects.
export function ActionMenuItems({
  mode,
  hasWebhookTrigger = false,
  onSelect,
}: {
  mode: ActionMenuMode
  hasWebhookTrigger?: boolean
  onSelect: (choice: ActionChoice) => void
}) {
  const groups = getSelectableProviders(mode, { hasWebhookTrigger })
  return groups.map((provider, index) => (
    <Fragment key={provider.id}>
      {index > 0 && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        <DropdownMenuLabel>{provider.label}</DropdownMenuLabel>
        {provider.actions.map((action) => (
          <DropdownMenuItem
            key={action.id}
            onClick={() =>
              onSelect({ provider: provider.id, actionId: action.id })
            }
          >
            <ActionTile provider={provider.id} actionId={action.id} size="sm" />
            <span className="truncate">{action.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </Fragment>
  ))
}

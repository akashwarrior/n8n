"use client";

import {
  Clock,
  GitBranch,
  Globe,
  HelpCircle,
  Mail,
  Play,
  Settings,
  Webhook as WebhookIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProviderType } from "@n8n/actions/types";

const PROVIDER_ICONS: Record<
  ProviderType,
  Record<string, { icon: LucideIcon; className?: string }>
> = {
  resend: { default: { icon: Mail } },
  system: {
    default: { icon: Settings },
    "http-request": { icon: Globe, className: "text-yellow-400" },
    condition: { icon: GitBranch, className: "text-pink-400" },
  },
  triggers: {
    default: { icon: Play },
    Manual: { icon: Play, className: "text-emerald-500" },
    Schedule: { icon: Clock, className: "text-orange-500" },
    Webhook: { icon: WebhookIcon, className: "text-blue-500" },
  },
};

interface ActionIconProps {
  type?: ProviderType;
  className?: string;
  actionId?: string;
}

export function ActionIcon({
  type,
  className = "size-12",
  actionId = "",
}: ActionIconProps) {
  const entry = type
    ? PROVIDER_ICONS[type]?.[actionId] || PROVIDER_ICONS[type]?.default
    : undefined;

  if (!entry) {
    return <HelpCircle className={className} />;
  }

  const { icon: Icon, className: colorClass } = entry;
  return <Icon className={cn(className, colorClass)} />;
}
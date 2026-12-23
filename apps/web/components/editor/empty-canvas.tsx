"use client"

import { useAtomValue, useSetAtom } from "jotai"
import { ArrowUpRight, Sparkles } from "lucide-react"
import { findProvider, PROVIDER_IDS, ACTION_IDS } from "@n8n/actions"
import { aiEnabledAtom, aiPromptOpenAtom } from "@/store/workflow-store"
import { cn } from "@/lib/utils"
import { stepStyle } from "@/components/action-icon"
import { Character } from "@/components/illustrations/character"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ActionChoice } from "./action-menu"

const artwork = {
  [ACTION_IDS.MANUAL]: {
    shape: "flower",
    color: 4,
    title: "Manually",
    caption: "Press Run whenever you’re ready.",
  },
  [ACTION_IDS.SCHEDULE]: {
    shape: "clock",
    color: 0,
    title: "On a schedule",
    caption: "Run on an interval, daily, weekly, or cron.",
  },
  [ACTION_IDS.WEBHOOK]: {
    shape: "cloud",
    color: 5,
    title: "With a webhook",
    caption: "Start when an app calls your URL.",
  },
} as const

export function EmptyCanvas({
  onAdd,
}: {
  onAdd: (choice: ActionChoice) => void
}) {
  const aiEnabled = useAtomValue(aiEnabledAtom)
  const openAi = useSetAtom(aiPromptOpenAtom)
  const triggers = findProvider(PROVIDER_IDS.TRIGGER)?.actions ?? []
  return (
    <section className="absolute inset-0 flex overflow-auto bg-radial from-surface from-20% to-transparent to-80% px-4 pt-6 pb-24 text-center sm:px-6 sm:pt-9 sm:pb-28">
      <div className="m-auto w-full max-w-96 sm:max-w-194">
        <h1 className="text-[clamp(2rem,4.1vw,3.9rem)] leading-tight tracking-[-0.06em]">
          How should it <em>start?</em>
        </h1>
        <p className="mt-2.5 mb-5 text-muted-foreground sm:mt-3.5 sm:mb-8 sm:text-base">
          Choose a trigger for your workflow.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-3 sm:gap-4">
          {triggers.map((trigger, i) => {
            const art = artwork[trigger.id as keyof typeof artwork]
            return (
              <Card
                key={trigger.id}
                className={cn(
                  "group/trigger relative flex-row items-center gap-4 rounded-3xl p-4 text-left text-tint-foreground ring-0 transition-transform hover:-translate-y-1 sm:flex-col sm:items-start sm:p-6",
                  stepStyle(PROVIDER_IDS.TRIGGER, trigger.id).tint
                )}
              >
                <svg
                  viewBox="-62 -62 124 124"
                  aria-hidden="true"
                  className="w-12 shrink-0 -rotate-10 transition-transform group-hover/trigger:rotate-6 sm:w-15"
                >
                  <Character
                    shape={art?.shape ?? "block"}
                    color={art?.color ?? 2}
                    index={i}
                  />
                </svg>
                <CardHeader className="w-full flex-1 gap-1 px-0">
                  <CardTitle className="text-lg font-medium tracking-[-0.045em] sm:text-2xl">
                    <button
                      type="button"
                      className="text-left after:absolute after:inset-0"
                      onClick={() =>
                        onAdd({
                          provider: PROVIDER_IDS.TRIGGER,
                          actionId: trigger.id,
                        })
                      }
                    >
                      {art?.title ?? trigger.label}
                    </button>
                  </CardTitle>
                  <CardDescription className="text-tint-foreground/70 sm:max-w-45 sm:text-[15px]">
                    {art?.caption ?? trigger.description}
                  </CardDescription>
                </CardHeader>
                <ArrowUpRight className="size-5 shrink-0 sm:absolute sm:top-5.5 sm:right-5.5" />
              </Card>
            )
          })}
        </div>
        {aiEnabled && (
          <Button
            variant="outline"
            size="lg"
            className="mt-5 bg-card sm:mt-7"
            onClick={() => openAi(true)}
          >
            <Sparkles data-icon="inline-start" />
            Draft a workflow with AI
          </Button>
        )}
      </div>
    </section>
  )
}

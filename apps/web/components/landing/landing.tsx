"use client"

import { ArrowUpRight } from "lucide-react"
import { Character } from "@/components/illustrations/character"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Closing } from "./closing"
import { DigestCanvas } from "./digest-canvas"
import { ExampleArt } from "./example-art"
import { Questions } from "./faq"
import { Hero } from "./hero"
import { Masthead } from "./masthead"
import { examples } from "./samples"
import { useDigest } from "./use-digest"
import { WorkflowPreview } from "./workflow-preview"

const ROLES = [
  {
    name: "Trigger",
    shape: "clock",
    color: 0,
    body: "Every day at nine, the schedule starts the workflow. It asks your store for the latest orders.",
  },
  {
    name: "Condition",
    shape: "branch",
    color: 3,
    body: "The condition checks the order count. If it’s zero, the workflow stops here and your team skips an empty email.",
  },
  {
    name: "Email",
    shape: "mail",
    color: 5,
    body: "The last step takes the order count and sends your team a morning digest through Resend.",
  },
] as const

const EXAMPLES = [
  {
    sample: 0,
    shape: "mail",
    color: 5,
    tint: "bg-tint-pink",
    title: "Say hello to every signup.",
  },
  {
    sample: 4,
    shape: "cloud",
    color: 6,
    tint: "bg-tint-lavender",
    title: "Plan for rainy mornings.",
  },
  {
    sample: 2,
    shape: "block",
    color: 2,
    tint: "bg-tint-green",
    title: "Stay ahead of low stock.",
  },
] as const

const HEADING =
  "font-serif text-[clamp(2.4rem,4.8vw,4.2rem)] leading-[0.94] font-normal tracking-[-0.056em]"

export function Landing() {
  const digest = useDigest()
  const role = [0, 0, 1, 2, 1][digest.active]!

  return (
    <div id="top" className="bg-background text-foreground">
      <Masthead />
      <main>
        <Hero />
        <section
          id="features"
          className="mx-auto max-w-7xl scroll-mt-19 px-5 py-16 md:px-12 md:py-24"
        >
          <div className="mb-11 grid gap-8 lg:grid-cols-2">
            <h2 className={HEADING}>
              One morning email.
              <br />
              <em>Three little jobs.</em>
            </h2>
            <div>
              <Tabs
                value={String(role)}
                onValueChange={(value: string) =>
                  digest.inspect([0, 2, 3][Number(value)]!)
                }
              >
                <TabsList variant="line" className="h-auto gap-3 sm:gap-6">
                  {ROLES.map(({ name, color, shape }, i) => (
                    <TabsTrigger
                      key={name}
                      value={String(i)}
                      className="flex-col gap-1 pb-2 text-sm sm:flex-row sm:gap-2 sm:text-base"
                    >
                      <svg
                        viewBox="-56 -56 112 112"
                        aria-hidden="true"
                        className="size-10!"
                      >
                        <Character color={color} shape={shape} index={i} />
                      </svg>
                      {name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <p
                aria-live="polite"
                className="mt-4 min-h-20 max-w-md leading-relaxed text-muted-foreground"
              >
                {ROLES[role].body}
              </p>
            </div>
          </div>
          <div id="editor" className="scroll-mt-25">
            <DigestCanvas digest={digest} />
          </div>
        </section>

        <section
          id="examples"
          className="mx-auto w-[calc(100%-2.5rem)] scroll-mt-25 pb-16 md:w-[min(100%-6rem,74rem)] md:pt-8 md:pb-25"
        >
          <h2 className={HEADING}>
            What’s on <em>your list?</em>
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {EXAMPLES.map(({ sample, shape, color, tint, title }) => (
              <Dialog key={sample}>
                <DialogTrigger
                  className={`group/example flex flex-col overflow-hidden rounded-[1.9rem] p-[clamp(1.4rem,2.2vw,2.1rem)] text-left text-tint-foreground ${tint}`}
                >
                  <span className="flex items-center justify-between text-sm">
                    {examples[sample]!.name}
                    <ArrowUpRight className="size-5.5" />
                  </span>
                  <ExampleArt shape={shape} color={color} index={sample} />
                  <span className="block max-w-[8.4em] text-[clamp(1.7rem,2.5vw,2.45rem)] leading-[1.04] font-medium tracking-[-0.04em] text-balance">
                    {title}
                  </span>
                  <span className="mt-3.5 text-[clamp(0.95rem,1.1vw,1.05rem)] leading-snug text-pretty opacity-80">
                    {examples[sample]!.description}
                  </span>
                </DialogTrigger>
                <WorkflowPreview sample={examples[sample]!} />
              </Dialog>
            ))}
          </div>
        </section>

        <section
          id="faq"
          className="mx-auto grid w-[calc(100%-2.5rem)] scroll-mt-19 gap-12 border-t py-16 md:w-[min(100%-6rem,74rem)] md:py-24 lg:grid-cols-[1fr_1.25fr]"
        >
          <div>
            <h2 className={HEADING}>
              Glad you <em>asked.</em>
            </h2>
            <svg
              viewBox="-60 -60 120 120"
              aria-hidden="true"
              className="mt-8 hidden size-44 -rotate-12 lg:block"
            >
              <Character shape="sun" color={0} index={3} />
            </svg>
          </div>
          <Questions />
        </section>
      </main>

      <Closing />
    </div>
  )
}

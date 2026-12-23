import { useState } from "react"
import {
  Check,
  History,
  LoaderCircle,
  MailMinus,
  Play,
  RotateCcw,
  Workflow,
  ArrowUpRight,
} from "lucide-react"
import { examples } from "./samples"
import { Alarm, Orders, Decision, Message } from "./relay-nodes"
import type { Digest } from "./use-digest"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

function diagram(empty: boolean) {
  const count = empty ? 0 : 12
  const [morning, orders, condition, email] = examples[1].actions
  return [
    {
      label: morning.label,
      caption: "Schedule",
      art: <Alarm />,
      field: "Frequency",
      value: "Every day",
      output: morning.output,
    },
    {
      label: orders.label,
      caption: "HTTP request",
      art: <Orders count={count} />,
      field: "Request",
      value: "GET /orders",
      output: `count = ${count}`,
    },
    {
      label: condition.label,
      caption: "Condition",
      art: <Decision />,
      field: "Condition",
      value: `${count} > 0`,
      output: String(!empty),
    },
    {
      label: email.label,
      caption: "Resend",
      art: <Message />,
      field: "Recipient",
      value: String(email.config.to),
      output: empty ? "Skipped" : email.output,
    },
    {
      label: "Skip email",
      caption: "End workflow",
      art: null,
      field: "Condition",
      value: "No new orders",
      output: empty ? "No email" : "Skipped",
    },
  ]
}

// Grid placement for the wide layout and, below 690px, the stacked one.
const NODE_LAYOUT = [
  "bg-tint-pink [grid-area:1/1/3/2] @max-[690px]:[grid-area:1/1/2/-1]",
  "bg-tint-green [grid-area:1/3/3/4] @max-[690px]:[grid-area:3/1/4/-1]",
  "bg-tint-lilac [grid-area:1/5/3/6] @max-[690px]:[grid-area:5/1/6/-1]",
  "bg-tint-lavender [grid-area:1/7] @max-[690px]:[grid-area:7/1/8/3]",
  "bg-secondary text-secondary-foreground [grid-area:2/7] @max-[690px]:[grid-area:7/3/8/5]",
]
const EDGE_LAYOUT = [
  "[grid-area:1/2/3/3] @max-[690px]:[grid-area:2/1/3/-1] @max-[690px]:w-6 @max-[690px]:justify-self-center @max-[690px]:rotate-90",
  "[grid-area:1/4/3/5] @max-[690px]:[grid-area:4/1/5/-1] @max-[690px]:w-6 @max-[690px]:justify-self-center @max-[690px]:rotate-90",
  "h-1/2 self-end [grid-area:1/6] @max-[690px]:h-full @max-[690px]:[grid-area:6/2] @max-[690px]:*:[svg]:rotate-180",
  "h-1/2 self-start [grid-area:2/6] *:[svg]:-scale-y-100 @max-[690px]:h-full @max-[690px]:[grid-area:6/3]",
]
const PORT =
  "absolute top-1/2 size-2.75 -translate-1/2 rounded-full border-[1.5px] border-foreground bg-card"

function Connection({ index, digest }: { index: number; digest: Digest }) {
  const branch = index >= 2
  const used = !branch || digest.empty === (index === 3)
  const from = Math.min(index, 2)
  const running = used && digest.step === from
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative h-full",
        EDGE_LAYOUT[index],
        !used ? "text-muted-foreground" : digest.step > from && "text-success"
      )}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        className={cn(
          "size-full overflow-visible stroke-current stroke-2",
          !used && "[stroke-dasharray:5_4]",
          running &&
            "stroke-art-coral stroke-3 motion-safe:animate-dash motion-safe:[stroke-dasharray:8_5]"
        )}
      >
        <path
          vectorEffect="non-scaling-stroke"
          d={branch ? "M0 100C48 100 52 0 100 0" : "M0 50H100"}
        />
      </svg>
      {branch && (
        <span
          className={cn(
            "absolute top-1/2 left-1/2 -translate-1/2 rounded-full px-2.5 py-0.5 text-xs font-medium text-tint-foreground",
            used ? "bg-tint-green" : "bg-muted text-foreground/70"
          )}
        >
          {index === 2 ? "Yes" : "No"}
        </span>
      )}
    </div>
  )
}

function Runs({ digest }: { digest: Digest }) {
  const { runs, showRun } = digest
  const [selected, setSelected] = useState(runs.length - 1)
  if (!runs.length)
    return (
      <div className="grid h-77 content-center justify-items-center gap-2 bg-surface p-5 text-center @max-[690px]:h-107.5">
        <History className="size-7.5" />
        <strong className="text-xl font-medium">No runs yet</strong>
        <p className="text-muted-foreground">
          Run the demo to see which steps finish and which get skipped.
        </p>
      </div>
    )
  const skipped = runs[selected]
  return (
    <div className="grid h-77 grid-cols-[minmax(14rem,32%)_1fr] bg-surface @max-[690px]:h-107.5 @max-[690px]:grid-cols-1 @max-[690px]:grid-rows-[9rem_1fr]">
      <ItemGroup className="gap-1 overflow-auto bg-card p-3.5 @max-[690px]:p-2.5">
        {runs.map((_, i) => {
          const index = runs.length - 1 - i
          return (
            <Item
              key={index}
              size="sm"
              aria-pressed={index === selected}
              className="hover:bg-muted aria-pressed:bg-accent"
              render={
                <button type="button" onClick={() => setSelected(index)} />
              }
            >
              <ItemMedia>
                <Check className="size-4.5 text-success" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Run #{index + 1}</ItemTitle>
              </ItemContent>
              <ItemDescription className="text-foreground/70">
                {runs[index] ? "0 orders" : "12 orders"}
              </ItemDescription>
            </Item>
          )
        })}
      </ItemGroup>
      <div
        aria-live="polite"
        className="grid content-center justify-items-start gap-2.5 px-[8%] py-5 @max-[690px]:gap-1.5 @max-[690px]:p-4.5"
      >
        {skipped ? (
          <MailMinus className="size-11" />
        ) : (
          <svg viewBox="0 0 200 200" width="50" aria-hidden="true">
            <Message />
          </svg>
        )}
        <strong className="text-2xl font-medium tracking-[-0.04em] @max-[690px]:text-xl">
          {skipped ? "Email skipped" : "Daily order digest"}
        </strong>
        <p className="max-w-[40ch] text-muted-foreground">
          {skipped
            ? "No new orders at 9 am. The workflow stopped before the email step."
            : "Hi team, we received 12 new orders since yesterday’s check."}
        </p>
        <Button
          variant="secondary"
          className="mt-2"
          onClick={() => showRun(skipped!)}
        >
          View path <ArrowUpRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

export function DigestCanvas({ digest }: { digest: Digest }) {
  const {
    step,
    empty,
    running,
    done,
    active,
    inspect,
    logs,
    setLogs,
    changeSample,
    run,
  } = digest
  const nodes = diagram(empty)
  const current = nodes[active]!
  return (
    <section
      aria-label="Daily order digest demo"
      className="@container overflow-hidden rounded-3xl border bg-card text-sm"
    >
      <div className="relative flex items-center gap-3.5 border-b px-6 py-4 @max-[975px]:gap-2.5 @max-[975px]:px-4 @max-[780px]:grid @max-[780px]:grid-cols-[1fr_auto] @max-[780px]:gap-x-1.5 @max-[780px]:gap-y-3 @max-[780px]:py-3.5 @max-[350px]:px-3">
        <h3 className="flex items-center gap-2.5 text-lg tracking-[-0.035em] @max-[780px]:gap-1.5 @max-[780px]:text-base @max-[350px]:text-sm">
          <Workflow className="size-5.5 @max-[350px]:hidden" />
          {examples[1]!.name}
        </h3>
        <Tabs
          value={logs ? "runs" : "editor"}
          onValueChange={(tab: string) => setLogs(tab === "runs")}
          className="absolute left-1/2 -translate-x-1/2 @max-[780px]:static @max-[780px]:row-start-2 @max-[780px]:translate-x-0"
        >
          <TabsList className="bg-muted">
            <TabsTrigger value="editor" className="px-4.5">
              Editor
            </TabsTrigger>
            <TabsTrigger value="runs" className="px-4.5" disabled={running}>
              Runs
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Select
          value={empty ? "0" : "12"}
          items={[
            { value: "12", label: "12 orders" },
            { value: "0", label: "0 orders" },
          ]}
          disabled={running}
          onValueChange={(value) => changeSample(value === "0")}
        >
          <SelectTrigger
            aria-label="Sample order count"
            className="ml-auto border-transparent bg-transparent font-medium @max-[780px]:col-start-2 @max-[780px]:row-start-2 @max-[780px]:ml-0 @max-[780px]:justify-self-end"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="12">12 orders</SelectItem>
            <SelectItem value="0">0 orders</SelectItem>
          </SelectContent>
        </Select>
        <Button
          size="lg"
          className="min-w-32 @max-[780px]:min-w-28 @max-[780px]:justify-self-end @max-[350px]:min-w-0"
          onClick={run}
          disabled={running}
        >
          {running ? (
            <LoaderCircle
              data-icon="inline-start"
              className="motion-safe:animate-spin"
            />
          ) : done ? (
            <RotateCcw data-icon="inline-start" className="text-secondary" />
          ) : (
            <Play
              data-icon="inline-start"
              className="fill-current text-secondary"
            />
          )}
          {running ? "Running…" : done ? "Run again" : "Run demo"}
        </Button>
      </div>

      {logs ? (
        <Runs digest={digest} />
      ) : (
        <div className="grid h-77 bg-surface bg-[radial-gradient(var(--border)_1.2px,transparent_1.3px)] bg-size-[18px_18px] bg-center px-[3.5%] @max-[690px]:h-107.5 @max-[690px]:px-[5%]">
          <div className="grid h-66 grid-cols-[19%_6%_19%_6%_19%_12%_19%] grid-rows-2 items-center self-center @max-[690px]:m-auto @max-[690px]:h-auto @max-[690px]:w-[min(100%,24rem)] @max-[690px]:grid-cols-4 @max-[690px]:grid-rows-[58px_24px_58px_24px_58px_60px_96px]">
            {[0, 1, 2, 3].map((index) => (
              <Connection key={index} index={index} digest={digest} />
            ))}
            {nodes.map(({ label, caption, art }, index) => {
              const skipped = index === (empty ? 3 : 4)
              const complete = !skipped && step > Math.min(index, 3)
              const stacked = index < 3
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active === index}
                  onClick={() => inspect(index)}
                  disabled={running}
                  className={cn(
                    "relative flex h-22 items-center gap-[1cqw] rounded-2xl px-[1.25cqw] text-left text-[clamp(14px,1.4cqw,17px)] leading-tight tracking-[-0.03em] text-tint-foreground transition-[filter] enabled:hover:brightness-95 aria-pressed:outline-2 aria-pressed:outline-offset-3 aria-pressed:outline-foreground",
                    "@max-[975px]:h-27 @max-[975px]:flex-col @max-[975px]:justify-center @max-[975px]:gap-1.75 @max-[975px]:p-1 @max-[975px]:text-center",
                    "@max-[690px]:h-full @max-[690px]:justify-self-center @max-[690px]:rounded-xl @max-[350px]:text-[13px]",
                    stacked
                      ? "@max-[690px]:w-[min(84%,238px)] @max-[690px]:flex-row @max-[690px]:justify-start @max-[690px]:gap-3.75 @max-[690px]:px-4.5 @max-[690px]:text-left"
                      : "@max-[690px]:w-[94%]",
                    NODE_LAYOUT[index],
                    skipped && "bg-muted text-foreground/70",
                    active === index &&
                      running &&
                      "bg-tint-green text-tint-foreground outline-success"
                  )}
                >
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        PORT,
                        "-left-px @max-[690px]:-top-px @max-[690px]:left-1/2"
                      )}
                    />
                  )}
                  {art ? (
                    <svg
                      viewBox="0 0 200 200"
                      aria-hidden="true"
                      className={cn(
                        "size-[4cqw] shrink-0 overflow-visible @max-[975px]:size-9.5 @max-[690px]:size-8.5",
                        skipped && "opacity-60"
                      )}
                    >
                      {art}
                    </svg>
                  ) : (
                    <MailMinus
                      aria-hidden="true"
                      className="size-[4cqw] shrink-0 p-1 @max-[975px]:size-9.5 @max-[690px]:size-8.5"
                    />
                  )}
                  <span>
                    <strong className="block font-semibold">{label}</strong>
                    <small className="mt-0.5 block text-[13px] tracking-[-0.01em] @max-[975px]:text-xs">
                      {caption}
                    </small>
                  </span>
                  {complete && (
                    <span className="absolute -top-2.5 -right-2.25 grid size-6 place-items-center rounded-full border-2 border-card bg-success text-background">
                      <Check
                        aria-label="Completed"
                        className="size-3.5"
                        strokeWidth={3}
                      />
                    </span>
                  )}
                  {stacked && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        PORT,
                        "left-[calc(100%+1px)] @max-[690px]:top-[calc(100%+1px)] @max-[690px]:left-1/2"
                      )}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div
        role="status"
        className="flex min-h-17.5 items-center justify-between gap-3 border-t px-6 py-4 @max-[975px]:px-4 @max-[975px]:text-[13px] @max-[780px]:grid @max-[780px]:grid-cols-2 @max-[690px]:grid-cols-1 @max-[690px]:gap-1.75 @max-[350px]:px-3"
      >
        {logs ? (
          <span className="text-muted-foreground">
            Demo history for this page. No emails are sent.
          </span>
        ) : (
          <>
            <strong className="flex items-center gap-2.5 text-base font-medium tracking-[-0.025em] @max-[780px]:col-span-full @max-[690px]:mb-1 @max-[690px]:text-[15px]">
              <span className="rounded-lg bg-secondary px-2 py-1 font-mono text-[13px] text-secondary-foreground">
                0{Math.min(active + 1, 4)}
              </span>
              {current.label}
            </strong>
            {[
              [current.field, current.value],
              [
                running ? "Running" : done ? "Output" : "Sample output",
                running ? "…" : current.output,
              ],
            ].map(([name, value]) => (
              <span
                key={name}
                className="flex items-center gap-2.5 font-medium text-muted-foreground @max-[780px]:flex-col @max-[780px]:items-start @max-[780px]:gap-1 @max-[690px]:flex-row @max-[690px]:items-center @max-[690px]:justify-between"
              >
                {name}
                <code className="rounded-md bg-muted px-2.25 py-1.25 text-[13px] text-foreground @max-[975px]:text-xs @max-[350px]:text-[11px]">
                  {value}
                </code>
              </span>
            ))}
          </>
        )}
      </div>
    </section>
  )
}

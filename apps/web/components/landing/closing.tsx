import { useEffect, useRef, useState } from "react"
import { ArrowRight, ArrowUp, ArrowUpRight } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"
import { site } from "@/lib/site"
import { examples } from "./samples"
import { WorkflowPreview } from "./workflow-preview"
import { Character } from "@/components/illustrations/character"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const crew = [
  ["sun", 4, -10],
  ["block", 2, 9],
  ["mail", 5, -8],
  ["flower", 3, 12],
  ["spark", 0, -16],
  ["cloud", 6, 10],
  ["flower", 4, -8],
] as const

// Width, resting height and entrance delay vary so the row looks hand-placed.
const poses = crew.map((_, i) => {
  const third = (i + 1) % 3 === 0
  const even = (i + 1) % 2 === 0
  return {
    width: third ? "9%" : even ? "10.4%" : "8.4%",
    rest: third ? "34%" : even ? "23%" : "32%",
    delay: i === 4 ? "370ms" : third ? "0ms" : even ? "290ms" : "90ms",
  }
})

function Peekaboo() {
  const stage = useRef<HTMLDivElement>(null)
  // A fixed first frame also serves as the reduced-motion layout.
  const [visible, setVisible] = useState([0, 1, 3, 6])

  useEffect(() => {
    const row = stage.current!
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let timer: ReturnType<typeof setTimeout>
    let inView = false
    // The front of the queue is the oldest visible character. Even at the
    // longest interval, four turns put it back below the divider in 3.2s.
    let queue: number[] = []
    let takeNext = false
    function schedule() {
      clearTimeout(timer)
      if (!inView || motion.matches || document.hidden) return
      timer = setTimeout(
        () => {
          const slots = Array.from(row.children, (svg, index) =>
            svg.getClientRects().length ? index : -1
          ).filter((i) => i >= 0)
          if (slots.length === crew.length || slots.length === 5) {
            const count = slots.length > 5 ? 4 : 3
            if (slots.length !== queue.length) {
              // Start with the characters already on screen, in a fresh order.
              queue = slots.sort(
                (a, b) =>
                  Number(row.children[b].getAttribute("data-up") === "true") -
                  Number(row.children[a].getAttribute("data-up") === "true")
              )
              for (let i = count - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1))
                ;[queue[i], queue[j]] = [queue[j], queue[i]]
              }
            }
            // Vary the next arrival. A character passed over once goes next.
            const jump = !takeNext && Math.random() < 0.6
            if (jump)
              [queue[count], queue[count + 1]] = [
                queue[count + 1],
                queue[count],
              ]
            takeNext = jump
            queue.push(queue.shift()!)
            setVisible(queue.slice(0, count))
          }
          schedule()
        },
        520 + Math.random() * 280
      )
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      schedule()
    })
    observer.observe(row)
    motion.addEventListener("change", schedule)
    document.addEventListener("visibilitychange", schedule)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      motion.removeEventListener("change", schedule)
      document.removeEventListener("visibilitychange", schedule)
    }
  }, [])

  return (
    <div
      ref={stage}
      aria-hidden="true"
      className="flex h-[clamp(7.6rem,13vw,14.6rem)] items-end justify-around overflow-hidden"
    >
      {crew.map(([shape, color, angle], i) => (
        <svg
          key={i}
          data-up={visible.includes(i)}
          viewBox="-58 -58 116 116"
          style={
            {
              "--width": poses[i]!.width,
              "--rest": poses[i]!.rest,
              "--delay": poses[i]!.delay,
            } as React.CSSProperties
          }
          className={cn(
            "w-(--width) flex-none translate-y-[105%] data-[up=true]:translate-y-(--rest) motion-safe:transition-transform motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.5,0,0.7,0.35)] motion-safe:data-[up=true]:delay-(--delay) motion-safe:data-[up=true]:duration-540 motion-safe:data-[up=true]:ease-[cubic-bezier(0.22,1.54,0.42,1)] max-md:w-[13%] max-sm:w-1/5",
            (i === 2 || i === 4) && "max-sm:hidden"
          )}
        >
          <g transform={`rotate(${angle})`}>
            <Character shape={shape} color={color} index={i} />
          </g>
        </svg>
      ))}
    </div>
  )
}

const LINK =
  "inline-flex items-center gap-1.5 py-1 text-left text-[clamp(0.95rem,1.17vw,1.2rem)] text-foreground/85 underline-offset-4 hover:text-foreground hover:underline max-md:min-h-9"

const COLUMNS: { title: string; links?: [string, string][] }[] = [
  {
    title: "Product",
    links: [
      ["How it works", "#features"],
      ["Try the editor", "#editor"],
      ["FAQ", "#faq"],
    ],
  },
  { title: "Examples" },
  {
    title: "Developers",
    links: [
      ["GitHub", site.repoUrl],
      ["Setup guide", `${site.repoUrl}#local-development`],
      ["Report an issue", `${site.repoUrl}/issues`],
    ],
  },
  {
    title: "Account",
    links: [
      ["Sign in", "/login"],
      ["Create account", "/signup"],
    ],
  },
]

export function Closing() {
  return (
    <footer
      id="closing"
      className="dark scroll-mt-19 bg-background text-foreground"
    >
      <div className="mx-auto w-[calc(100%-3rem)] md:w-[min(90%,90rem)]">
        <section
          aria-labelledby="closing-heading"
          className="pt-[clamp(5rem,7.5vw,8.25rem)] text-center"
        >
          <h2
            id="closing-heading"
            className="font-serif text-[clamp(2.4rem,5.4vw,5.9rem)] leading-[1.03] font-normal tracking-[-0.048em] text-balance"
          >
            What will you <em>automate first?</em>
          </h2>
          <Button
            size="lg"
            className="mt-[clamp(1.75rem,3.2vw,3.4rem)] h-auto gap-4 px-8 py-4 text-[clamp(1rem,1.22vw,1.25rem)]"
            nativeButton={false}
            render={<a href="/signup" />}
          >
            Get started <ArrowRight data-icon="inline-end" />
          </Button>
        </section>
        <Peekaboo />
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-4 gap-y-7 border-t pt-[clamp(2.4rem,3.3vw,3.75rem)] pb-12 md:grid-cols-4 md:pb-[clamp(3.4rem,5vw,6rem)]"
        >
          {COLUMNS.map(({ title, links }) => (
            <div
              key={title}
              className="flex flex-col items-start gap-1 md:gap-1.5"
            >
              <h3 className="mb-1.5 text-[clamp(0.75rem,0.92vw,0.95rem)] tracking-[0.08em] text-muted-foreground uppercase md:mb-2">
                {title}
              </h3>
              {links
                ? links.map(([label, href]) => {
                    const external = href.startsWith("http")
                    return (
                      <a
                        key={label}
                        href={href}
                        className={LINK}
                        {...(external
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {label}
                        {external && <ArrowUpRight className="size-3.5" />}
                      </a>
                    )
                  })
                : [0, 4, 2].map((i) => (
                    <Dialog key={i}>
                      <DialogTrigger className={LINK}>
                        {examples[i]!.name}
                      </DialogTrigger>
                      <WorkflowPreview sample={examples[i]!} />
                    </Dialog>
                  ))}
            </div>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3 pb-21 text-[13px] text-muted-foreground md:flex-nowrap md:gap-5 md:pb-10 md:text-sm">
          <a
            href="#top"
            aria-label="n8n home"
            className="text-foreground max-md:mr-auto"
          >
            <Logo />
          </a>
          <span className="max-md:order-1 max-md:w-full md:mr-auto">
            © {new Date().getFullYear()} {site.name}
          </span>
          <a
            href="#top"
            className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
          >
            Back to top <ArrowUp className="size-4" />
          </a>
        </div>
      </div>
    </footer>
  )
}

import { useEffect, useState } from "react"
import { ArrowUpRight, Printer, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Character } from "@/components/illustrations/character"

function Cog({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 44})`}>
      <g className="origin-center [transform-box:fill-box] motion-safe:group-data-[printing=true]/press:animate-spin-once">
        <circle r="39" fill="var(--art-lavender)" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${36 * i})`}
            d="M-8 -38L-6 -46H6L8 -38"
            fill="var(--art-lavender)"
          />
        ))}
        <circle r="22" fill="var(--art-cream)" />
        <path d="M0 -20V20M-20 0H20" />
        <circle r="9" fill="var(--art-pupil)" />
      </g>
    </g>
  )
}

function Machine({ printing, done }: { printing: boolean; done: boolean }) {
  return (
    <svg
      className="group/press w-full overflow-visible"
      data-printing={printing}
      viewBox="0 0 640 630"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="press-dots"
          patternUnits="userSpaceOnUse"
          width="6"
          height="6"
        >
          <circle
            cx="2"
            cy="2"
            r="1.15"
            fill="var(--art-pupil)"
            opacity=".43"
          />
        </pattern>
        <clipPath id="receipt-slot">
          <rect width="370" height="278" x="170" y="0" />
        </clipPath>
      </defs>
      <g
        stroke="var(--art-outline)"
        strokeWidth="3.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <ellipse
          cx="328"
          cy="567"
          rx="274"
          ry="26"
          stroke="none"
          className="fill-art-ink dark:fill-[color-mix(in_oklch,var(--art-outline),black_65%)]"
        />
        <g fill="none" stroke="var(--art-ink)">
          <path d="M492 414C607 431 651 322 594 297S542 378 611 348" />
          <path d="M542 393C588 421 608 387 613 381" />
          <path d="M96 275Q33 296 46 372L52 391" strokeWidth="9" />
        </g>
        <path
          d="M60 409L46 353L92 340L125 426"
          fill="color-mix(in oklch, var(--art-green), black 12%)"
        />
        <rect
          x="56"
          y="388"
          width="123"
          height="135"
          rx="30"
          fill="var(--art-green)"
        />
        <rect
          x="45"
          y="411"
          width="108"
          height="90"
          rx="20"
          fill="var(--tint-green)"
        />
        <path d="M65 432H92M65 445H92M65 458H92M65 471H92" />
        <path d="M514 423V252" stroke="var(--art-ink)" strokeWidth="11" />
        <path
          fill="var(--art-pink)"
          d="M482 250V210Q482 188 514 188T546 210V250Z"
        />
        <rect
          x="475"
          y="242"
          width="78"
          height="18"
          rx="8"
          className="fill-art-pupil dark:fill-art-lavender"
        />
        <path
          className="opacity-25 group-data-[printing=true]/press:opacity-100 motion-safe:group-data-[printing=true]/press:animate-flash"
          stroke="var(--art-ink)"
          fill="none"
          d="M510 165V141M545 178L563 159M565 208H589"
        />
        <rect
          x="146"
          y="484"
          width="54"
          height="86"
          rx="16"
          fill="color-mix(in oklch, var(--art-pupil), white 25%)"
        />
        <rect
          x="457"
          y="484"
          width="54"
          height="86"
          rx="16"
          fill="color-mix(in oklch, var(--art-pupil), white 25%)"
        />
        <path
          d="M122 331L217 232H446L537 322V495Q537 536 492 536H163Q122 536 122 495Z"
          fill="var(--art-lavender)"
        />
        <path d="M143 321L217 232H446L524 321Z" fill="var(--art-lavender)" />
        <path
          d="M466 258L530 329L164 343Z"
          fill="url(#press-dots)"
          stroke="none"
        />
        <rect
          x="188"
          y="266"
          width="282"
          height="19"
          rx="9"
          fill="var(--art-outline)"
        />
        <g clipPath="url(#receipt-slot)">
          <g className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-data-[printing=true]/press:translate-y-[177px]">
            <path
              d="M231 301V98Q231 47 204 47H403Q430 47 430 98V301Z"
              fill="var(--art-cream)"
            />
            <path
              d="M204 47Q181 47 181 90H231Q231 49 204 47Z"
              fill="var(--tint-lilac)"
            />
            <g
              stroke="none"
              fill="var(--art-pupil)"
              fontFamily="var(--font-mono)"
              textAnchor="middle"
            >
              <text x="330" y="91" fontSize="13" letterSpacing="1.4">
                DAILY DIGEST
              </text>
              <text
                x="330"
                y="134"
                fontFamily="var(--font-sans)"
                fontWeight="500"
                fontSize="24"
              >
                {done ? "$1,240 in sales" : "12 new orders"}
              </text>
            </g>
            <path
              d="M251 104H410M251 151H410"
              strokeDasharray="4 6"
              strokeWidth="2"
            />
            {done ? (
              <g
                transform="translate(332 202) rotate(-12)"
                stroke="color-mix(in oklch, var(--art-green), black 25%)"
                fill="none"
              >
                <rect x="-67" y="-21" width="134" height="42" rx="6" />
                <text
                  textAnchor="middle"
                  stroke="none"
                  fill="color-mix(in oklch, var(--art-green), black 25%)"
                  fontFamily="var(--font-mono)"
                  fontSize="18"
                  fontWeight="bold"
                  y="7"
                >
                  SENT ✓
                </text>
              </g>
            ) : (
              <g
                stroke="none"
                transform="translate(330 204) rotate(-9) scale(1.02)"
              >
                <Character shape="mail" color={5} index={3} />
              </g>
            )}
          </g>
        </g>
        <rect
          x="108"
          y="312"
          width="443"
          height="208"
          rx="39"
          fill="var(--art-lavender)"
        />
        <path
          d="M109 476Q110 520 151 520H505Q547 520 550 476Z"
          fill="url(#press-dots)"
          stroke="none"
        />
        <rect
          x="137"
          y="344"
          rx="18"
          width="254"
          height="128"
          fill="var(--art-pupil)"
        />
        <rect
          x="143"
          y="350"
          rx="14"
          width="242"
          height="116"
          fill="var(--art-sky)"
        />
        <g fill="var(--art-eye)" stroke="none" opacity=".34">
          <path d="M152 462L219 350H259L193 466H155ZM216 466L282 350H295L229 466Z" />
        </g>
        <Cog x={308} y={414} r={43} />
        <Cog x={366} y={373} r={27} />
        <g transform="translate(212 405) rotate(-12) scale(.95)" stroke="none">
          <Character shape="branch" color={3} index={5} />
        </g>
        <circle cx="468" cy="404" r="51" fill="var(--art-cream)" />
        <circle
          cx="468"
          cy="406"
          r="36"
          fill="color-mix(in oklch, var(--art-coral), black 20%)"
        />
        <circle cx="468" cy="395" r="34" fill="var(--art-coral)" />
        <path
          d="M447 391Q452 373 470 373"
          stroke="var(--art-eye)"
          strokeWidth="5"
          fill="none"
        />
        <g transform="translate(108 214) rotate(-18)" stroke="none">
          <Character shape="clock" color={0} index={3} />
        </g>
        <path
          d="M32 208L11 199M46 172L29 156M74 145L69 122M489 74L504 38M507 98L547 88"
          stroke="var(--art-ink)"
          fill="none"
        />
        <path
          d="M77 56Q110 55 114 11Q120 54 153 56Q121 62 114 103Q108 62 77 56Z"
          fill="var(--art-pink)"
          stroke="none"
        />
        <path
          d="M563 465Q594 463 599 425Q605 462 633 465Q605 469 599 507Q591 467 563 465Z"
          fill="var(--art-blue)"
          stroke="none"
        />
      </g>
    </svg>
  )
}

export function Hero() {
  const [phase, setPhase] = useState<"ready" | "printing" | "done">("ready")
  const printing = phase === "printing"
  const done = phase === "done"
  useEffect(() => {
    if (!printing) return
    const timer = setTimeout(() => setPhase("done"), 1300)
    return () => clearTimeout(timer)
  }, [printing])
  return (
    <section className="border-b bg-surface">
      <div className="mx-auto grid w-[min(100%-2.5rem,31.25rem)] items-center gap-5 py-12 md:w-[min(100%-6.25rem,78rem)] md:grid-cols-[1.05fr_1fr] md:gap-[3%] md:py-[clamp(2.8rem,5.75vw,6rem)]">
        <div>
          <h1 className="text-hero">
            Daily reports,
            <br />
            <em>on autopilot.</em>
          </h1>
          <p className="my-5 max-w-111 text-[clamp(1.05rem,1.45vw,1.3rem)] leading-normal text-pretty md:mt-7 md:mb-8">
            Connect your apps in n8n. Turn a daily order check, a little math
            and a team email into one automatic workflow.
          </p>
          <div className="flex flex-wrap items-center gap-4 md:gap-6">
            <Button
              size="lg"
              className="h-12 gap-4 px-6 text-[15px] transition-transform hover:-translate-y-0.5"
              nativeButton={false}
              render={<a href="/signup" />}
            >
              Start building <ArrowUpRight data-icon="inline-end" />
            </Button>
            <Button
              variant="link"
              className="h-12 px-0 text-[15px] text-foreground"
              disabled={printing}
              onClick={() => setPhase("printing")}
            >
              {done ? (
                <RotateCw data-icon="inline-start" />
              ) : (
                <Printer data-icon="inline-start" />
              )}
              {printing ? "Printing…" : done ? "Run again" : "Run the press"}
            </Button>
          </div>
          <p
            role="status"
            className="mt-3 text-sm text-muted-foreground md:mt-4"
          >
            {printing
              ? "Checking 12 orders…"
              : done
                ? "Sample digest · 12 orders totaling $1,240"
                : "Try the daily digest with sample data."}
          </p>
        </div>
        <div className="relative w-full max-md:max-w-104 max-md:justify-self-center">
          <Machine printing={printing} done={done} />
          {/* Sits over the red button at (468, 395) in the 640 × 630 drawing. */}
          <button
            aria-label="Print sample digest"
            disabled={printing}
            onClick={() => setPhase("printing")}
            className="absolute top-[62.7%] left-[73.125%] aspect-square w-[12%] min-w-11 -translate-1/2 rounded-full hover:bg-art-eye/15 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-art-pupil/20 disabled:bg-art-pupil/20"
          />
        </div>
      </div>
    </section>
  )
}

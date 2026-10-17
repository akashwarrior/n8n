import { cn } from "@/lib/utils"
import { Actor } from "./actor"
import { Character } from "./character"

const sections = ["workflows", "runs", "credentials", "projects"] as const
export type Section = (typeof sections)[number]

/** The small scene beside each page title. */
export function SectionArt({
  section,
  className,
}: {
  section: Section
  className?: string
}) {
  const i = sections.indexOf(section)
  return (
    <svg
      viewBox="0 0 260 140"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
    >
      <path
        d="M14 121H246"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <ellipse cx="141" cy="121" rx="51" ry="3" fill="currentColor" />
      <path
        d="M38 43q13 0 13-17q0 17 13 17q-13 0-13 17q0-17-13-17M219 81q9 0 9-14q0 14 9 14q-9 0-9 14q0-14-9-14"
        fill={
          [
            "var(--art-pink)",
            "var(--art-purple)",
            "var(--art-pink)",
            "var(--art-blue)",
          ][i]
        }
      />
      {i === 0 ? (
        <>
          <path
            d="M35 98h40q19 0 19-22V51q0-15 14-15h74"
            stroke="currentColor"
            strokeWidth="2.4"
            fill="none"
            strokeDasharray="4 4"
          />
          <g transform="translate(54 94) rotate(-12) scale(.53)">
            <Character shape="clock" index={3} color={0} />
          </g>
          <g transform="translate(143 68) scale(.48)">
            <Actor step={1} />
          </g>
        </>
      ) : i === 1 ? (
        <>
          <path
            d="M32 65h29M45 77h22M37 88h25"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <g transform="translate(145 70) scale(.54)">
            <Actor step={0} />
          </g>
        </>
      ) : i === 2 ? (
        <>
          <g stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
            <path
              d="M120 67V42a29 29 0 0 1 58 0V67H164V42a15 15 0 0 0-30 0V67Z"
              fill="var(--art-cream)"
            />
            <rect
              x="99"
              y="51"
              width="100"
              height="68"
              rx="18"
              fill="var(--art-lavender)"
            />
            <path d="M146 87a8 8 0 1 1 7 0l2 12h-11Z" fill="currentColor" />
          </g>
          <g transform="translate(78 93) rotate(-12) scale(.56)">
            <Character shape="flower" color={4} index={1} />
          </g>
        </>
      ) : (
        <>
          <path
            d="M62 112V38q0-9 9-9h45l17 17h54q9 0 9 10v56Z"
            fill="var(--art-lavender)"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <g transform="translate(158 58) rotate(8) scale(.78)">
            <Character shape="block" color={2} index={1} />
          </g>
          <path
            d="M65 120L49 67h132l16 53Z"
            stroke="currentColor"
            strokeWidth="2.6"
            fill="var(--tint-lavender)"
            strokeLinejoin="round"
          />
          <path
            d="M73 90h47m-45 8h26"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  )
}

/** Three characters walking along, beside the overview greeting. */
export function ParadeArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 450 168"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
    >
      <path
        d="M4 152h434"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <g fill="currentColor">
        <ellipse cx="97" cy="151" rx="52" ry="4" />
        <ellipse cx="228" cy="151" rx="35" ry="4" />
        <ellipse cx="355" cy="151" rx="42" ry="4" />
      </g>
      <path
        d="M293 53q15 0 15-20q0 20 15 20q-15 0-15 20q0-20-15-20M26 44q9 0 9-14q0 14 9 14q-9 0-9 14q0-14-9-14"
        fill="var(--art-pink)"
      />
      <g transform="translate(91 87) scale(.63)">
        <Actor step={0} />
      </g>
      <g transform="translate(226 82) scale(.65)">
        <Actor step={1} />
      </g>
      <g transform="translate(361 79) scale(.68)">
        <g className="motion-safe:animate-float">
          <Actor step={2} />
        </g>
      </g>
    </svg>
  )
}

/**
 * Characters peeking over a line, above the sign-in form. They duck while
 * the password field is focused or revealed.
 */
export function CrewArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 340 124"
      aria-hidden="true"
      className={cn("overflow-hidden", className)}
    >
      <g className="transition-transform duration-200 ease-out group-has-[#password:focus]/auth:translate-y-21 group-has-[#password[type=text]]/auth:translate-y-21 motion-reduce:transition-none">
        <g transform="translate(75 100) rotate(-13) scale(.84)">
          <Character shape="clock" color={0} index={3} />
        </g>
        <g transform="translate(166 73) rotate(6) scale(1.3)">
          <Character shape="block" color={2} index={2} />
        </g>
        <g transform="translate(250 87) rotate(16) scale(.98)">
          <Character shape="flower" color={4} index={6} />
        </g>
        <g transform="translate(139 113) rotate(-5) scale(.78)">
          <Character shape="mail" color={5} index={2} />
        </g>
        <path
          d="M67 31l-3-10M80 33l5-10M55 36l-7-7M276 24q15 0 15-19q0 19 14 19q-14 0-14 18q0-18-15-18"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M12 122H328"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}

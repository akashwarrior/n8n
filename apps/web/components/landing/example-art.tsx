import { cn } from "@/lib/utils"
import { Character } from "@/components/illustrations/character"

function Parcel({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path fill="var(--art-green)" d="M-19 -10L0 -18L19 -10V11L0 19L-19 11Z" />
      <path
        fill="color-mix(in oklch, var(--art-green), black 18%)"
        d="M0 -2L19 -10V11L0 19Z"
      />
      <path
        fill="color-mix(in oklch, var(--art-green), white 30%)"
        d="M-19 -10L0 -18L19 -10L0 -2Z"
      />
      <path fill="var(--art-cream)" d="M-13 -13L-7 -15L12 -7V2L6 5V-5Z" />
    </g>
  )
}

/** Card art; the character straightens up when its card is hovered. */
export function ExampleArt({
  shape,
  color,
  index,
}: {
  shape: "mail" | "block" | "cloud"
  color: number
  index: number
}) {
  return (
    <svg
      viewBox="-160 -102 320 204"
      aria-hidden="true"
      className="mx-auto my-[clamp(1rem,1.6vw,1.6rem)] w-full overflow-visible max-md:max-w-72"
    >
      {shape === "mail" && (
        <>
          <path
            d="M-174 47C-99 94 -79 12 -123 16C-164 20 -115 78 -69 4S82 -83 150 -55"
            fill="none"
            stroke="color-mix(in oklch, var(--art-pink), black 30%)"
            strokeWidth="2"
            strokeDasharray="5 7"
            strokeLinecap="round"
          />
          <path
            d="M109 -71L157 -53L123 -37L119 -49L104 -46L113 -55Z"
            fill="var(--art-pink)"
          />
          <path
            d="M119 -49L157 -53L113 -55Z"
            fill="color-mix(in oklch, var(--art-pink), black 18%)"
          />
          <path
            d="M100 30Q103 52 123 52Q103 55 100 75Q98 55 80 52Q99 50 100 30M-105 -79Q-103 -63 -88 -62Q-103 -60 -105 -45Q-107 -60 -122 -62Q-107 -65 -105 -79"
            fill="var(--art-pink)"
          />
        </>
      )}
      {shape === "cloud" && (
        <>
          <g
            stroke="color-mix(in oklch, var(--art-blue), white 30%)"
            strokeWidth="6"
            strokeLinecap="round"
          >
            <path d="M-118 -1L-126 12M-95 35L-102 47M-63 65L-71 78M-24 77L-29 86M28 75L20 88M75 54L66 68M107 28L102 37M127 -7L119 6" />
          </g>
          <path
            d="M101 -83Q103 -58 123 -57Q103 -55 101 -33Q99 -55 78 -57Q99 -59 101 -83M-99 -63Q-98 -48 -84 -47Q-98 -46 -99 -31Q-101 -46 -114 -47Q-101 -49 -99 -63"
            fill="var(--art-eye)"
          />
        </>
      )}
      {shape === "block" && (
        <>
          <Parcel transform="translate(-114 41) rotate(-12) scale(1.14)" />
          <Parcel transform="translate(111 -48) rotate(12) scale(.95)" />
          <path
            d="M-119 -32L-133 -36M-114 -46L-124 -60M-99 -52L-101 -68"
            fill="none"
            stroke="var(--art-green)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M117 21Q121 42 141 45Q121 47 117 69Q114 47 95 45Q114 42 117 21"
            fill="var(--art-eye)"
          />
        </>
      )}
      <g
        className={cn(
          "transition-transform duration-200 ease-out group-hover/example:scale-108 group-hover/example:rotate-0 group-focus-visible/example:rotate-0 motion-reduce:transition-none",
          shape === "cloud" ? "rotate-8" : "-rotate-10"
        )}
      >
        <g
          transform={
            shape === "cloud" ? "translate(0 -10) scale(1.55)" : "scale(1.53)"
          }
        >
          <Character shape={shape} color={color} index={index} />
        </g>
      </g>
    </svg>
  )
}

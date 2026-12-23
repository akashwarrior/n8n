import { Character } from "./character"

const ink = "var(--art-ink)"

function Shoe({ position }: { position: string }) {
  return (
    <g transform={position}>
      <path
        fill={ink}
        d="M-8 -8Q0 -13 8 -7L9 -3C32 -11 38 11 26 13L-7 13Q-15 11 -8 -8Z"
      />
      <path
        d="M-9 8H30M11 -2L13 2M17 -3L19 1"
        fill="none"
        stroke="var(--art-eye)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  )
}

function Glove({ position }: { position: string }) {
  return (
    <path
      transform={position}
      fill="var(--art-cream)"
      stroke={ink}
      strokeWidth="2.5"
      strokeLinejoin="round"
      d="M-10 -5Q-20 -17 -12 -19L-4 -13Q-8 -29 -1 -26L4 -14Q6 -28 11 -22L10 -9Q22 -16 19 -6L10 5Q2 14 -6 6Z"
    />
  )
}

function Parcel({ position }: { position: string }) {
  return (
    <g
      transform={position}
      stroke={ink}
      strokeWidth="2.6"
      strokeLinejoin="round"
    >
      <path
        fill="var(--art-lavender)"
        d="M-26 -17L4 -25L27 -14V18L-3 26L-26 16Z"
      />
      <path fill="var(--art-orange)" d="M-26 -17L-3 -6V26L-26 16Z" />
      <path fill="var(--tint-lavender)" d="M-26 -17L4 -25L27 -14L-3 -6Z" />
      <path
        fill="var(--art-cream)"
        strokeWidth="1.8"
        d="M-15 -20L8 -9V1L16 -1V-11L-7 -22Z"
      />
      <path d="M14 14L21 12" />
    </g>
  )
}

// Each figure has its own silhouette and pose in a 240-unit square.
export function Actor({ step }: { step: number }) {
  if (step === 0)
    return (
      <g>
        <g fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round">
          <path d="M-15 47Q-19 104 -67 71M16 47Q47 40 57 81M-44 -8Q-83 -26 -96 13M44 1Q83 15 89 -14" />
        </g>
        <Shoe position="translate(-70 71) rotate(65)" />
        <Shoe position="translate(59 82) rotate(-26)" />
        <Glove position="translate(-97 15) rotate(-152)" />
        <Glove position="translate(89 -17) rotate(20)" />
        <g transform="rotate(10) scale(1.41)">
          <Character shape="clock" color={0} index={3} />
        </g>
        <g>
          <Parcel position="translate(92 -68) rotate(12) scale(.86)" />
        </g>
        <path
          stroke={ink}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          d="M-68 -63L-78 -73M-56 -76L-62 -92M-39 -81L-40 -89M-105 45L-84 48M-110 54L-93 57"
        />
      </g>
    )
  if (step === 1)
    return (
      <g>
        <path
          d="M-18 42Q-26 79 -21 94M19 39Q33 58 71 54M-45 4Q-92 6 -93 -32M45 4Q89 16 96 -16"
          stroke={ink}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <Shoe position="translate(-21 94) scale(-1 1)" />
        <Shoe position="translate(73 54) rotate(-48)" />
        <Glove position="translate(-94 -32) rotate(-42)" />
        <Glove position="translate(96 -18) rotate(32)" />
        <g transform="rotate(-9) scale(1.37)">
          <Character shape="branch" color={3} index={1} />
        </g>
        <g transform="translate(-95 -81) rotate(-12)">
          <rect
            x="-26"
            y="-16"
            width="52"
            height="32"
            rx="5"
            fill="var(--art-lavender)"
            stroke={ink}
            strokeWidth="2"
          />
          <text
            textAnchor="middle"
            fontFamily="monospace"
            fontWeight="bold"
            fontSize="17"
            y="6"
            fill="var(--art-pupil)"
          >
            12
          </text>
        </g>
        <g transform="translate(90 -71) rotate(14)">
          <circle r="21" fill="var(--art-green)" />
          <path
            d="M-10 0L-3 7L10 -7"
            fill="none"
            stroke="var(--art-eye)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    )
  return (
    <g transform="rotate(-10)">
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side},1) translate(52 -5)`}>
          <g>
            <path
              fill="var(--art-cream)"
              strokeWidth="3"
              stroke={ink}
              strokeLinejoin="round"
              d="M-4 -9Q32 -20 56 -62Q70 -48 47 -22Q58 -31 65 -30Q65 -13 46 -4Q71 -10 52 9Q38 22 -3 19Z"
            />
          </g>
        </g>
      ))}
      <path
        d="M-23 37Q-26 60 -58 58M16 43Q12 72 -8 73"
        stroke={ink}
        strokeWidth="7"
        fill="none"
      />
      <Shoe position="translate(-60 56) rotate(48)" />
      <Shoe position="translate(-9 73) rotate(30)" />
      <g transform="scale(1.38)">
        <Character shape="mail" color={5} index={6} />
      </g>
      <path
        d="M-60 -52 Q-65 -75 -36 -80H38Q45 -77 45 -46"
        fill="var(--art-pink)"
        stroke={ink}
        strokeWidth="2.7"
      />
      <path d="M-62 -51H63Q71 -51 71 -44H-62Z" fill={ink} />
      <circle cx="-6" cy="-80" r="5" fill={ink} />
      <path
        d="M-7 -59H6"
        stroke="var(--art-eye)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </g>
  )
}

const colors = [
  "var(--art-coral)",
  "var(--art-lavender)",
  "var(--art-green)",
  "var(--art-purple)",
  "var(--art-pink)",
  "var(--art-blue)",
  "var(--art-sky)",
]
export type Shape =
  "sun" | "mail" | "clock" | "flower" | "block" | "spark" | "cloud" | "branch"

function cutout(tips: number, inner: number) {
  return Array.from({ length: tips * 2 }, (_, i) => {
    const a = (i * Math.PI) / tips
    const r = i % 2 === 0 ? 51 : inner
    return [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))].join(",")
  }).join(" ")
}

export function Character({
  shape,
  color,
  index,
}: {
  shape: Shape
  color: number
  index: number
}) {
  return (
    <g fill={colors[color]}>
      {shape === "sun" && <polygon points={cutout(13, 36)} />}
      {shape === "flower" &&
        Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            cy="-22"
            rx="17"
            ry="29"
            transform={`rotate(${i * 45})`}
          />
        ))}
      {shape === "spark" && (
        <path d="M0 -54 Q6 -21 35 -41 Q18 -10 53 0 Q19 5 40 40 Q5 19 0 54 Q-6 22 -41 41 Q-20 8 -54 0 Q-18 -8 -40 -41 Q-6 -17 0 -54Z" />
      )}
      {shape === "cloud" && (
        <path d="M-48 12Q-59 -15 -32 -20C-31 -48 7 -56 16 -29C35 -37 48 -23 44 -7C67 -1 55 36 32 32C23 50 -1 45 -8 36Q-36 48 -39 27Q-52 25 -48 12Z" />
      )}
      {shape === "block" && (
        <path d="M-44 39V-4C-44 -61 44 -61 44 -4V39Q44 48 35 48H23Q14 48 14 40V33C14 16 -14 16 -14 33V40Q-14 48 -23 48H-35Q-44 48 -44 39Z" />
      )}
      {shape === "branch" && (
        <g>
          <rect
            width="78"
            height="78"
            x="-39"
            y="-39"
            rx="11"
            transform="rotate(45)"
          />
          <path
            d="M-3 37V22L-18 13M-3 22L12 13"
            stroke="var(--art-eye)"
            strokeWidth="3"
            fill="none"
          />
        </g>
      )}
      {shape === "mail" && (
        <g>
          <rect x="-52" y="-34" width="104" height="71" rx="8" />
          <path
            d="M-51 -29L0 7L51 -29M-51 32L-17 -5M51 32L17 -5"
            stroke="var(--art-pupil)"
            strokeOpacity=".24"
            strokeWidth="2.5"
            fill="none"
          />
        </g>
      )}
      {shape === "clock" && (
        <g>
          <path
            d="M-31 29L-40 43M31 29L40 43"
            stroke={colors[color]}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path d="M-51 -26Q-43 -62 -15 -45ZM51 -26Q43 -62 15 -45Z" />
          <circle r="42" />
          <path
            d="M0 -37V-28M-37 0H-30M37 0H30M0 37V28"
            stroke="var(--art-eye)"
            strokeWidth="3"
          />
        </g>
      )}
      <g
        transform={
          shape === "block" || shape === "branch"
            ? "translate(0 -6)"
            : "translate(0 0)"
        }
      >
        <g
          className="origin-[0_-3px] motion-safe:animate-blink"
          style={{ animationDelay: -index * 1.31 + "s" }}
        >
          {[-10, 10].map((x) => (
            <g key={x}>
              <ellipse
                cx={x}
                cy="-3"
                rx="9.8"
                ry="13.8"
                fill="var(--art-eye)"
              />
              <g
                className="transition-transform duration-200 ease-out motion-reduce:transition-none"
                style={{
                  transform:
                    "translate(var(--eye-x, -2px), var(--eye-y, -1px))",
                }}
              >
                <ellipse
                  cx={x}
                  cy="-3"
                  rx="5.8"
                  ry="9.6"
                  fill="var(--art-pupil)"
                />
              </g>
            </g>
          ))}
        </g>
        {index % 3 === 0 && shape !== "branch" && (
          <path
            d="M-5 14Q0 20 6 14"
            stroke="var(--art-pupil)"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  )
}

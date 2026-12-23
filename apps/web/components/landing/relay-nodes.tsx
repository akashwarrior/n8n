const ink = "var(--art-outline)"

export function Alarm() {
  return (
    <g
      stroke={ink}
      strokeWidth="4"
      fill="var(--art-coral)"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        d="M59 164L42 192H60L75 174M141 166L158 192H140L125 174"
        fill={ink}
      />
      <path
        d="M100 40V17M92 17H108M60 50L39 24M140 50L161 24"
        strokeWidth="7"
      />
      <path d="M13 58C-1 28 43 -5 68 19ZM187 58C201 28 157 -5 132 19Z" />
      <circle cx="100" cy="108" r="77" fill={ink} />
      <circle cx="100" cy="103" r="77" />
      <circle cx="100" cy="103" r="60" fill="var(--art-cream)" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 30} 100 103)`}
          d={i % 3 ? "M100 50V54" : "M100 50V59"}
        />
      ))}
      <path d="M67 103H100V65" strokeWidth="8" fill="none" />
      <circle cx="100" cy="103" r="7" />
      <path d="M-5 47L-15 44M2 28L-13 15M16 14L12 4M205 45L217 40M197 27L212 13M183 13L187 3" />
    </g>
  )
}

export function Orders({ count }: { count: number }) {
  return (
    <g
      stroke={ink}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        fill="color-mix(in oklch, var(--art-green), black 18%)"
        d="M23 78L99 46L177 78V152L98 189L23 154Z"
      />
      <path
        fill="color-mix(in oklch, var(--art-green), white 45%)"
        d="M23 78L99 46L177 78L99 110Z"
      />
      <path fill="var(--art-green)" d="M23 78L99 110V187L23 154Z" />
      <path
        fill="color-mix(in oklch, var(--art-green), white 45%)"
        d="M23 78L4 112L78 144L99 110L122 142L195 110L177 78L99 110Z"
      />
      <g transform="rotate(-9 100 65)">
        <path
          d="M58 93V9L67 16L76 9L85 16L94 9L103 16L112 9L121 16L130 9L139 16V91L92 108Z"
          fill="var(--art-cream)"
        />
        <path d="M75 34H121M75 47H109" strokeWidth="3" />
        <text
          x="99"
          y="86"
          textAnchor="middle"
          fontFamily="var(--font-mono)"
          fontWeight="bold"
          fontSize="36"
          stroke="none"
          fill={ink}
        >
          {count}
        </text>
      </g>
      <path d="M117 157L146 145M117 168L135 160" strokeWidth="3" />
    </g>
  )
}

export function Decision() {
  return (
    <g
      stroke={ink}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <rect
        x="33"
        y="33"
        width="134"
        height="134"
        rx="18"
        transform="translate(0 6) rotate(45 100 100)"
        fill={ink}
      />
      <rect
        x="33"
        y="33"
        width="134"
        height="134"
        rx="18"
        transform="rotate(45 100 100)"
        fill="var(--art-purple)"
      />
      <path
        d="M58 100H78C111 100 90 67 115 67H137M77 100C110 100 89 132 115 132H137M124 54L137 67L124 80M124 119L137 132L124 145"
        fill="none"
        strokeWidth="8"
      />
      <circle cx="57" cy="100" r="10" fill="var(--art-cream)" strokeWidth="5" />
    </g>
  )
}

export function Message() {
  return (
    <g
      stroke={ink}
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        d="M10 83L91 20Q100 13 109 20L190 83V169Q190 182 178 182H22Q10 182 10 169Z"
        fill="color-mix(in oklch, var(--art-blue), black 25%)"
      />
      <rect
        x="31"
        y="31"
        rx="6"
        width="138"
        height="127"
        fill="var(--art-cream)"
      />
      <path d="M53 58H112M53 73H144M53 88H127" />
      <path
        d="M10 83L100 137L190 83V167Q190 178 178 178H22Q10 178 10 167Z"
        fill="color-mix(in oklch, var(--art-blue), white 40%)"
      />
      <path
        d="M15 174L91 124Q100 117 109 124L185 174Q182 178 178 178H22Q18 178 15 174"
        fill="var(--art-blue)"
      />
      <circle cx="160" cy="44" r="32" fill="var(--art-lavender)" />
      <path d="M146 44L156 54L174 34" fill="none" strokeWidth="7" />
      <path d="M81 13L74 1M98 5V-9M114 10L121 -3" />
    </g>
  )
}

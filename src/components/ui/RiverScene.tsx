/**
 * Decorative picture of the app's subject: a river from the mountains, through
 * the forest, to the village. Colours come from the theme (globals.css).
 */

const TREES = [
  [22, 86, 1], [44, 93, 1.25], [68, 84, 0.85], [94, 96, 1.1], [118, 86, 0.8],
  [248, 85, 0.8], [272, 95, 1.05], [340, 88, 1.2], [320, 80, 0.8],
]

const HOUSES = [[282, 108, 1], [310, 118, 1.15], [254, 116, 0.85]]

export default function RiverScene({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 140"
      preserveAspectRatio="xMidYMid slice"
      className={`river-scene block w-full rounded-2xl border border-[var(--border-card)] ${className}`}
    >
      <rect width="360" height="140" fill="var(--scene-sky)" />
      <circle cx="292" cy="28" r="13" fill="var(--scene-sun)" />

      <g className="scene-cloud" fill="var(--scene-cloud)">
        <ellipse cx="70" cy="28" rx="22" ry="8" />
        <ellipse cx="84" cy="23" rx="14" ry="9" />
      </g>
      <g className="scene-cloud scene-cloud-far" fill="var(--scene-cloud)">
        <ellipse cx="226" cy="42" rx="17" ry="6" />
        <ellipse cx="236" cy="38" rx="10" ry="7" />
      </g>

      <path d="M0 84 L62 34 L100 66 L164 18 L232 70 L282 44 L360 82 V140 H0Z" fill="var(--scene-mountain)" />
      <path d="M0 82 Q70 62 150 80 T360 76 V140 H0Z" fill="var(--scene-hill)" />
      <path d="M0 106 Q96 88 190 108 T360 104 V140 H0Z" fill="var(--scene-land)" />

      {/* The river, widening as it comes closer. */}
      <path
        d="M163 68 C150 82 196 88 180 102 C164 116 132 116 116 140 H214 C218 122 232 112 212 100 C196 90 176 82 168 68Z"
        fill="var(--scene-water)"
      />
      <g className="scene-flow" fill="none" stroke="var(--scene-foam)" strokeWidth="2" strokeLinecap="round">
        <path d="M166 74 C164 84 196 90 190 102 C182 118 156 122 148 140" />
        <path d="M172 86 C192 94 208 102 200 112 C192 122 180 128 178 140" />
      </g>

      {TREES.map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <rect x="-1.5" y="6" width="3" height="9" fill="var(--scene-trunk)" />
          <path d="M0 -16 L10 2 H-10Z M0 -8 L12 10 H-12Z" fill="var(--scene-tree)" />
        </g>
      ))}

      {HOUSES.map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <rect x="-9" y="0" width="18" height="12" fill="var(--scene-wall)" />
          <path d="M-12 1 L0 -9 L12 1Z" fill="var(--scene-roof)" />
          <rect x="-2.5" y="4" width="5" height="8" fill="var(--scene-trunk)" />
        </g>
      ))}
    </svg>
  )
}

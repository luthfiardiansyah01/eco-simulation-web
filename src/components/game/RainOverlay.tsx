'use client'

const DROPS = 48

/** Rain over the map for a moment. It is decoration: the report says what happened. */
export default function RainOverlay({ onDone }: { onDone: () => void }) {
  return (
    <div
      className="rain-overlay"
      data-testid="rain-overlay"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone()
      }}
    >
      {Array.from({ length: DROPS }, (_, index) => (
        <span
          key={index}
          className="rain-drop"
          style={{
            // Scattered but fixed, so every render draws the same rain.
            left: `${(index * 37) % 104}%`,
            animationDelay: `${((index * 13) % 20) / 25}s`,
            animationDuration: `${0.55 + (index % 5) * 0.07}s`,
          }}
        />
      ))}
    </div>
  )
}

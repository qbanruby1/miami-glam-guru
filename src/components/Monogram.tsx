export function Monogram({ size = 72 }: { size?: number }) {
  return (
    <span className="crest" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 80 80">
        <path d="M14 58 V36 A26 26 0 0 1 66 36 V58" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M20 58 V38 A20 20 0 0 1 60 38 V58" fill="none" stroke="#e07a6a" strokeWidth="0.8" />
        <text
          x="40"
          y="48"
          textAnchor="middle"
          fontFamily="Playfair Display, Georgia, serif"
          fontSize="16"
          letterSpacing="1.4"
          fill="currentColor"
        >
          MGG
        </text>
      </svg>
      <span className="sheen" />
    </span>
  )
}

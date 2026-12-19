// Pop Art meets Miami Art Deco opening emblem: the spa illustration.
export function Monogram({ size = 72, hero = false }: { size?: number; hero?: boolean }) {
  return (
    <span
      className={hero ? 'crest pop-emblem hero-emblem' : 'crest pop-emblem'}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src="./pop-art-spa-hero.png"
        width={size}
        height={size}
        alt=""
        decoding="async"
        draggable={false}
      />
    </span>
  )
}

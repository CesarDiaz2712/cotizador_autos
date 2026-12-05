// Ilustración de respaldo mientras el catálogo no tenga fotos reales
export function IlustracionAuto({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 200" className={className} aria-hidden>
      <defs>
        <linearGradient id="carroceria" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9eef3" />
          <stop offset=".55" stopColor="#c7d1dc" />
          <stop offset="1" stopColor="#9eabba" />
        </linearGradient>
        <linearGradient id="vidrios" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b3f55" />
          <stop offset="1" stopColor="#0f1c2b" />
        </linearGradient>
        <radialGradient id="sombra" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".28" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="262" cy="176" rx="236" ry="14" fill="url(#sombra)" />
      <path d="M38 142c-6-2-9-9-8-17l4-20c2-9 9-15 18-17l64-10 62-38c9-6 20-9 31-9h112c12 0 23 4 32 11l46 36 58 9c13 2 23 12 25 25l3 21c1 9-5 17-14 18l-30 3H70z" fill="url(#carroceria)" />
      <path d="M170 86l46-30c6-4 13-6 20-6h50v36zm124 0V50h52c8 0 15 3 21 8l34 28z" fill="url(#vidrios)" />
      <path d="M36 118h28m412-6h26" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
      <path d="M478 108h18" stroke="#f2a516" strokeWidth="6" strokeLinecap="round" />
      <path d="M60 104l330-6" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
      {[128, 404].map((x) => (
        <g key={x}>
          <circle cx={x} cy="146" r="34" fill="#141c26" />
          <circle cx={x} cy="146" r="19" fill="#9aa6b3" />
          <circle cx={x} cy="146" r="7" fill="#3b4652" />
        </g>
      ))}
    </svg>
  );
}

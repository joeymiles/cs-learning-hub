/* CS Learning Hub app mark: a certificate seal with a key-hole, blue/yellow/cyan. Same art as icon.ico. */
export function AppIcon({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#123A7A" />
      <path d="M14 18h28M14 26h22M14 34h14" stroke="#9CC2FF" strokeWidth="4" strokeLinecap="round" />
      <circle cx="44" cy="40" r="13" fill="#E8A803" />
      <circle cx="44" cy="40" r="8.5" fill="none" stroke="#123A7A" strokeWidth="2.5" />
      <circle cx="44" cy="37.5" r="2.6" fill="#123A7A" />
      <path d="M44 39.5v5" stroke="#123A7A" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M37 51l-3 9 5-2 3 4 2-9M51 51l3 9-5-2-3 4-2-9" fill="#13A8BF" />
    </svg>
  );
}

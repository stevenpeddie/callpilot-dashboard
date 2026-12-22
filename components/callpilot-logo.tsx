/** CallPilot mark and name on one line: black on white, white on black, sharp at any size. */
export function CallPilotLogo({ size = 34, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`cp-logo ${className}`} role="img" aria-label="CallPilot" style={{ fontSize: Math.round(size * 0.62) }}>
      <svg viewBox="0 0 100 100" width={size} height={size} fill="none" aria-hidden="true">
        <path d="M50 5 89 27.5v45L50 95 11 72.500v-45z" stroke="#1463FF" strokeWidth="7" strokeLinejoin="round" />
        <path d="M24.500 33h7.500c1 0 1.800.7 2 1.700l1 5.300c.1.800-.1 1.500-.7 2l-3.300 2.900c2.900 6.300 7.500 11 13.600 13.900l3-3.200c.5-.6 1.300-.8 2-.7l5 1c1 .2 1.700 1 1.700 2v6.200c0 1.100-.9 2-2 2C38 66.100 22.500 51 22.500 35c0-1.100.9-2 2-2z" fill="#1463FF" />
        <path d="M61.500 60.500v11M70.500 53v18.500M79.500 45v26.500" stroke="#1463FF" strokeWidth="5.500" strokeLinecap="round" />
        <path d="m61.500 50 9-7.500 9-8.500" stroke="#2EC4A0" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="#2EC4A0"><circle cx="61.500" cy="50" r="4" /><circle cx="70.500" cy="42.500" r="4" /><circle cx="79.500" cy="34" r="4" /></g>
      </svg>
      <strong>CallPilot</strong>
    </span>
  );
}

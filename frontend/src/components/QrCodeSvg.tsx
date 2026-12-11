interface QrCodeSvgProps {
  seedValue: string;
  size?: number;
}

/**
 * Generates a deterministic high-contrast #1b1464 QR-style SVG graphic
 * from a booking reference string.
 */
export function QrCodeSvg({ seedValue, size = 96 }: QrCodeSvgProps) {
  let state = [...seedValue].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 2147483646, 7) + 1;
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };

  const N = 17;
  const u = 5;
  const modules: Array<{ x: number; y: number }> = [];

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if ((x < 8 && y < 8) || (x > 8 && y < 8) || (x < 8 && y > 8)) {
        continue;
      }
      if (nextRand() > 0.48) {
        modules.push({ x, y });
      }
    }
  }

  const finders = [
    [0, 0],
    [10, 0],
    [0, 10]
  ];

  return (
    <svg
      viewBox="0 0 85 85"
      width={size}
      height={size}
      role="img"
      aria-label={`Ticket QR code for ${seedValue}`}
    >
      {modules.map((m) => (
        <rect key={`${m.x}-${m.y}`} x={m.x * u} y={m.y * u} width={u} height={u} fill="#1b1464" />
      ))}
      {finders.map(([fx, fy]) => (
        <g key={`${fx}-${fy}`}>
          <rect x={fx * u} y={fy * u} width={7 * u} height={7 * u} fill="#1b1464" />
          <rect x={(fx + 1) * u} y={(fy + 1) * u} width={5 * u} height={5 * u} fill="#ffffff" />
          <rect x={(fx + 2) * u} y={(fy + 2) * u} width={3 * u} height={3 * u} fill="#1b1464" />
        </g>
      ))}
    </svg>
  );
}

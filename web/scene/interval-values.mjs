const places = 6;
const scale = 10n ** BigInt(places);

export const intervalCoordinate = value => Number.isFinite(value) && Number(value.toFixed(places)) === value;
export const intervalLabel = value => String(value).replaceAll('-', '−');

// Supported coordinates and coefficients have at most six decimal places.
// Compute labels using exact base-ten arithmetic and convert to float only for drawing.
export function intervalOutput({ m, b }, x) {
  const fixed = number => BigInt(Math.round(number * Number(scale)));
  const raw = fixed(m) * fixed(x) + fixed(b) * scale;
  const magnitude = (raw < 0n ? -raw : raw).toString().padStart(2 * places + 1, '0');
  const decimal = magnitude.slice(-2 * places).replace(/0+$/u, '');
  const plain = (raw < 0n ? '-' : '') + magnitude.slice(0, -2 * places) + (decimal ? '.' + decimal : '');
  return { value: Number(plain), label: intervalLabel(plain) };
}

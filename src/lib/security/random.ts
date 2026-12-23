export function generateRandomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateBookingReference(): string {
  const year = new Date().getUTCFullYear();
  const buf = new Uint32Array(1);
  const range = 900_000; // 100000..999999
  const limit = Math.floor(4_294_967_296 / range) * range;
  let val = 0;
  do {
    globalThis.crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return `MK-${year}-${100_000 + (val % range)}`;
}

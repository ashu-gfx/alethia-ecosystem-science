// Deterministic 3D value/gradient noise + fBm & ridged multifractal utilities
// Used for procedural granite/basalt rock displacement and botanical placement.

function hash3(x: number, y: number, z: number): number {
  let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;

  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);

  const n000 = hash3(ix, iy, iz) * 2 - 1;
  const n100 = hash3(ix + 1, iy, iz) * 2 - 1;
  const n010 = hash3(ix, iy + 1, iz) * 2 - 1;
  const n110 = hash3(ix + 1, iy + 1, iz) * 2 - 1;
  const n001 = hash3(ix, iy, iz + 1) * 2 - 1;
  const n101 = hash3(ix + 1, iy, iz + 1) * 2 - 1;
  const n011 = hash3(ix, iy + 1, iz + 1) * 2 - 1;
  const n111 = hash3(ix + 1, iy + 1, iz + 1) * 2 - 1;

  const nx00 = lerp(n000, n100, u);
  const nx10 = lerp(n010, n110, u);
  const nx01 = lerp(n001, n101, u);
  const nx11 = lerp(n011, n111, u);

  const nxy0 = lerp(nx00, nx10, v);
  const nxy1 = lerp(nx01, nx11, v);

  return lerp(nxy0, nxy1, w);
}

export function fbm3D(x: number, y: number, z: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1.0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise3D(x * frequency, y * frequency, z * frequency);
    frequency *= 2.07;
    amplitude *= 0.48;
  }
  return value;
}

export function ridged3D(x: number, y: number, z: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1.0;
  let weight = 1.0;

  for (let i = 0; i < octaves; i++) {
    let signal = 1.0 - Math.abs(noise3D(x * frequency, y * frequency, z * frequency));
    signal *= signal * weight;
    weight = Math.min(1.0, Math.max(0.0, signal * 1.6));
    value += signal * amplitude;
    frequency *= 2.15;
    amplitude *= 0.5;
  }
  return value;
}

export function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type SeatTier = 'standard' | 'premium' | 'recliner' | 'vip';

export type SeatStatus = 'available' | 'selected' | 'locked' | 'booked';

export type HallThemeId = 'imax' | 'atmos' | 'velvet';

export interface HallThemeSpec {
  id: HallThemeId;
  name: string;
  shortName: string;
  subtitle: string;
  accentHex: string;
  backgroundHex: string;
  fogHex: string;
  seatBaseHex: string;
  seatVipHex: string;
  seatRoughness: number;
  seatClearcoat: number;
  seatSheen: number;
  aisleLightHex: string;
  aisleEmissiveHex: string;
}

export const HALL_THEMES: Record<HallThemeId, HallThemeSpec> = {
  imax: {
    id: 'imax',
    name: 'Cobalt IMAX',
    shortName: 'Cobalt IMAX',
    subtitle: 'Stepped cobalt-blue ceiling-to-wall LED portals, diagonal IMAX acoustics & sculpted navy leather',
    accentHex: '#3b82f6',
    backgroundHex: '#04060e',
    fogHex: '#050816',
    seatBaseHex: '#182138',
    seatVipHex: '#233256',
    seatRoughness: 0.4,
    seatClearcoat: 0.26,
    seatSheen: 0.08,
    aisleLightHex: '#93c5fd',
    aisleEmissiveHex: '#2563eb',
  },
  atmos: {
    id: 'atmos',
    name: 'Crimson Atmos',
    shortName: 'Crimson Atmos',
    subtitle: 'Stepped crimson ceiling-to-wall LED portal ribs, warm architectural wall sconces & deep burgundy seats',
    accentHex: '#e11d48',
    backgroundHex: '#090305',
    fogHex: '#100407',
    seatBaseHex: '#7d151d',
    seatVipHex: '#9c1c26',
    seatRoughness: 0.56,
    seatClearcoat: 0.14,
    seatSheen: 0.42,
    aisleLightHex: '#ffcf9e',
    aisleEmissiveHex: '#f43f5e',
  },
  velvet: {
    id: 'velvet',
    name: 'Royal Velvet',
    shortName: 'Royal Velvet',
    subtitle: 'Fluted crimson acoustic walls with grazing ceiling spotlights, dual-beam sconces & plush ruby velvet seats',
    accentHex: '#dc2626',
    backgroundHex: '#080304',
    fogHex: '#0e0406',
    seatBaseHex: '#b8161e',
    seatVipHex: '#cf2028',
    seatRoughness: 0.82,
    seatClearcoat: 0.0,
    seatSheen: 0.9,
    aisleLightHex: '#fca5a5',
    aisleEmissiveHex: '#ef4444',
  },
};

export type SightlineRating =
  | 'Optimal Sweet Spot'
  | 'Elevated VIP View'
  | 'Great View'
  | 'Wide Angle'
  | 'Front Immersion';

export interface TierSpec {
  id: SeatTier;
  label: string;
  shortLabel: string;
  price: number;
  seatWidth: number;
  description: string;
  swatchHex: string;
  threeColor: string;
}

export interface SeatDefinition {
  id: string;
  row: string;
  rowIndex: number;
  number: number;
  section: 'left' | 'center' | 'right';
  tier: SeatTier;
  price: number;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  eyePosition: [number, number, number];
  distanceToScreen: number;
  horizontalAngleDeg: number;
  verticalTiltDeg: number;
  sightlineRating: SightlineRating;
  sightlineScore: number;
}

export interface RowConfig {
  label: string;
  tier: SeatTier;
  z: number;
  y: number;
  riserDepth: number;
  riserHeight: number;
  leftCount: number;
  centerCount: number;
  rightCount: number;
  seatPitch: number;
  aisleWidth: number;
  isBalcony?: boolean;
}

export interface MovieInfo {
  id: string;
  title: string;
  genre: string;
  rating: string;
  durationMin: number;
  format: string;
  director: string;
  synopsis: string;
  stillUrl: string;
  accentHex: string;
  screenGlowHex: string;
}

export interface TheatreInfo {
  id: string;
  name: string;
  hallName: string;
  hallTheme: HallThemeId;
  format: string;
  audio: string;
  description: string;
}

export interface ShowtimeInfo {
  id: string;
  movieId: string;
  theatreId: string;
  hallName: string;
  hallTheme: HallThemeId;
  startTime: string;
  dateLabel: string;
  format: string;
  audio: string;
}

export const THEATRES: TheatreInfo[] = [
  {
    id: 'grand-lumiere-1',
    name: 'Cobalt IMAX',
    hallName: 'Hall 1 · Cobalt IMAX',
    hallTheme: 'imax',
    format: 'IMAX 70mm Laser',
    audio: '12-Ch IMAX Sound',
    description: 'Linear blue LED ceiling ribs, diagonal acoustic wall channels & dark leather seating.',
  },
  {
    id: 'crimson-atmos-2',
    name: 'Crimson Atmos',
    hallName: 'Hall 2 · Crimson Atmos',
    hallTheme: 'atmos',
    format: 'Dolby Vision',
    audio: 'Dolby Atmos 64-Ch',
    description: 'Sweeping crimson wave walls, surround speaker arrays & warm illuminated stadium stairs.',
  },
  {
    id: 'royal-velvet-3',
    name: 'Royal Velvet',
    hallName: 'Hall 3 · Royal Velvet',
    hallTheme: 'velvet',
    format: 'Laser 4K HDR',
    audio: 'DTS:X Spatial',
    description: 'Faceted geometric acoustic panels with ruby starburst LEDs & plush crimson velvet seats.',
  },
];

export const TIER_SPECS: Record<SeatTier, TierSpec> = {
  standard: {
    id: 'standard',
    label: 'Standard Front',
    shortLabel: 'Standard',
    price: 14.5,
    seatWidth: 0.64,
    description: 'Close-up front immersion with plush contoured seating.',
    swatchHex: '#3b82f6',
    threeColor: '#2a4a7a',
  },
  premium: {
    id: 'premium',
    label: 'Premium Sweet Spot',
    shortLabel: 'Premium',
    price: 19.0,
    seatWidth: 0.68,
    description: 'Acoustic & optical center rows aligned directly to the screen arc.',
    swatchHex: '#b8324f',
    threeColor: '#9b223b',
  },
  recliner: {
    id: 'recliner',
    label: 'Executive Recliner',
    shortLabel: 'Recliner',
    price: 26.0,
    seatWidth: 0.84,
    description: 'Extra-wide powered leather recliners with generous legroom.',
    swatchHex: '#b46535',
    threeColor: '#9c5228',
  },
  vip: {
    id: 'vip',
    label: 'Royal VIP Balcony',
    shortLabel: 'VIP',
    price: 34.0,
    seatWidth: 0.96,
    description: 'Private elevated balcony pods with unobstructed panoramic sightlines.',
    swatchHex: '#c89a45',
    threeColor: '#b88a32',
  },
};

export const SCREEN_CONFIG = {
  width: 18.8,
  height: 8.1,
  centerY: 5.25,
  z: -13.25,
  curveRadius: 36,
};

export const HALL_CONFIG = {
  width: 22.8,
  halfWidth: 11.4,
  frontZ: -14.2,
  backZ: 15.2,
  ceilingY: 11.2,
  lockDurationSeconds: 7 * 60,
  taxRate: 0.085,
  serviceFeePerSeat: 1.75,
};

export const ROW_CONFIGS: RowConfig[] = [
  { label: 'A', tier: 'standard', z: -6.5, y: 0.0, riserDepth: 1.32, riserHeight: 0.28, leftCount: 4, centerCount: 10, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.45 },
  { label: 'B', tier: 'standard', z: -5.18, y: 0.28, riserDepth: 1.32, riserHeight: 0.28, leftCount: 4, centerCount: 10, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.45 },
  { label: 'C', tier: 'standard', z: -3.86, y: 0.56, riserDepth: 1.32, riserHeight: 0.28, leftCount: 4, centerCount: 10, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.45 },
  { label: 'D', tier: 'standard', z: -2.54, y: 0.84, riserDepth: 1.32, riserHeight: 0.28, leftCount: 4, centerCount: 10, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.45 },
  { label: 'E', tier: 'premium', z: -0.58, y: 1.24, riserDepth: 1.36, riserHeight: 0.35, leftCount: 4, centerCount: 12, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.35 },
  { label: 'F', tier: 'premium', z: 0.78, y: 1.59, riserDepth: 1.36, riserHeight: 0.35, leftCount: 4, centerCount: 12, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.35 },
  { label: 'G', tier: 'premium', z: 2.14, y: 1.94, riserDepth: 1.36, riserHeight: 0.35, leftCount: 4, centerCount: 12, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.35 },
  { label: 'H', tier: 'premium', z: 3.5, y: 2.29, riserDepth: 1.36, riserHeight: 0.35, leftCount: 4, centerCount: 12, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.35 },
  { label: 'I', tier: 'premium', z: 4.86, y: 2.64, riserDepth: 1.36, riserHeight: 0.35, leftCount: 4, centerCount: 12, rightCount: 4, seatPitch: 0.82, aisleWidth: 1.35 },
  { label: 'J', tier: 'recliner', z: 6.68, y: 3.1, riserDepth: 1.66, riserHeight: 0.42, leftCount: 4, centerCount: 8, rightCount: 4, seatPitch: 1.0, aisleWidth: 1.5 },
  { label: 'K', tier: 'recliner', z: 8.34, y: 3.52, riserDepth: 1.66, riserHeight: 0.42, leftCount: 4, centerCount: 8, rightCount: 4, seatPitch: 1.0, aisleWidth: 1.5 },
  { label: 'L', tier: 'vip', z: 11.75, y: 4.65, riserDepth: 3.8, riserHeight: 1.13, leftCount: 3, centerCount: 6, rightCount: 3, seatPitch: 1.18, aisleWidth: 1.65, isBalcony: true },
];

function computeSightline(
  x: number,
  eyeY: number,
  z: number,
  tier: SeatTier
): {
  distanceToScreen: number;
  horizontalAngleDeg: number;
  verticalTiltDeg: number;
  sightlineRating: SightlineRating;
  sightlineScore: number;
} {
  const dx = -x;
  const dy = SCREEN_CONFIG.centerY - eyeY;
  const dz = z - SCREEN_CONFIG.z;
  const distanceToScreen = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const horizontalAngleDeg = Math.abs((Math.atan2(x, dz) * 180) / Math.PI);
  const verticalTiltDeg = (Math.atan2(dy, dz) * 180) / Math.PI;

  let sightlineRating: SightlineRating = 'Great View';
  let sightlineScore = 88;

  if (tier === 'vip') {
    sightlineRating = horizontalAngleDeg <= 14 ? 'Elevated VIP View' : 'Great View';
    sightlineScore = Math.round(Math.max(82, 96 - horizontalAngleDeg * 0.5));
  } else if (dz < 10.6) {
    sightlineRating = horizontalAngleDeg > 24 ? 'Wide Angle' : 'Front Immersion';
    sightlineScore = Math.round(Math.max(66, 80 - (10.6 - dz) * 2.4 - horizontalAngleDeg * 0.4));
  } else if (dz >= 12.2 && dz <= 20.5 && horizontalAngleDeg <= 16) {
    sightlineRating = 'Optimal Sweet Spot';
    sightlineScore = Math.round(Math.max(92, 99 - horizontalAngleDeg * 0.35 - Math.abs(dz - 15.2) * 0.5));
  } else if (horizontalAngleDeg > 21) {
    sightlineRating = 'Wide Angle';
    sightlineScore = Math.round(Math.max(72, 86 - (horizontalAngleDeg - 18) * 0.9));
  } else {
    sightlineRating = 'Great View';
    sightlineScore = Math.round(Math.max(82, 93 - horizontalAngleDeg * 0.45));
  }

  return {
    distanceToScreen: Number(distanceToScreen.toFixed(1)),
    horizontalAngleDeg: Number(horizontalAngleDeg.toFixed(1)),
    verticalTiltDeg: Number(verticalTiltDeg.toFixed(1)),
    sightlineRating,
    sightlineScore,
  };
}

export function generateTheatreLayout(): SeatDefinition[] {
  const seats: SeatDefinition[] = [];

  ROW_CONFIGS.forEach((row, rowIndex) => {
    const centerHalfSpan = ((row.centerCount - 1) * row.seatPitch) / 2;
    const leftBlockRightEdge = -centerHalfSpan - row.seatPitch * 0.5 - row.aisleWidth;
    const rightBlockLeftEdge = centerHalfSpan + row.seatPitch * 0.5 + row.aisleWidth;

    let seatNum = 1;

    const addSeat = (x: number, section: 'left' | 'center' | 'right') => {
      // Keep every row straight, parallel, and flush on its rectangular stadium riser
      const z = Number(row.z.toFixed(3));
      const y = row.y;
      const rotationY = 0;
      const eyeY = Number((y + 1.18).toFixed(3));
      const eyeZ = Number((z - 0.06).toFixed(3));

      const sightline = computeSightline(x, eyeY, eyeZ, row.tier);
      const id = `${row.label}${seatNum}`;

      seats.push({
        id,
        row: row.label,
        rowIndex,
        number: seatNum,
        section,
        tier: row.tier,
        price: TIER_SPECS[row.tier].price,
        x: Number(x.toFixed(3)),
        y,
        z,
        rotationY,
        eyePosition: [Number(x.toFixed(3)), eyeY, eyeZ],
        ...sightline,
      });

      seatNum += 1;
    };

    for (let i = 0; i < row.leftCount; i++) {
      const offsetFromRight = row.leftCount - 1 - i;
      const x = leftBlockRightEdge - row.seatPitch * 0.5 - offsetFromRight * row.seatPitch;
      addSeat(x, 'left');
    }

    for (let i = 0; i < row.centerCount; i++) {
      const x = -centerHalfSpan + i * row.seatPitch;
      addSeat(x, 'center');
    }

    for (let i = 0; i < row.rightCount; i++) {
      const x = rightBlockLeftEdge + row.seatPitch * 0.5 + i * row.seatPitch;
      addSeat(x, 'right');
    }
  });

  return seats;
}

export const THEATRE_SEATS: SeatDefinition[] = generateTheatreLayout();
export const SEAT_BY_ID: Map<string, SeatDefinition> = new Map(
  THEATRE_SEATS.map((seat) => [seat.id, seat])
);

export const MOVIES: MovieInfo[] = [
  {
    id: 'solaris-drift',
    title: 'Solaris Drift',
    genre: 'Sci-Fi Epic',
    rating: 'PG-13',
    durationMin: 158,
    format: 'IMAX 70mm Laser',
    director: 'Elena Vance',
    synopsis: 'An orbital cartographer stationed above a ringed gas giant decodes a harmonic signal echoing across three decades of deep space.',
    stillUrl: '/src/assets/images/film_solaris_drift_1798613845070.jpg',
    accentHex: '#e5a93c',
    screenGlowHex: '#d8a85c',
  },
  {
    id: 'nocturne-kyoto',
    title: 'Nocturne in Kyoto',
    genre: 'Neo-Noir Thriller',
    rating: 'R',
    durationMin: 126,
    format: 'Dolby Vision Atmos',
    director: 'Kenji Takahashi',
    synopsis: 'Through rain-soaked lantern alleys at midnight, an acoustic restorer traces a vanished vinyl pressing linked to an unsolved disappearance.',
    stillUrl: '/src/assets/images/film_nocturne_kyoto_1798613846976.jpg',
    accentHex: '#e07a3f',
    screenGlowHex: '#d98448',
  },
  {
    id: 'last-archivist',
    title: 'The Last Archivist',
    genre: 'Adventure Drama',
    rating: 'PG-13',
    durationMin: 142,
    format: 'IMAX Laser 4K',
    director: 'Tariq Al-Mansoor',
    synopsis: 'Deep inside a sandstone canyon vault, a solitary scholar races rising desert floods to preserve the final maps of an ancient trade route.',
    stillUrl: '/src/assets/images/film_last_archivist_1798613848374.jpg',
    accentHex: '#d69e5c',
    screenGlowHex: '#dfb16e',
  },
];

export const SHOWTIMES: ShowtimeInfo[] = [
  {
    id: 'show-solaris-1930',
    movieId: 'solaris-drift',
    theatreId: 'grand-lumiere-1',
    hallName: 'Hall 1 · Cobalt IMAX',
    hallTheme: 'imax',
    startTime: '19:30',
    dateLabel: 'Tonight',
    format: 'IMAX 70mm',
    audio: '12-Ch IMAX',
  },
  {
    id: 'show-solaris-2215',
    movieId: 'solaris-drift',
    theatreId: 'crimson-atmos-2',
    hallName: 'Hall 2 · Crimson Atmos',
    hallTheme: 'atmos',
    startTime: '22:15',
    dateLabel: 'Tonight',
    format: 'Dolby Vision',
    audio: 'Dolby Atmos',
  },
  {
    id: 'show-kyoto-2000',
    movieId: 'nocturne-kyoto',
    theatreId: 'crimson-atmos-2',
    hallName: 'Hall 2 · Crimson Atmos',
    hallTheme: 'atmos',
    startTime: '20:00',
    dateLabel: 'Tonight',
    format: 'Dolby Vision',
    audio: 'Dolby Atmos',
  },
  {
    id: 'show-kyoto-2245',
    movieId: 'nocturne-kyoto',
    theatreId: 'royal-velvet-3',
    hallName: 'Hall 3 · Royal Velvet',
    hallTheme: 'velvet',
    startTime: '22:45',
    dateLabel: 'Tonight',
    format: 'Laser 4K',
    audio: 'DTS:X',
  },
  {
    id: 'show-archivist-1845',
    movieId: 'last-archivist',
    theatreId: 'royal-velvet-3',
    hallName: 'Hall 3 · Royal Velvet',
    hallTheme: 'velvet',
    startTime: '18:45',
    dateLabel: 'Tonight',
    format: 'Laser 4K',
    audio: 'DTS:X',
  },
  {
    id: 'show-archivist-2130',
    movieId: 'last-archivist',
    theatreId: 'grand-lumiere-1',
    hallName: 'Hall 1 · Cobalt IMAX',
    hallTheme: 'imax',
    startTime: '21:30',
    dateLabel: 'Tonight',
    format: 'IMAX 70mm',
    audio: '12-Ch IMAX',
  },
];

export const SECTION_CAMERA_PRESETS = {
  // Dramatic diagonal cinema-photography entry angle showcasing rows, LED ceiling, wall art & curved screen
  overview: {
    label: '3D Orbit',
    position: [-6.4, 6.2, 11.9] as [number, number, number],
    target: [1.6, 3.3, -6.2] as [number, number, number],
    fov: 52,
  },
  // Iconic symmetrical Cineplexx view looking back from the front stage up the illuminated stadium stairs
  stage: {
    label: 'Stage View',
    position: [0, 2.35, -9.8] as [number, number, number],
    target: [0, 3.6, 6.5] as [number, number, number],
    fov: 56,
  },
  top: {
    label: 'Top View',
    position: [0, 22.8, 4.2] as [number, number, number],
    target: [0, 1.4, 0.9] as [number, number, number],
    fov: 48,
  },
  front: {
    label: 'Front Rows',
    position: [-5.8, 2.6, -1.8] as [number, number, number],
    target: [0.5, 2.4, -7.8] as [number, number, number],
    fov: 52,
  },
  sweetspot: {
    label: 'Sweet Spot',
    position: [5.4, 4.8, 7.2] as [number, number, number],
    target: [-0.8, 3.0, -4.5] as [number, number, number],
    fov: 48,
  },
  recliner: {
    label: 'Recliners',
    position: [-6.2, 5.8, 11.2] as [number, number, number],
    target: [0.5, 3.6, 3.2] as [number, number, number],
    fov: 48,
  },
  vip: {
    label: 'VIP Balcony',
    position: [0, 7.4, 14.1] as [number, number, number],
    target: [0, 4.8, 2.0] as [number, number, number],
    fov: 48,
  },
};

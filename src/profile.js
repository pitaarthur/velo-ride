export const PROFILE_KEY = 'veloride.profile.v1'

export const BIKE_TYPES = {
  aero: { label: 'Aero Road', weight: 8.0, cda: 0.305, crr: 0.0038, efficiency: 0.96, tireScale: 1.0 },
  road: { label: 'Road', weight: 8.2, cda: 0.33, crr: 0.004, efficiency: 0.96, tireScale: 1.0 },
  gravel: { label: 'Gravel', weight: 9.8, cda: 0.375, crr: 0.006, efficiency: 0.955, tireScale: 1.25 },
  mtb: { label: 'MTB', weight: 12.2, cda: 0.435, crr: 0.0095, efficiency: 0.95, tireScale: 1.5 },
}

export const POSITIONS = {
  drops: { label: 'Drops', cdaFactor: 0.9, torsoPitch: -0.98 },
  hoods: { label: 'Hoods', cdaFactor: 1.0, torsoPitch: -0.884 },
  upright: { label: 'Upright', cdaFactor: 1.14, torsoPitch: -0.74 },
}

export const KIT_PRESETS = {
  sppc: {
    label: 'SPPC Teal',
    sleeve: 'long',
    jerseyColor: '#106066',
    jerseyTopColor: '#dfe6e8',
    jerseyHemColor: '#1a2328',
    jerseyText: 'SPPC',
    shortsColor: '#14181d',
    helmetColor: '#f1f3f5',
    socksColor: '#f4f6f8',
    shoesColor: '#f4f6f8',
    skinColor: '#c58a65',
    frameColor: '#eaedf0',
    tireWall: 'tan',
  },
  classic: {
    label: 'Classic Yellow',
    sleeve: 'short',
    jerseyColor: '#ffce00',
    jerseyTopColor: '#ffce00',
    jerseyHemColor: '#151d2a',
    jerseyText: '',
    shortsColor: '#151d2a',
    helmetColor: '#ffce00',
    socksColor: '#fffdf3',
    shoesColor: '#fffdf3',
    skinColor: '#c7794f',
    frameColor: '#ffce00',
    tireWall: 'tan',
  },
  clubBlue: {
    label: 'Club Blue',
    sleeve: 'short',
    jerseyColor: '#1b4f8c',
    jerseyTopColor: '#3a86d4',
    jerseyHemColor: '#0e223d',
    jerseyText: '',
    shortsColor: '#101826',
    helmetColor: '#f4f6f8',
    socksColor: '#f4f6f8',
    shoesColor: '#f4f6f8',
    skinColor: '#c58a65',
    frameColor: '#1e2c3d',
    tireWall: 'black',
  },
  crimson: {
    label: 'Crimson Pro',
    sleeve: 'long',
    jerseyColor: '#b31b2c',
    jerseyTopColor: '#e5e7eb',
    jerseyHemColor: '#1e1518',
    jerseyText: '',
    shortsColor: '#14161a',
    helmetColor: '#f4f6f8',
    socksColor: '#f4f6f8',
    shoesColor: '#f4f6f8',
    skinColor: '#c58a65',
    frameColor: '#c82032',
    tireWall: 'tan',
  },
  stealth: {
    label: 'Stealth Black',
    sleeve: 'long',
    jerseyColor: '#232830',
    jerseyTopColor: '#39404a',
    jerseyHemColor: '#0f1216',
    jerseyText: '',
    shortsColor: '#111418',
    helmetColor: '#1c2026',
    socksColor: '#1a1e24',
    shoesColor: '#181c22',
    skinColor: '#c58a65',
    frameColor: '#1f242b',
    tireWall: 'black',
  },
}

export const DEFAULT_PROFILE = Object.freeze({
  heightCm: 172,
  riderWeightKg: 70,
  bikeWeightKg: 8.0,
  gearWeightKg: 2.0,
  ftpW: 200,
  bikeType: 'aero',
  frameColor: '#eaedf0',
  tireWall: 'tan',
  saddleBag: true,
  bottleCage: true,
  kitPreset: 'sppc',
  sleeve: 'long',
  position: 'hoods',
  jerseyColor: '#106066',
  jerseyTopColor: '#dfe6e8',
  jerseyHemColor: '#1a2328',
  jerseyText: 'SPPC',
  shortsColor: '#14181d',
  helmetColor: '#f1f3f5',
  socksColor: '#f4f6f8',
  shoesColor: '#f4f6f8',
  skinColor: '#c58a65',
})

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const num = (v, fallback, min, max) => {
  const n = Number(v)
  return Number.isFinite(n) ? clamp(n, min, max) : fallback
}
const hex = (v, fallback) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim().toLowerCase() : fallback)

export function normalizeProfile(raw = {}) {
  const d = DEFAULT_PROFILE
  const bikeType = BIKE_TYPES[raw.bikeType] ? raw.bikeType : d.bikeType
  const position = POSITIONS[raw.position] ? raw.position : d.position
  const kitPreset = raw.kitPreset === 'custom' || KIT_PRESETS[raw.kitPreset] ? raw.kitPreset : d.kitPreset
  const sleeve = raw.sleeve === 'short' || raw.sleeve === 'long' ? raw.sleeve : d.sleeve
  const tireWall = raw.tireWall === 'black' || raw.tireWall === 'tan' ? raw.tireWall : d.tireWall
  const ftpVal = raw.ftpW === '' || raw.ftpW === null || raw.ftpW === undefined ? d.ftpW : num(raw.ftpW, 0, 0, 800)
  return {
    heightCm: num(raw.heightCm, d.heightCm, 140, 210),
    riderWeightKg: num(raw.riderWeightKg, d.riderWeightKg, 35, 150),
    bikeWeightKg: num(raw.bikeWeightKg, d.bikeWeightKg, 5, 20),
    gearWeightKg: num(raw.gearWeightKg, d.gearWeightKg, 0, 10),
    ftpW: Math.round(ftpVal),
    bikeType,
    frameColor: hex(raw.frameColor, d.frameColor),
    tireWall,
    saddleBag: raw.saddleBag === undefined ? d.saddleBag : Boolean(raw.saddleBag),
    bottleCage: raw.bottleCage === undefined ? d.bottleCage : Boolean(raw.bottleCage),
    kitPreset,
    sleeve,
    position,
    jerseyColor: hex(raw.jerseyColor, d.jerseyColor),
    jerseyTopColor: hex(raw.jerseyTopColor, d.jerseyTopColor),
    jerseyHemColor: hex(raw.jerseyHemColor, d.jerseyHemColor),
    jerseyText: typeof raw.jerseyText === 'string' ? raw.jerseyText.trim().slice(0, 8) : d.jerseyText,
    shortsColor: hex(raw.shortsColor, d.shortsColor),
    helmetColor: hex(raw.helmetColor, d.helmetColor),
    socksColor: hex(raw.socksColor, d.socksColor),
    shoesColor: hex(raw.shoesColor, d.shoesColor),
    skinColor: hex(raw.skinColor, d.skinColor),
  }
}

export function totalMass(profile = DEFAULT_PROFILE) {
  const p = normalizeProfile(profile)
  return p.riderWeightKg + p.bikeWeightKg + p.gearWeightKg
}

export function rollingResistance(profile = DEFAULT_PROFILE) {
  return BIKE_TYPES[profile?.bikeType]?.crr ?? BIKE_TYPES.aero.crr
}

export function drivetrainEfficiency(profile = DEFAULT_PROFILE) {
  return BIKE_TYPES[profile?.bikeType]?.efficiency ?? BIKE_TYPES.aero.efficiency
}

export function estimateCdA(profile = DEFAULT_PROFILE) {
  const p = normalizeProfile(profile)
  const base = BIKE_TYPES[p.bikeType].cda
  const posFactor = POSITIONS[p.position].cdaFactor
  // Scale frontal area gently with rider height and weight (baseline 172 cm, 70 kg).
  const sizeFactor = Math.pow(p.heightCm / 172, 0.725) * Math.pow(p.riderWeightKg / 70, 0.25)
  return clamp(base * posFactor * sizeFactor, 0.22, 0.55)
}

export function airDensity(tempC, altM) {
  if (!Number.isFinite(tempC) && !Number.isFinite(altM)) return 1.225
  const t = Number.isFinite(tempC) ? tempC : 20
  const h = Number.isFinite(altM) ? clamp(altM, -400, 9000) : 0
  const pressure = 101325 * Math.pow(1 - 2.25577e-5 * h, 5.25588)
  return clamp(pressure / (287.05 * (t + 273.15)), 0.5, 1.5)
}

export function loadProfile() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PROFILE }
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return { ...DEFAULT_PROFILE }
    return normalizeProfile(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_PROFILE }
  }
}

export function saveProfile(profile) {
  const next = normalizeProfile(profile)
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(PROFILE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota or private-mode failures.
  }
  return next
}

export function resetProfile() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(PROFILE_KEY)
  } catch {
    // Ignore storage errors.
  }
  return { ...DEFAULT_PROFILE }
}

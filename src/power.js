import {
  DEFAULT_PROFILE,
  airDensity,
  drivetrainEfficiency,
  estimateCdA,
  normalizeProfile,
  rollingResistance,
  totalMass,
} from './profile.js'

const GRAVITY = 9.81
const finite = Number.isFinite
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function estimatePowerAtPoint({ speed = 0, grade = 0, accel = 0, alt, temp, profile = DEFAULT_PROFILE }) {
  const v = Math.max(0, Number.isFinite(speed) ? speed : 0)
  if (v < 0.3) return 0
  const p = normalizeProfile(profile)
  const mass = totalMass(p)
  const crr = rollingResistance(p)
  const cda = estimateCdA(p)
  const eta = drivetrainEfficiency(p)
  const rho = airDensity(temp, alt)
  const g = clamp(Number.isFinite(grade) ? grade : 0, -0.25, 0.25)
  const a = clamp(Number.isFinite(accel) ? accel : 0, -3, 3)
  const angle = Math.atan(g)
  const fGravity = mass * GRAVITY * Math.sin(angle)
  const fRolling = mass * GRAVITY * crr * Math.cos(angle)
  const fAero = 0.5 * rho * cda * v * v
  const fAccel = mass * a
  const wheelPower = (fGravity + fRolling + fAero + fAccel) * v
  if (wheelPower <= 0) return 0
  return Math.round(clamp(wheelPower / eta, 0, 1800))
}

function smoothedValues(points) {
  const n = points.length
  const out = new Array(n)
  for (let i = 0; i < n; i++) {
    const p = points[i]
    let lo = i
    let hi = i
    while (lo > 0 && p.t - points[lo - 1].t <= 2 && !points[lo].gap) lo--
    while (hi < n - 1 && points[hi + 1].t - p.t <= 2 && !points[hi + 1].gap) hi++
    const a = points[lo]
    const b = points[hi]
    const dd = b.d - a.d
    const dt = b.t - a.t
    const grade = dd > 1 ? clamp((b.alt - a.alt) / dd, -0.22, 0.22) : 0
    const accel = dt > 0.5 ? clamp((b.v - a.v) / dt, -2.5, 2.5) : 0
    out[i] = { grade, accel }
  }
  return out
}

export function hasRecordedPower(points) {
  const moving = points.filter((p) => p.v > 0.5)
  if (!moving.length) return false
  const withPower = moving.filter((p) => finite(p.power) && p.power >= 0).length
  return withPower >= moving.length * 0.5
}

export function enrichTrackPower(track, profile = DEFAULT_PROFILE) {
  const p = normalizeProfile(profile)
  const points = track.points
  const recorded = hasRecordedPower(points)
  const smooth = smoothedValues(points)
  for (let i = 0; i < points.length; i++) {
    const pt = points[i]
    const est = pt.gap
      ? 0
      : estimatePowerAtPoint({
          speed: pt.v,
          grade: smooth[i].grade,
          accel: smooth[i].accel,
          alt: track.hasAltitude ? pt.alt : undefined,
          temp: pt.temp,
          profile: p,
        })
    pt.estPower = est
    if (!recorded) pt.effectivePower = est
    else pt.effectivePower = finite(pt.power) ? pt.power : est
  }
  track.hasPower = recorded
  track.powerSource = recorded ? 'recorded' : 'estimated'
  track.powerSummary = summarizeTrack(track, p)
  return track.powerSummary
}

export function normalizedPower(points) {
  if (!points.length) return 0
  // Build a simple time-weighted 30-second rolling average using active clock.
  const values = []
  let startIdx = 0
  let sum = 0
  let count = 0
  for (let i = 0; i < points.length; i++) {
    const pt = points[i]
    if (pt.gap) {
      startIdx = i
      sum = 0
      count = 0
      continue
    }
    const w = finite(pt.effectivePower) ? pt.effectivePower : finite(pt.power) ? pt.power : pt.estPower ?? 0
    sum += w
    count++
    while (startIdx < i && pt.active - points[startIdx].active > 30) {
      const old = points[startIdx]
      const ow = finite(old.effectivePower)
        ? old.effectivePower
        : finite(old.power)
          ? old.power
          : old.estPower ?? 0
      sum -= ow
      count--
      startIdx++
    }
    if (count > 0 && pt.active - points[startIdx].active >= 25) {
      values.push(sum / count)
    }
  }
  if (!values.length) {
    const avg =
      points.reduce(
        (acc, pt) =>
          acc + (finite(pt.effectivePower) ? pt.effectivePower : finite(pt.power) ? pt.power : pt.estPower ?? 0),
        0,
      ) / points.length
    return Math.round(avg)
  }
  const mean4 = values.reduce((acc, v) => acc + v ** 4, 0) / values.length
  return Math.round(Math.pow(mean4, 0.25))
}

export function summarizeTrack(track, profile = DEFAULT_PROFILE) {
  const p = normalizeProfile(profile)
  const points = track.points
  let weightedPower = 0
  let movingTime = 0
  let maxPower = 0
  let workJ = 0
  let maxSpeed = 0
  let cadSum = 0
  let cadCount = 0
  let tempSum = 0
  let tempCount = 0

  for (let i = 0; i < points.length; i++) {
    const pt = points[i]
    const prev = points[i - 1]
    const dt = i && !pt.gap ? Math.min(30, Math.max(0, pt.active - prev.active)) : 0
    const power = finite(pt.effectivePower)
      ? pt.effectivePower
      : finite(pt.power)
        ? pt.power
        : pt.estPower ?? 0
    if (power > maxPower) maxPower = power
    if (finite(pt.v) && pt.v > maxSpeed) maxSpeed = pt.v
    if (dt > 0) {
      workJ += power * dt
      weightedPower += power * dt
      movingTime += dt
    }
    if (finite(pt.cadence) && pt.cadence > 0) {
      cadSum += pt.cadence
      cadCount++
    }
    if (finite(pt.temp)) {
      tempSum += pt.temp
      tempCount++
    }
  }

  const avgPower = movingTime > 0 ? Math.round(weightedPower / movingTime) : 0
  const np = normalizedPower(points)
  const avgWkg = p.riderWeightKg > 0 ? avgPower / p.riderWeightKg : 0
  const workKj = Math.round(workJ / 1000)
  // At ~24% gross human cycling efficiency, 1 kJ mechanical work ≈ 1 kcal metabolic energy.
  const estCalories = workKj
  const durationS = track.duration > 0 ? track.duration : movingTime
  const avgSpeed = durationS > 0 ? (track.length / durationS) * 3.6 : 0
  const avgCadence = cadCount > 0 ? Math.round(cadSum / cadCount) : null
  const avgTemp = tempCount > 0 ? Math.round((tempSum / tempCount) * 10) / 10 : null
  const intensityFactor = p.ftpW > 0 ? Math.round((np / p.ftpW) * 100) / 100 : null
  const tss =
    p.ftpW > 0 && durationS > 0
      ? Math.round(((durationS * np * (np / p.ftpW)) / (p.ftpW * 3600)) * 100)
      : null

  return {
    powerSource: track.powerSource ?? (hasRecordedPower(points) ? 'recorded' : 'estimated'),
    avgPower,
    maxPower: Math.round(maxPower),
    normalizedPower: np,
    avgWkg: Math.round(avgWkg * 100) / 100,
    workKj,
    estCalories,
    avgSpeed: Math.round(avgSpeed * 10) / 10,
    maxSpeed: Math.round(maxSpeed * 3.6 * 10) / 10,
    avgCadence,
    avgTemp,
    intensityFactor,
    tss,
    totalMassKg: Math.round(totalMass(p) * 10) / 10,
    cda: Math.round(estimateCdA(p) * 1000) / 1000,
    crr: rollingResistance(p),
  }
}

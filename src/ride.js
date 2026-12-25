export const routes = [
  {
    name: 'Alpine Lake',
    title: 'เลียบทะเลสาบ',
    type: 'lake',
    level: 'ปานกลาง',
    heights: [
      5, 6, 11, 14, 10, 8, 13, 21, 26, 25, 18, 14, 18, 19, 23, 30, 34, 32, 26, 17, 13, 14, 9, 6, 5,
    ],
  },
  {
    name: 'Pine Valley',
    title: 'หุบเขาสน',
    type: 'forest',
    level: 'ง่าย',
    heights: [6, 5, 4, 6, 9, 11, 10, 7, 6, 8, 9, 8, 6],
  },
  {
    name: 'Summit Pass',
    title: 'พิชิตยอดเขา',
    type: 'peak',
    level: 'ยาก',
    heights: [
      6, 10, 15, 23, 30, 36, 37, 34, 40, 48, 55, 59, 58, 62, 69, 74, 78, 87, 93, 92, 87, 86, 92, 99,
      105, 111, 113, 112, 116, 122, 130, 137, 142, 146, 149, 156, 159,
    ],
  },
].map((route) => ({
  ...route,
  length: (route.heights.length - 1) * 100,
  ascent: route.heights.reduce((n, h, i, a) => n + Math.max(0, h - (a[i - 1] ?? h)), 0),
}))

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function elevation(route, distance) {
  const a = route.heights
  const u = clamp(distance / 100, 0, a.length - 1)
  const i = Math.min(a.length - 2, Math.floor(u))
  const t = u - i
  // Monotone cubic interpolation keeps the road grade continuous at crests.
  function slope(k) {
    const left = a[k] - a[k - 1],
      right = a[k + 1] - a[k]
    if (!k) return right
    if (k === a.length - 1) return left
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right)
  }
  return (
    a[i] +
    (a[i + 1] - a[i]) * t * t * (3 - 2 * t) +
    t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
  )
}

export function grade(route, s) {
  if (route.slope) return route.slope(s)
  const a = Math.max(0, s - 0.5),
    b = Math.min(route.length, s + 0.5)
  return (elevation(route, b) - elevation(route, a)) / (b - a)
}

import {
  DEFAULT_PROFILE,
  airDensity,
  drivetrainEfficiency,
  estimateCdA,
  normalizeProfile,
  rollingResistance,
  totalMass,
} from './profile.js'

export function newRide(route, power = 160, profile = DEFAULT_PROFILE) {
  return {
    route,
    distance: 0,
    speed: 0,
    time: 0,
    phase: 0,
    status: 'ready',
    power,
    profile: normalizeProfile(profile),
  }
}

export function advance(ride, seconds, brake = false) {
  if (ride.status !== 'riding') return
  const profile = ride.profile ? normalizeProfile(ride.profile) : DEFAULT_PROFILE
  const mass = totalMass(profile)
  const crr = rollingResistance(profile)
  const cda = estimateCdA(profile)
  const eta = drivetrainEfficiency(profile)
  const tempC = ride.tempC
  while (seconds > 0) {
    const dt = Math.min(seconds, 1 / 60)
    seconds -= dt
    const v = ride.speed
    const g = grade(ride.route, ride.distance)
    const alt = ride.route.heights ? elevation(ride.route, ride.distance) : ride.route.position?.(ride.distance)?.alt
    const rho = airDensity(tempC, alt)
    const drive = brake ? 0 : Math.min(180, (eta * ride.power) / Math.max(v, 1))
    const resistance = (mass * 9.81 * (crr + g)) / Math.hypot(1, g) + 0.5 * rho * cda * v * v
    ride.speed = Math.max(0, v + dt * ((drive - resistance) / mass - (brake ? 3.8 : 0)))
    const ds = ((v + ride.speed) * dt) / 2
    ride.distance += ds
    ride.time += dt
    if (!brake && ride.power) ride.phase += dt * Math.min(ride.speed * 3, 6.7 + ride.power / 80)
    if (ride.distance >= ride.route.length) {
      ride.distance = ride.route.length
      ride.speed = 0
      ride.status = 'finished'
      break
    }
  }
}

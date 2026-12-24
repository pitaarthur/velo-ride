import { metres } from './track.js'
import { clamp } from './ride.js'

// Measure the polyline independently of timer pauses and odometer gaps. Keep
// each source point's time so switching modes follows the same part of a loop.
export function makeCourse(track) {
  const { points, length } = track
  const stations = new Float64Array(points.length)
  for (let i = 1; i < points.length; ++i)
    stations[i] = stations[i - 1] + metres(points[i - 1], points[i])
  const span = stations.at(-1)
  if (!(span > 0)) throw Error('เส้นทางนี้ไม่มีการเปลี่ยนตำแหน่ง GPS')
  for (let i = 0; i < stations.length; i++) stations[i] *= length / span
  stations[stations.length - 1] = length

  const origin = points[0]
  const latScale = (6371000 * Math.PI) / 180
  const lonScale = latScale * Math.cos((origin.lat * Math.PI) / 180)
  const x = (lon) => (lon - origin.lon) * lonScale
  const z = (lat) => (origin.lat - lat) * latScale
  const lon = (u) => origin.lon + u / lonScale
  const lat = (v) => origin.lat - v / latScale

  function interval(s, values, key) {
    let i = 0,
      j = points.length - 1
    const get = (n) => (key ? values[n][key] : values[n])
    while (j - i > 1) {
      const k = (i + j) >> 1
      if (get(k) <= s) i = k
      else j = k
    }
    return [i, clamp((s - get(i)) / (get(j) - get(i) || 1), 0, 1)]
  }
  function distanceAt(activeSeconds) {
    const [i, f] = interval(activeSeconds, points, 'active')
    return stations[i] + (stations[i + 1] - stations[i]) * f
  }
  function position(s) {
    if (s <= 0) return points[0]
    if (s >= length) return points.at(-1)
    const [i, f] = interval(s, stations)
    const a = points[i],
      b = points[i + 1]
    const lerp = (k) => a[k] + (b[k] - a[k]) * f
    // The elapsed-time replay holds a gap at its first point until the last second.
    const t = b.gap && f > 0 ? b.t - 1 + f : lerp('t')
    return {
      lat: lerp('lat'),
      lon: lerp('lon'),
      alt: lerp('alt'),
      active: lerp('active'),
      t,
      d: lerp('d'),
    }
  }
  // GPS elevations are quantized. Use the same smoothed vertical profile
  // for the road mesh, the bicycle's orientation and the force model.
  const samples = new Map()
  function raw(s) {
    if (s < 0 || s > length) {
      const edge = s < 0 ? 0 : length
      const a = position(edge)
      const b = position(clamp(edge + (s < 0 ? 9 : -9), 0, length))
      const dx = x(a.lon) - x(b.lon),
        dz = z(a.lat) - z(b.lat)
      const k = Math.abs(s - edge) / (Math.hypot(dx, dz) || 1)
      return [x(a.lon) + k * dx, a.alt, z(a.lat) + k * dz]
    }
    const p = position(s)
    return [x(p.lon), p.alt, z(p.lat)]
  }
  function smooth(i) {
    if (samples.has(i)) return samples.get(i)
    const v = [0, 0, 0]
    for (let k = -4; k <= 4; k++) {
      const p = raw(i + 3 * k)
      const w = (5 - Math.abs(k)) / 25
      v[0] += p[0] * w
      v[1] += p[1] * w
      v[2] += p[2] * w
    }
    if (samples.size > 12000) samples.delete(samples.keys().next().value)
    samples.set(i, v)
    return v
  }
  function center(s) {
    const i = Math.floor(s),
      a = smooth(i),
      b = smooth(i + 1)
    return a.map((u, j) => u + (b[j] - u) * (s - i))
  }
  function heading(s) {
    const a = center(s - 3),
      b = center(s + 3)
    return Math.atan2(b[0] - a[0], a[2] - b[2])
  }
  function at(s, l = 0, h = 0) {
    const [u, y, v] = center(s)
    const angle = l ? heading(s) : 0
    return [u + l * Math.cos(angle), y + h, v + l * Math.sin(angle)]
  }
  function slope(s) {
    const a = Math.max(0, s - 10),
      b = Math.min(length, s + 10)
    return clamp((center(b)[1] - center(a)[1]) / (b - a), -0.17, 0.17)
  }
  return {
    type: 'gps',
    track,
    length,
    stations,
    distanceAt,
    position,
    at,
    heading,
    slope,
    x,
    z,
    lon,
    lat,
  }
}

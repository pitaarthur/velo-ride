const finite = Number.isFinite
export function metres(a, b) {
  const rad = Math.PI / 180
  const x =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, x)))
}
function valid(p) {
  return (
    finite(p.lat) &&
    Math.abs(p.lat) < 85.05 &&
    finite(p.lon) &&
    Math.abs(p.lon) <= 180 &&
    finite(p.time)
  )
}
export function readGPX(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'gpx')
    throw Error('อ่านไฟล์ GPX ไม่ได้')
  const points = []
  for (const el of doc.getElementsByTagNameNS('*', 'trkpt')) {
    const field = (name) => el.getElementsByTagNameNS('*', name)[0]?.textContent?.trim()
    const num = (name) => (field(name) ? Number(field(name)) : undefined)
    const p = {
      lat: parseFloat(el.getAttribute('lat')),
      lon: parseFloat(el.getAttribute('lon')),
      time: Date.parse(field('time')) / 1000,
      alt: num('ele'),
      hr: num('hr'),
      temp: num('atemp'),
      power: num('power'),
      cadence: num('cad'),
    }
    if (valid(p)) points.push(p)
  }
  return points
}
export async function readFIT(data) {
  const { default: FitParser } = await import('fit-file-parser')
  const fit = await new FitParser({ force: false }).parseAsync(data)
  const points = (fit.records ?? [])
    .map((r) => ({
      lat: r.position_lat,
      lon: r.position_long,
      time: r.timestamp?.getTime() / 1000,
      alt: r.enhanced_altitude ?? r.altitude,
      d: r.distance,
      v: r.enhanced_speed ?? r.speed,
      hr: r.heart_rate,
      temp: r.temperature,
      cadence: r.cadence,
      power: r.power,
    }))
    .filter(valid)
  return { points, session: fit.sessions?.length === 1 ? fit.sessions[0] : undefined }
}

export async function parseFiles(files) {
  if (!files.length || files.length > 2)
    throw Error('เลือก GPX หรือ FIT หนึ่งไฟล์ หรือเลือกทั้งคู่จากกิจกรรมเดียวกัน')
  let fit, gpx
  for (const f of files) {
    if (f.size > 50 * 1024 * 1024) throw Error('รองรับไฟล์ขนาดไม่เกิน 50 MB')
    if (/\.fit$/i.test(f.name) && !fit) {
      try {
        fit = await readFIT(await f.arrayBuffer())
      } catch {
        throw Error('อ่าน FIT ไม่ได้ โปรดตรวจสอบไฟล์หรือลองใช้ GPX')
      }
    } else if (/\.gpx$/i.test(f.name) && !gpx) gpx = readGPX(await f.text())
    else throw Error('เลือกได้อย่างละหนึ่งไฟล์ GPX และ FIT')
  }
  let points = fit?.points ?? gpx
  if (gpx && fit) {
    const byTime = new Map(fit.points.map((p) => [p.time, p]))
    let matches = 0
    points = gpx.map((p) => {
      const r = byTime.get(p.time)
      if (!r || metres(p, r) > 80) return p
      matches++
      // GPX exports may repeat the last heart rate during a sensor dropout.
      return { ...r, lat: p.lat, lon: p.lon, alt: p.alt ?? r.alt, temp: r.temp ?? p.temp }
    })
    if (!matches || matches < Math.max(gpx.length, fit.points.length) * 0.9)
      throw Error('เวลาและพิกัดของสองไฟล์ไม่ตรงกัน ลองเลือกไฟล์เดียว')
  }
  return buildTrack(points, fit?.session, fit && gpx ? 'GPX + FIT' : fit ? 'FIT' : 'GPX')
}

// Preserve the original clock for scrubbing. A second clock compresses the
// long recording gaps and matches the device's timer duration when available.
export function buildTrack(input, session = {}, source = 'GPX') {
  const points = []
  for (const p of input)
    if (valid(p) && (!points.length || p.time > points.at(-1).time)) points.push({ ...p })
  if (points.length < 2) throw Error('ต้องมีอย่างน้อยสองจุดที่มีพิกัด GPS และเวลา')
  const start = points[0].time,
    end = points.at(-1).time
  const firstAlt = points.find((p) => finite(p.alt))?.alt
  let high = 0,
    lo = Infinity,
    ascent = 0,
    base = firstAlt,
    breaks = 0
  const useDeviceDistance = points.every((p, i) => !i || (finite(p.d) && p.d >= (points[i - 1].d ?? 0)))
  const offset = points[0].d ?? 0
  let dist = 0
  for (const [i, p] of points.entries()) {
    const prev = points[i - 1]
    const dt = i ? p.time - prev.time : 0
    const ds = i ? (useDeviceDistance ? p.d - offset - dist : metres(p, prev)) : 0
    dist += ds
    p.d = dist
    p.t = p.time - start
    p.gap = dt > 10
    if (p.gap) breaks++
    p.active = (prev?.active ?? 0) + (p.gap ? 1 : dt)
    if (!finite(p.v)) p.v = i && !p.gap ? ds / dt : 0
    if (!finite(p.alt)) p.alt = prev?.alt ?? firstAlt ?? 0
    lo = Math.min(lo, p.alt)
    if (p.alt > points[high].alt) high = i
    if (Math.abs(p.alt - base) >= 3) {
      ascent += Math.max(0, p.alt - base)
      base = p.alt
    }
  }
  if (!(dist > 0)) throw Error('ไม่พบระยะทางที่ปั่น')
  const active = points.at(-1).active
  const duration =
    session.total_timer_time > 0 && session.total_timer_time <= end - start
      ? session.total_timer_time
      : active
  const length = Math.abs(session.total_distance - dist) < dist * 0.02 ? session.total_distance : dist
  for (const p of points) {
    p.active *= duration / active
    p.d *= length / dist
  }
  if (!finite(input[0]?.v)) points[0].v = points[1].v
  const hasPower = points.some((p) => finite(p.power) && p.power >= 0)
  const hasCadence = points.some((p) => finite(p.cadence) && p.cadence > 0)
  return {
    points,
    start,
    length,
    source,
    high,
    lo,
    hi: points[high].alt,
    hasAltitude: finite(firstAlt),
    hasPower,
    hasCadence,
    duration,
    elapsed: end - start,
    ascent: session.total_ascent ?? ascent,
    breaks,
  }
}

export function sample(track, seconds, skip) {
  const points = track.points,
    key = skip ? 'active' : 't'
  const time = Math.min(skip ? track.duration : track.elapsed, Math.max(seconds, 0))
  let lo = 0,
    hi = points.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (points[mid][key] <= time) lo = mid
    else hi = mid
  }
  const a = points[lo],
    b = points[hi]
  const f = (time - a[key]) / (b[key] - a[key])
  const paused = !skip && b.gap && time < b.t - 1 && time > a.t
  const k = !skip && b.gap ? Math.max(0, 1 + time - b.t) : f
  const lerp = (field) => a[field] + (b[field] - a[field]) * k
  const s = k < 0.5 ? a : b
  return {
    lon: lerp('lon'),
    lat: lerp('lat'),
    alt: lerp('alt'),
    d: lerp('d'),
    v: paused ? 0 : lerp('v'),
    hr: paused ? undefined : s.hr,
    temp: s.temp,
    power: paused ? 0 : s.power,
    estPower: paused ? 0 : s.estPower,
    cadence: paused ? undefined : s.cadence,
    paused,
    index: k === 1 ? hi : lo,
    t: skip ? lerp('t') : time,
    active: skip ? time : lerp('active'),
  }
}

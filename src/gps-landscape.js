import * as T from 'three'
import { Batch, random, horizon } from './landscape.js'
import { clamp } from './ride.js'

// Decode the same Terrarium DEM used on the replay map. Keep a bounded
// neighborhood and invalidate the view even when the rider is paused.
function elevationTiles(course, invalidate) {
  const tiles = new Map()
  const n = 2 ** 11
  const col = (x) => (n * (course.lon(x) + 180)) / 360
  const row = (z) => (n * (1 - Math.asinh(Math.tan((course.lat(z) * Math.PI) / 180)) / Math.PI)) / 2
  let version = 0
  async function fetchTile(x, y, key, entry) {
    try {
      const r = await fetch(
        'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/' +
          ((x + n) % n) +
          '/' +
          y +
          '.png',
        { signal: entry.controller.signal },
      )
      if (!r.ok) throw Error('Missing elevation tile')
      const image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' })
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      image.close()
      const px = context.getImageData(0, 0, 256, 256).data
      entry.heights = Float32Array.from(
        { length: 65536 },
        (_, i) => px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768,
      )
      if (tiles.has(key)) {
        version++
        invalidate()
      }
    } catch (e) {
      if (e.name !== 'AbortError') entry.retry = Date.now() + 30000
    }
  }
  function load(x, z) {
    const cx = col(x),
      cz = row(z)
    for (const [k, t] of tiles) {
      if (Math.abs(t.x + 0.5 - cx) > 1.65 || Math.abs(t.y + 0.5 - cz) > 1.65 || t.retry < Date.now()) {
        t.controller.abort()
        tiles.delete(k)
      }
    }
    for (let i = Math.floor(col(x - 6400)); i <= Math.floor(col(x + 6400)); i++)
      for (let j = Math.floor(row(z - 6400)); j <= Math.floor(row(z + 6400)); j++) {
        const key = i * n + j
        if (tiles.has(key)) continue
        const entry = { controller: new AbortController(), x: i, y: j }
        tiles.set(key, entry)
        fetchTile(i, j, key, entry)
      }
    return version
  }
  function height(x, z) {
    const u = col(x),
      v = row(z),
      i = Math.floor(u),
      j = Math.floor(v)
    const h = tiles.get(i * n + j)?.heights
    if (!h) return null
    const a = clamp((u - i) * 256 - 0.5, 0, 254.999),
      b = clamp((v - j) * 256 - 0.5, 0, 254.999)
    const l = Math.floor(a),
      k = Math.floor(b),
      f = a - l,
      g = b - k,
      index = k * 256 + l
    return (
      (h[index] * (1 - f) + h[index + 1] * f) * (1 - g) +
      (h[index + 256] * (1 - f) + h[index + 257] * f) * g
    )
  }
  return {
    load,
    height,
    dispose() {
      for (const t of tiles.values()) t.controller.abort()
      tiles.clear()
    },
  }
}

// Spatial lookup for grading the verge and keeping scenery clear of bends.
function corridor(course, s) {
  const cells = new Map(),
    at = course.at
  const key = (u, v) => u * 100000 + v
  for (let i = s - 96; i <= s + 410; i += 2) {
    const p = at(i)
    const k = key(Math.floor(p[0] / 20), Math.floor(p[2] / 20))
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(p)
  }
  return (x, z) => {
    const u = Math.floor(x / 20),
      v = Math.floor(z / 20)
    let nearest = Infinity,
      y
    for (let i = u - 1; i <= u + 1; i++)
      for (let j = v - 1; j <= v + 1; j++) {
        const points = cells.get(key(i, j))
        if (points)
          for (const p of points) {
            const d = (x - p[0]) ** 2 + (z - p[2]) ** 2
            if (d < nearest) {
              nearest = d
              y = p[1]
            }
          }
      }
    return [Math.sqrt(nearest), y]
  }
}

function terrain(course, s, dem, near) {
  const [x0, y0, z0] = course.at(s)
  const ref = dem.height(x0, z0)
  const ground = (x, z) => {
    const [d, height] = near(x, z)
    const base = height - 0.28
    if (d < 6) return base
    const delta = ref === null ? 0 : (dem.height(x, z) ?? ref) - ref
    const far = y0 + delta - 1.2
    if (d > 20) return far
    return base + (far - base) * ((d - 6) / 14)
  }
  const g = new Batch()
  const axis = [0]
  for (let r = 2; r < 7000; r += Math.max(2, r * 0.087)) axis.push(r)
  axis.unshift(
    ...axis
      .slice(1)
      .reverse()
      .map((v) => -v),
  )
  const rand = random(897)
  let last
  for (const j of axis) {
    const line = []
    for (let i = 0; i < axis.length; i++) {
      const x = x0 + axis[i],
        z = z0 + j,
        y = ground(x, z)
      const p = [x, y, z]
      if (i && last) {
        const palette =
          y > y0 + 32
            ? ['#367452', '#377754', '#3a7b54']
            : Math.hypot(axis[i], j) > 430
              ? ['#659744', '#749b46', '#69a152']
              : ['#93b94c', '#96bd4c', '#9abe50']
        g.quad(last[i - 1], last[i], p, line[i - 1], palette[Math.floor(rand() * 3)])
      }
      line.push(p)
    }
    last = line
  }
  const mesh = g.mesh()
  mesh.castShadow = false
  return { mesh, ground }
}

function road(course, s) {
  const b = new Batch(),
    at = course.at
  const strip = (i, t, l, r, h, color) =>
    b.quad(at(i, l, h), at(i, r, h), at(t, r, h), at(t, l, h), color)
  for (let i = s - 86; i < s + 390; i++) {
    strip(i, i + 1, -3.63, 3.63, 0, '#505b65')
    for (const side of [-1, 1]) {
      strip(i, i + 1, 3.15 * side, 3.29 * side, 0.018, '#fffbea')
      strip(i, i + 1, 3.63 * side, 4.1 * side, 0, '#c1af91')
      b.quad(
        at(i, 4.1 * side),
        at(i + 1, 4.1 * side),
        at(i + 1, 5 * side, -0.75),
        at(i, 5 * side, -0.75),
        '#9fba54',
      )
    }
    if ((i + 600) % 6 < 3) strip(i, i + 1, -0.07, 0.07, 0.017, '#ffcd21')
    if (i > 0 && i % 24 === 0 && i < course.length - 3) {
      for (const side of [-1, 1]) {
        b.quad(
          at(i + 0.74, -1.55, 0.029),
          at(i, -1.55 + side * 0.69, 0.029),
          at(i + 0.42, -1.55 + side * 0.69, 0.029),
          at(i + 1.16, -1.55, 0.029),
          '#fffadf',
        )
      }
    }
    if (i === Math.floor(course.length)) {
      for (let k = 0; k < 24; k++)
        for (let j = 0; j < 3; j++)
          strip(
            i + j * 0.27,
            i + (j + 1) * 0.27,
            k * 0.27 - 3.24,
            (k + 1) * 0.27 - 3.24,
            0.034,
            (j + k) % 2 ? '#fff' : '#141923',
          )
    }
  }
  const mesh = b.mesh()
  mesh.castShadow = false
  return mesh
}

function tree(b, x, y, z, h, rand) {
  const tones = rand() > 0.5 ? ['#265d36', '#3c803b', '#659c39'] : ['#225c47', '#317852', '#429156']
  b.put('post', [x, y + h * 0.2, z], h * 0.024, h * 0.76, h * 0.024, '#72503c')
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1
    const w = i === 3 ? 0 : h * 0.17
    b.put(
      'stone',
      [x + w * Math.sin(a), y + h * (0.64 + (i === 3 ? 0.21 : rand() * 0.1)), z + w * Math.cos(a)],
      h * 0.25,
      h * 0.26,
      h * 0.22,
      tones[i === 3 ? 2 : i % 2],
      a,
      rand(),
    )
  }
}

function shop(b, p, angle, side, rand) {
  const [x, y, z] = p
  const yaw = -angle + (side === 1 ? Math.PI : 0)
  const box = (dx, dy, dz, w, h, l, c) =>
    b.put(
      'cube',
      [
        x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        y + dy,
        z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
      ],
      w,
      h,
      l,
      c,
      yaw,
    )
  const levels = 2 + Math.floor(rand() * 3),
    height = levels * 3.25
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const color = pick(['#f2d998', '#f5eee1', '#b9d3cc', '#ddd3c8', '#ebc0a4'])
  const paint = pick(['#ac4435', '#367a74', '#ef9a34', '#43698a'])
  box(0, height / 2 - 1, 0, 8, height + 2, 9.7, color)
  box(0, height, 0, 8.4, 0.36, 10, '#ede8dc')
  for (let i = 0; i < levels; i++) {
    for (const k of [-2.35, 0, 2.35]) {
      box(4.02, i * 3.25 + 1.73, k, 0.12, i ? 1.57 : 2.6, 1.76, '#385365')
      box(4.1, i * 3.25 + 1.73, k, 0.07, 1.58, 0.07, '#dadbd2')
    }
    box(4.1, 3.23 * (i + 1), 0, i ? 0.85 : 2.4, i ? 0.16 : 0.4, 9.95, i ? '#fff8ea' : paint)
  }
  box(0, 3.15, 0, 8.5, 0.22, 9.95, paint)
  for (const k of [-4.6, 4.6]) box(5, 1.1, k, 0.21, 4, 0.21, '#f2ede0')
}
function surroundings(course, s, near, ground, features) {
  const b = new Batch(),
    at = course.at
  const { urban, roads } = features
  const crossings = []
  // Nearby street centrelines come from the vector map, with approximate widths.
  for (const line of roads) {
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1],
        p = line[k]
      const dx = p[0] - a[0],
        dz = p[1] - a[1],
        d = Math.hypot(dx, dz)
      if (!d || d > 900) continue
      const pt = (u, w) => {
        const x = a[0] + u * dx + (w * dz) / d,
          z = a[1] + u * dz - (w * dx) / d
        return [x, ground(x, z) + 0.12, z]
      }
      const count = Math.ceil(d / 4)
      for (let n = 0; n < count; n++) {
        const center = pt(n / count, 0)
        // Suppress duplicate segments where GPS and OSM follow the same road.
        if (near(center[0], center[2])[0] < 9) continue
        crossings.push(center)
        b.quad(
          pt(n / count, -2.8),
          pt(n / count, 2.8),
          pt((n + 1) / count, 2.8),
          pt((n + 1) / count, -2.8),
          '#757e81',
        )
      }
    }
  }
  for (let i = s - 50; i < s + 290; i += 2) {
    const rand = random((i + 92137) * 37591)
    const a = course.heading(i)
    for (const side of [-1, 1]) {
      const [x, y, z] = at(i, side * 4.48)
      if (near(x, z)[0] < 3.9) continue
      if (i % 20 === 0) {
        b.put('cube', [x, y + 0.19, z], 0.15, 1.22, 0.15, '#fffcf1', -a)
        b.put('cube', [x, y + 0.56, z], 0.154, 0.24, 0.154, '#20282b', -a)
        b.put('cube', [x, y + 0.59, z], 0.16, 0.065, 0.16, '#ff8428', -a)
      }
      if (urban && i % 30 === 0 && side === 1) {
        b.put('post', [x, y + 3.65, z], 0.093, 8.3, 0.093, '#737f84')
        const p = at(i, side * 3.62, 7.7)
        b.put('cube', p, 2, 0.13, 0.13, '#63747b', -a)
        b.put('cube', at(i, side * 2.78, 7.62), 0.9, 0.21, 0.36, '#ecf0e8', -a)
      }
      if (i % 10 === 0) {
        const p = at(i, side * (urban ? 11 : 8 + rand() * 9))
        if (near(p[0], p[2])[0] < 8 || crossings.some((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 6))
          continue
        if (urban && rand() < 0.83) shop(b, p, a, side, rand)
        else tree(b, p[0], ground(p[0], p[2]), p[2], 4 + rand() * 6, rand)
      }
      if (rand() < (urban ? 0.15 : 0.45)) {
        const p = at(i, side * (5 + rand() * 1.6))
        b.put(
          'stone',
          [p[0], ground(p[0], p[2]), p[2]],
          0.68,
          0.44 + rand() * 0.7,
          0.63,
          rand() > 0.4 ? '#629639' : '#387c45',
          rand(),
        )
      }
      for (let j = 0; j < 5; j++) {
        const p = at(i + rand() * 2, side * (4.25 + rand() * 1.6))
        const h = rand() * 0.35 + 0.16
        const gy = ground(p[0], p[2]) - 0.04
        b.tri(
          [p[0] - 0.1, gy, p[2]],
          [p[0] + 0.1, gy, p[2]],
          [p[0] + rand() * 0.29, gy + h, p[2] + 0.19],
          '#6a9733',
        )
        if (rand() < 0.23)
          b.put(
            'stone',
            [p[0], gy + h, p[2]],
            0.078,
            0.077,
            0.073,
            rand() > 0.5 ? '#ffd22e' : '#fff9c5',
          )
      }
    }
  }
  const [x0, , z0] = at(s)
  // Anchor trees to fixed world cells as scenery streams past the camera.
  for (let i = Math.floor(x0 / 20) - 9; i <= Math.floor(x0 / 20) + 9; i++)
    for (let j = Math.floor(z0 / 20) - 9; j <= Math.floor(z0 / 20) + 9; j++) {
      const rand = random(Math.imul(i, 73856093) ^ Math.imul(j, 19349663))
      const x = (i + rand()) * 20,
        z = (j + rand()) * 20
      if (
        near(x, z)[0] > 18 &&
        !crossings.some((p) => Math.abs(x - p[0]) < 4 && Math.abs(z - p[2]) < 4)
      )
        tree(b, x, ground(x, z), z, 4 + rand() * 9, rand)
    }
  return b.mesh()
}

export function gpsLandscape(scene, course, invalidate) {
  const sky = new T.Group()
  horizon(sky, course)
  sky.scale.setScalar(9)
  scene.add(sky)
  const dem = elevationTiles(course, invalidate)
  let block, revision, features, land, street, props
  function remove(mesh) {
    if (!mesh) return
    scene.remove(mesh)
    mesh.geometry.dispose()
  }
  return {
    at: course.at,
    dispose: dem.dispose,
    update(distance, context) {
      const [x, y, z] = course.at(distance)
      sky.position.set(x, y, z)
      const s = Math.round(distance / 60) * 60
      const version = dem.load(x, z)
      if (block === s && revision === version && features === context) return
      const near = corridor(course, s)
      if (block !== s || version !== revision) {
        remove(land?.mesh)
        land = terrain(course, s, dem, near)
        scene.add(land.mesh)
      }
      if (block !== s) {
        remove(street)
        street = road(course, s)
        scene.add(street)
      }
      remove(props)
      props = surroundings(course, s, near, land.ground, context)
      scene.add(props)
      revision = version
      block = s
      features = context
    },
  }
}

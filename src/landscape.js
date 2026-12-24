import * as T from 'three'
import { clamp, elevation } from './ride.js'

const { sin, cos, PI } = Math
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const shapes = {
  cube: new T.BoxGeometry(),
  stone: new T.DodecahedronGeometry(1, 0),
  round: new T.IcosahedronGeometry(1, 1),
  cone: new T.ConeGeometry(1, 1, 8),
  post: new T.CylinderGeometry(1, 1, 1, 7),
}
const matrix = new T.Matrix4(),
  point = new T.Vector3()
const rgba = new T.Color()
const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const unlit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const hills = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })
const vapor = new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0xadc8e3 })
// Pack static primitives into one mesh per stretch of road.
export class Batch {
  positions = []
  colors = []
  color(c, n) {
    rgba.set(c)
    for (let i = 0; i < n; i++) this.colors.push(rgba.r, rgba.g, rgba.b)
  }
  tri(a, b, c, col) {
    this.positions.push(...a, ...b, ...c)
    this.color(col, 3)
  }
  quad(a, b, c, d, col) {
    this.tri(a, b, d, col)
    this.tri(b, c, d, col)
  }
  put(shape, [x, y, z], w, h, d, col, yaw = 0, roll = 0, pitch = 0) {
    const g = shapes[shape],
      p = g.attributes.position
    matrix.makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'))
    matrix.scale(point.set(w, h, d))
    matrix.setPosition(x, y, z)
    const count = g.index?.count ?? p.count
    for (let i = 0; i < count; i++) {
      point.fromBufferAttribute(p, g.index ? g.index.array[i] : i).applyMatrix4(matrix)
      this.positions.push(point.x, point.y, point.z)
    }
    this.color(col, count)
  }
  mesh(material = lit) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (material.isMeshLambertMaterial) g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = material === lit
    return mesh
  }
}

export function horizon(group, route) {
  const rand = random(178)
  const sky = new T.Mesh(
    new T.SphereGeometry(950, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
      void main(){
        float h=normalize(v).y;
        vec3 c=mix(vec3(.92,.98,1.),vec3(.32,.72,.98),smoothstep(-.03,.32,h));
        c=mix(c,vec3(.08,.43,.85),smoothstep(.25,.85,h));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  group.add(sky)
  const clouds = new Batch()
  for (let i = 0; i < 28; i++) {
    const a = i * 0.23 - 1.3,
      y = 107 + rand() * 135,
      r = 570
    const scale = 0.52 + 0.43 * (1 + sin(i * 5))
    for (let j = -5; j <= 5; j++) {
      const size = (6 - Math.abs(j)) * (rand() * 7 + 1)
      clouds.put(
        'round',
        [r * sin(a) + j * 14 * scale * cos(a), y + size * 0.64, -r * cos(a) + j * 14 * scale * sin(a)],
        (12 + size * 0.66) * scale,
        size * 0.76 + 2,
        19,
        '#f3fbff',
        -a,
      )
    }
  }
  group.add(clouds.mesh(vapor))
  if (route.type === 'gps') return
  for (let layer = 0; layer < 3; layer++) {
    const m = new Batch()
    const count = 170,
      steps = 12
    const colors = [
      ['#668bae', '#a6c5da'],
      ['#557e9b', '#8babbf'],
      ['#387578', '#75a788'],
    ][layer]
    let last
    for (let i = 0; i <= count; i++) {
      const angle = (i / count) * PI * 2 - PI
      const wave = (n, offset) => (1 + cos(n * angle + offset)) / 2
      const peak =
        layer === 0
          ? 0.16 + 0.14 * wave(8, 3) + 0.1 * wave(17, 0) + 0.065 * wave(32, 0.55)
          : layer === 1
            ? 0.1 + 0.1 * wave(9, -2) + 0.085 * wave(17, 1) + 0.025 * wave(36, 3)
            : 0.035 + 0.1 * wave(6, 1) + 0.04 * wave(15, 0.6)
      const ridge = peak + (rand() - 0.5) * 0.055
      const radius = [390, 295, 207][layer]
      const fold = rand() * 0.14
      const line = []
      for (let j = 0; j <= steps; j++) {
        const u = j / steps
        const a = angle + (rand() - 0.5) * 0.025 + sin(angle * 12) * 0.05 * (1 - u)
        const r = radius * (0.77 + 0.23 * u + fold + rand() * 0.05)
        const y = radius * (ridge * u - 0.09 * (1 - u) + (rand() - 0.5) * 0.032) * 0.62
        line.push([r * sin(a), y, -r * cos(a)])
        if (last && j) {
          const color = () => {
            const snowy = layer === 0 && y / radius > 0.128 + rand() * 0.029
            const c = new T.Color(snowy ? '#bae0f4' : colors[0]).lerp(
              new T.Color(snowy ? '#ffffff' : colors[1]),
              clamp(0.55 + (last[j][2] - line[j][2]) * 0.035 + rand() * 0.4, 0, 1),
            )
            return c.lerp(new T.Color('#b5dbe3'), (1 - u) * 0.33)
          }
          m.tri(last[j - 1], line[j - 1], last[j], color())
          m.tri(last[j], line[j - 1], line[j], color())
        }
      }
      last = line
    }
    group.add(m.mesh(hills))
  }
  if (route.type !== 'lake') {
    const valley = new Batch()
    for (let i = 0; i < 225; i++) {
      const a = i * 0.019 - 2
      for (let k = 0; k < 3; k++) {
        const ridge = (t) => {
          const r = 136 - 34 * k
          const y = -5 - 9 * k + sin(t * 7 + k * 2) * 6 + sin(t * 25 + 4 * k) * 1.8
          return [r * sin(t), y, -r * cos(t)]
        }
        const p = ridge(a),
          q = ridge(a + 0.019)
        valley.quad(p, q, [q[0], -145, q[2]], [p[0], -145, p[2]], ['#729d9d', '#5a8c88', '#407870'][k])
        valley.put('cone', p, 0.95, rand() * 4 + 2, 0.95, ['#729d9d', '#5a8c88', '#407870'][k])
      }
    }
    group.add(valley.mesh(hills))
  } else {
    group.add(shoreline(rand))
  }
  const birds = new Batch()
  for (let i = 0; i < 8; i++) {
    const x = -20 + i * 2.2,
      y = 28 + sin(i * 0.74) * 2 + rand() * 3
    for (const side of [-1, 1])
      birds.tri([x, y, -92], [x + side * 0.81, y + rand() * 0.56, -92], [x, y + 0.17, -92], '#315064')
  }
  group.add(birds.mesh(hills))
}

function shoreline(rand) {
  const woods = new Batch()
  for (let i = 0; i < 670; i++) {
    const a = i * 0.0048 - 1.9,
      r = 157 + rand() * 5
    const h = 1 + rand() * 3 + 1.5 * sin(23 * a) + 1.6 * cos(32 * a)
    woods.put(
      'cone',
      [r * sin(a), h * 0.35, -r * cos(a)],
      1.2,
      Math.max(1, h),
      1.2,
      rand() > 0.6 ? '#367674' : '#427f78',
    )
    const bank = (u, y) => [156 * sin(u), y, -156 * cos(u)]
    woods.quad(bank(a, -4), bank(a + 0.0048, -4), bank(a + 0.0048, 0.48), bank(a, 0.48), '#517e6d')
  }
  return woods.mesh(hills)
}

// One metre samples along the centreline. Positive offsets are to the rider's right.
function roadPath(route) {
  let x = 0,
    z = 0
  const points = []
  for (let i = -32; i <= route.length + 320; i++) {
    let a = 0.39 * sin((i - 3) / 16) + 0.15 * sin(i / 35)
    if (route.type === 'forest') a = -a * 0.8
    if (route.type === 'peak') a = 1.28 * a
    points.push({ x, z, a })
    x += sin(a)
    z -= cos(a)
  }
  return (s, offset = 0, h = 0) => {
    const i = Math.floor(s),
      t = s - i
    const p = points[i + 32],
      q = points[i + 33]
    const a = p.a + t * (q.a - p.a)
    const l = clamp(offset, -16, 16)
    return [
      p.x + (q.x - p.x) * t + cos(a) * l + offset - l,
      elevation(route, s) + h,
      p.z + (q.z - p.z) * t + sin(a) * l,
    ]
  }
}

function pine(b, [x, y, z], size, rand) {
  const tint = rand()
  const shades =
    tint < 0.35
      ? ['#154f47', '#226750', '#318454']
      : tint < 0.7
        ? ['#1d5941', '#347848', '#539337']
        : ['#154943', '#19645a', '#307b62']
  b.put('post', [x, y + size * 0.18, z], size * 0.034, size * 0.55, size * 0.034, '#62452d')
  for (let i = 0; i < 3; i++)
    b.put(
      'cone',
      [x, y + size * (0.41 + i * 0.193), z],
      size * (0.221 - i * 0.039),
      size * (0.52 - i * 0.04),
      size * (0.22 - i * 0.039),
      shades[i],
      rand(),
    )
}

function cottage(b, [x, y, z], a = 0) {
  const box = (u, v, w, l, h, d, col, r = 0) =>
    b.put('cube', [x + u * cos(a) + w * sin(a), y + v, z - u * sin(a) + w * cos(a)], l, h, d, col, a, r)
  box(0, 0.8, 0, 5, 4.5, 7, '#fff0c2')
  box(0, 3.2, 0, 4.95, 1.65, 6.95, '#995034')
  for (const i of [-1, 1]) {
    box(i * 1.48, 4.5, 0, 3.75, 0.28, 8, '#ac3d24', -i * 0.56)
    for (const j of [-2, 0, 2]) box(i * 2.51, 2.25, j, 0.05, 1.2, 0.95, '#314350')
    box(i * 1.43, 2, 3.51, 0.87, 1, 0.04, '#3d4c54')
  }
  box(0, 1.18, 3.52, 1.1, 2.4, 0.04, '#543322')
  box(1.5, 5.1, -2, 0.65, 2, 0.65, '#a47660')
}

function water(scene, at, route) {
  const rand = random(132)
  const b = new Batch()
  b.quad(
    [-800, 0, 400],
    [800, 0, 400],
    [800, 0, -route.length - 400],
    [-800, 0, -route.length - 400],
    '#30bdd2',
  )
  for (let s = 0; s < route.length + 200; s += 2) {
    for (let i = 0; i < 6; i++) {
      const [x, , z] = at(s, -12 - rand() * 145)
      const w = rand() * 5 + 0.2
      b.tri(
        [x, 0.03, z],
        [x + w, 0.03, z],
        [x + w * 0.42, 0.03, z - 0.35],
        rand() < 0.3 ? '#8fe6ec' : '#49ccdb',
      )
    }
  }
  const sea = b.mesh(unlit)
  scene.add(sea)
  const boats = new Batch()
  for (let s = 36; s < route.length + 120; s += 72) {
    const [x, , z] = at(s, -28 - rand() * 33)
    boats.put('cube', [x, 0.23, z], 4, 0.55, 1.45, '#ece3d6')
    boats.put('post', [x, 3, z], 0.045, 6, 0.045, '#594332')
    boats.tri([x, 6, z], [x, 0.8, z], [x + 2.6, 0.8, z], '#fffcec')
    boats.tri([x - 0.15, 5, z], [x - 0.15, 0.83, z], [x - 1.8, 0.83, z], '#ff694b')
  }
  scene.add(boats.mesh())
}

function stretch(start, route, at) {
  const rand = random(878 + start * 321)
  const b = new Batch()
  const forest = route.type === 'forest',
    peak = route.type === 'peak'
  const ground = (s, l) => {
    const d = Math.max(0, Math.abs(l) - 4)
    if (l < 0 && !forest) return at(s, l, -d * (peak ? 1.05 : 0.72))
    return at(s, l, d * (0.38 + 0.16 * sin(s * 0.09) + 0.17 * cos(s * 0.045 + d * 0.14)))
  }
  const grass = peak ? ['#b3be55', '#babe51', '#99b74c'] : ['#90be44', '#a3c943', '#8abb39']
  const pick = (a) => a[Math.floor(rand() * a.length)]
  function strip(s, t, left, right, h, col) {
    b.quad(at(s, left, h), at(s, right, h), at(t, right, h), at(t, left, h), col)
  }
  for (let s = start; s < start + 64; s++) {
    strip(s, s + 1, -3.52, 3.52, 0, '#525c67')
    for (const side of [-1, 1]) {
      strip(s, s + 1, 3.08 * side, 3.21 * side, 0.011, '#fff9e6')
      strip(s, s + 1, 3.52 * side, 4 * side, 0, '#c5b695')
    }
    if ((s + 8) % 6 < 3 && s >= -8) strip(s, s + 1, -0.067, 0.067, 0.013, '#ffd255')
    if (s % 2) continue
    for (const side of [-1, 1]) {
      let prev = side * 4
      for (let width of [5, 7, 10, 14, 20, 29, 44, 70, 110, 175]) {
        const l = width * side
        const c = side === -1 && !forest && width > 7 ? (peak ? '#638b57' : '#8e8a72') : pick(grass)
        b.quad(ground(s, prev), ground(s, l), ground(s + 2, l), ground(s + 2, prev), c)
        prev = l
      }
      if (side === -1 && !forest) {
        const [x, y, z] = at(s, -3.91)
        b.put('cube', [x, y + 0.47, z], 0.16, 1.12, 0.16, '#72513b')
        for (const h of [0.47, 0.89]) {
          const [u, v, w] = at(s + 2, -3.91)
          const r = Math.hypot(x - u, y - v, z - w)
          b.put(
            'cube',
            [(x + u) / 2, (y + v) / 2 + h, (z + w) / 2],
            0.125,
            0.14,
            r + 0.12,
            '#ad7948',
            Math.atan2(x - u, z - w),
            0,
            Math.asin((v - y) / r),
          )
        }
      }
      if (side > 0 || forest) {
        for (let i = 0; i < 3; i++) {
          const d = 6 + rand() ** 1.3 * 49
          if ((d < 12 && s < 13 && s >= 0) || (s % 94 > 20 && s % 94 < 38 && d < 21)) continue
          pine(b, ground(s + rand() * 2, d * side), 3 + rand() * 9, rand)
        }
        if (s % 94 === 30 && side === 1) cottage(b, ground(s, 12), -0.75)
      } else if (peak) {
        pine(b, ground(s, -7 - rand() * 12), 6 + rand() * 8, rand)
      } else if (s % 72 === 48) pine(b, ground(s, -6), 4 + rand() * 3, rand)
      if (rand() < 0.65) {
        const r = 0.17 + rand() ** 2 * 1.8
        b.put(
          'stone',
          ground(s, side * (4.8 + r + rand() * 3)),
          r * 1.3,
          r,
          r,
          pick(['#858480', '#b8ad90', '#a99d86']),
          rand(),
          rand(),
        )
      }
      for (let i = 0; i < 11; i++) {
        const [x, y, z] = ground(s + rand() * 2, side * (4.15 + rand() * 3.2))
        const h = 0.09 + rand() * 0.32
        for (const sign of [-1, 1])
          b.tri(
            [x - 0.057, y, z],
            [x + 0.057, y, z],
            [x + sign * h * 0.53, y + h, z - 0.05],
            pick(['#6fa427', '#568b25', '#c5da50']),
          )
        if (rand() < 0.44)
          b.put(
            'stone',
            [x, y + h * 0.9, z],
            0.071,
            0.064,
            0.071,
            pick(['#ffed81', '#fffef0', '#ffad13', '#fe7740']),
          )
      }
    }
    if (s % 12 === 0) {
      const [x, y, z] = at(s, 3.68)
      b.put('cube', [x, y + 0.42, z], 0.135, 0.88, 0.135, '#fffbed')
      b.put('cube', [x, y + 0.69, z], 0.14, 0.23, 0.14, '#2a3742')
      b.put('cube', [x, y + 0.71, z + 0.075], 0.105, 0.074, 0.018, '#ff6419')
    }
    if ((s - 10) % 100 === 0) {
      const [x, y, z] = at(s, 4.15)
      b.put('post', [x, y + 1.12, z - 0.064], 0.046, 2.4, 0.046, '#808990')
      for (const [dz, w, col] of [
        [0, 0.95, '#26333e'],
        [0.022, 0.86, '#ffc319'],
      ])
        b.put('cube', [x, y + 2.12, z + dz], w, w, 0.034, col, 0, 0.7854)
      const dir = at(s + 30)[0] - 2 * at(s + 15)[0] + at(s)[0] > 0 ? 1 : -1
      const p = (u, v) => [x + u * dir, y + 2.12 + v, z + 0.051]
      b.quad(p(-0.16, -0.3), p(-0.04, -0.3), p(-0.04, 0.086), p(-0.16, 0.086), '#1d2933')
      b.quad(p(-0.16, 0.03), p(0.12, 0.03), p(0.12, 0.15), p(-0.16, 0.15), '#1d2933')
      b.tri(p(0.08, 0.26), p(0.31, 0.09), p(0.08, -0.08), '#1d2933')
    }
    if (s === route.length) {
      for (let i = 0; i < 24; i++)
        for (let j = 0; j < 3; j++)
          strip(
            s + j * 0.27,
            s + (j + 1) * 0.27,
            i * 0.27 - 3.24,
            (i + 1) * 0.27 - 3.24,
            0.025,
            (i + j) % 2 ? '#fff' : '#121726',
          )
    }
  }
  return b.mesh()
}

export function landscape(scene, route) {
  const at = roadPath(route)
  const far = new T.Group()
  horizon(far, route)
  scene.add(far)
  if (route.type === 'lake') water(scene, at, route)
  const chunks = new Map()
  return {
    at,
    update(distance) {
      const [x, y, z] = at(distance)
      far.position.set(x, route.type === 'peak' ? y * 0.85 : 0, z)
      const start = Math.floor((distance - 12) / 64) * 64
      for (let s = Math.max(-32, start - 32); s <= distance + 206; s += 64) {
        if (chunks.has(s)) continue
        const mesh = stretch(s, route, at)
        scene.add(mesh)
        chunks.set(s, mesh)
      }
      for (const [s, mesh] of chunks)
        if (s + 64 < distance - 45 || s > distance + 265) {
          scene.remove(mesh)
          mesh.geometry.dispose()
          chunks.delete(s)
        }
    },
  }
}

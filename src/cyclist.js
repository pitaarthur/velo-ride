import * as T from 'three'

const ink = '#151d2a',
  black = '#0c121c',
  gold = '#ffce00',
  white = '#fffdf3',
  flesh = '#c7794f'
const up = new T.Vector3(0, 1, 0)
const V = (...p) => new T.Vector3(...p)
const materials = new Map()
function build(parent, geo, c, p) {
  let mat = materials.get(c)
  if (!mat) {
    mat = new T.MeshStandardMaterial({ color: c, roughness: 0.68, flatShading: true })
    materials.set(c, mat)
  }
  const obj = new T.Mesh(geo, mat)
  obj.position.set(...p)
  obj.castShadow = true
  parent.add(obj)
  return obj
}
function ball(parent, c, p, x, y, z, angle = 0) {
  const obj = build(parent, new T.SphereGeometry(1, 16, 12), c, p)
  obj.scale.set(x, y, z)
  obj.rotation.x = angle
  return obj
}
function group(parent, p) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(...p)
  return g
}
function positionTube(obj, a, b) {
  const delta = V(...b).sub(V(...a))
  obj.position.set(...a).addScaledVector(delta, 0.5)
  obj.scale.y = delta.length()
  obj.quaternion.setFromUnitVectors(up, delta.normalize())
}
function tube(parent, c, a, b, r, t = r) {
  const obj = build(parent, new T.CylinderGeometry(t, r, 1, 12), c, a)
  positionTube(obj, a, b)
  return obj
}
function wheel(root, z) {
  const rim = group(root, [0, 0.344, z])
  for (const [r, w, c] of [
    [0.326, 0.018, black],
    [0.307, 0.013, '#39414d'],
    [0.317, 0.003, '#daa754'],
  ]) {
    const ring = build(rim, new T.TorusGeometry(r, w, 8, 52), c, [0, 0, 0])
    ring.rotation.y = Math.PI / 2
  }
  tube(rim, '#9babb5', [-0.069, 0, 0], [0.069, 0, 0], 0.026)
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10
    tube(
      rim,
      '#596678',
      [i % 2 ? 0.027 : -0.027, 0, 0],
      [0, 0.305 * Math.sin(a), 0.305 * Math.cos(a)],
      0.0019,
    )
  }
  return rim
}

// Cross sections give the jersey a tapered waist and rounded shoulders.
function jersey(parent) {
  const rows = [
    [0, 0.133, 0.104, ink],
    [0.068, 0.144, 0.122, ink],
    [0.085, 0.147, 0.123, gold],
    [0.14, 0.149, 0.129, gold],
    [0.23, 0.144, 0.128, gold],
    [0.33, 0.158, 0.132, gold],
    [0.43, 0.192, 0.145, gold],
    [0.467, 0.203, 0.145, gold],
    [0.52, 0.203, 0.137, gold],
    [0.575, 0.177, 0.11, gold],
    [0.615, 0.086, 0.076, ink],
    [0.64, 0.077, 0.07, ink],
  ]
  for (let i = 1; i < rows.length; i++) {
    const coords = []
    for (let j = 0; j < 20; j++) {
      const p = (k, n) => {
        const [y, x, z] = rows[k],
          a = (n * Math.PI) / 10
        return [x * Math.sin(a), y, z * Math.cos(a)]
      }
      coords.push(
        ...p(i - 1, j),
        ...p(i - 1, j + 1),
        ...p(i, j),
        ...p(i, j),
        ...p(i - 1, j + 1),
        ...p(i, j + 1),
      )
    }
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geom.computeVertexNormals()
    build(parent, geom, rows[i][3], [0, 0, 0])
  }
  // Back pockets and team insignia
  for (let i = -1; i <= 1; i++) {
    const pocket = group(parent, [i * 0.08, 0.17, i ? 0.097 : 0.125])
    pocket.rotation.y = i * 0.52
    build(pocket, new T.BoxGeometry(0.078, 0.112, 0.012), '#f6bb00', [0, 0, 0])
    build(pocket, new T.BoxGeometry(0.078, 0.009, 0.015), '#fff0a4', [0, 0.056, 0])
  }
  for (let i = -1; i <= 1; i++) {
    const stripe = build(parent, new T.BoxGeometry(0.028, 0.095, 0.01), ink, [
      i * 0.043,
      0.406,
      0.144 - Math.abs(i) * 0.004,
    ])
    stripe.rotation.z = -0.43
  }
}

function bicycle(root) {
  const rear = [0, 0.344, 0.5],
    head = [0, 0.82, -0.406],
    crown = [0, 0.65, -0.45]
  const seat = [0, 0.811, 0.192],
    bb = [0, 0.288, 0.073]
  tube(root, ink, bb, [0, 0.99, 0.243], 0.022)
  tube(root, gold, bb, seat, 0.036, 0.029)
  tube(root, gold, seat, head, 0.021, 0.029)
  tube(root, gold, bb, crown, 0.035, 0.044)
  tube(root, ink, head, crown, 0.031)
  tube(root, ink, head, [0, 0.89, -0.505], 0.019)
  tube(root, black, [-0.208, 0.89, -0.505], [0.208, 0.89, -0.505], 0.017)
  ball(root, black, [0, 0.97, 0.193], 0.092, 0.032, 0.135)
  for (const i of [-1, 1]) {
    const axle = [i * 0.059, 0.344, 0.5]
    tube(root, gold, bb, axle, 0.015, 0.011)
    tube(root, ink, seat, axle, 0.012, 0.008)
    tube(root, ink, crown, [i * 0.053, 0.344, -0.51], 0.023, 0.013)
    tube(root, black, [i * 0.204, 0.89, -0.505], [i * 0.209, 0.908, -0.62], 0.018)
    const hook = build(root, new T.TorusGeometry(0.077, 0.016, 8, 16, Math.PI), ink, [
      i * 0.21,
      0.823,
      -0.59,
    ])
    hook.rotation.y = Math.PI / 2
    hook.rotation.z = -Math.PI / 2
    tube(root, '#68707b', [0.068, 0.344 + i * 0.047, 0.5], [0.068, 0.288 + i * 0.104, 0.073], 0.003)
  }
  tube(root, '#364452', [0.052, 0.288, 0.073], [0.066, 0.288, 0.073], 0.103)
  tube(root, '#697789', [0.045, ...rear.slice(1)], [0.08, ...rear.slice(1)], 0.052, 0.035)
  tube(root, ink, [0.067, 0.344, 0.49], [0.076, 0.212, 0.54], 0.012)
  ball(root, '#ff3421', [0, 0.889, 0.245], 0.026, 0.041, 0.016)
  return [wheel(root, 0.5), wheel(root, -0.51)]
}

function leg(root, side) {
  const hip = [side * 0.091, 1.035, 0.191]
  const crank = tube(root, ink, [0, 0, 0], [0, 1, 0], 0.015)
  const upper = tube(root, ink, hip, [0, 0, 0], 0.091, 0.068)
  const seam = tube(root, '#373e48', hip, [0, 0, 0], 0.069, 0.067)
  const thigh = tube(root, flesh, hip, [0, 0, 0], 0.066, 0.049)
  const kneeCap = ball(root, flesh, hip, 0.05, 0.053, 0.049)
  const calf = tube(root, flesh, hip, [0, 0, 0], 0.049, 0.054)
  const shin = tube(root, flesh, hip, [0, 0, 0], 0.054, 0.034)
  const sock = tube(root, white, hip, [0, 0, 0], 0.042, 0.032)
  const band = tube(root, ink, hip, [0, 0, 0], 0.043)
  const shoe = group(root, hip)
  ball(shoe, white, [0, 0.031, 0], 0.05, 0.05, 0.119)
  ball(shoe, black, [0, -0.002, 0], 0.052, 0.016, 0.12)
  ball(shoe, '#969eab', [0, 0.04, 0.096], 0.034, 0.028, 0.023)
  const lerp = (a, b, t) =>
    V(...a)
      .lerp(V(...b), t)
      .toArray()
  return (a) => {
    a += side < 0 ? Math.PI : 0
    const pedal = [side * 0.116, 0.288 + 0.17 * Math.cos(a), 0.073 - 0.17 * Math.sin(a)]
    positionTube(crank, [side * 0.082, 0.288, 0.073], [side * 0.082, ...pedal.slice(1)])
    shoe.position.set(pedal[0], pedal[1] + 0.018, pedal[2] + 0.046)
    shoe.rotation.x = -0.09 - 0.15 * Math.sin(a)
    const ankle = [pedal[0], pedal[1] + 0.106, pedal[2] + 0.112]
    // Intersect the thigh and shin arcs, choosing the forward knee.
    const dy = ankle[1] - hip[1],
      dz = ankle[2] - hip[2]
    const d = Math.hypot(dy, dz)
    const bend = Math.sqrt(Math.max(0, 0.427 ** 2 - (d * d) / 4))
    const knee = [side * 0.117, hip[1] + dy / 2 - (bend * dz) / d, hip[2] + dz / 2 + (bend * dy) / d]
    positionTube(upper, hip, lerp(hip, knee, 0.74))
    positionTube(seam, lerp(hip, knee, 0.74), lerp(hip, knee, 0.793))
    positionTube(thigh, lerp(hip, knee, 0.79), knee)
    kneeCap.position.set(...knee)
    positionTube(calf, knee, lerp(knee, ankle, 0.39))
    positionTube(shin, lerp(knee, ankle, 0.39), lerp(knee, ankle, 0.68))
    positionTube(sock, lerp(knee, ankle, 0.62), ankle)
    positionTube(band, lerp(knee, ankle, 0.65), lerp(knee, ankle, 0.69))
  }
}

export function cyclist(scene) {
  const root = group(scene, [0, 0, 0]),
    wheels = bicycle(root)
  const rider = group(root, [0, 0, 0])
  const legs = [leg(rider, -1), leg(rider, 1)]
  ball(rider, ink, [0, 1.042, 0.193], 0.167, 0.116, 0.141, -0.53)
  const body = group(rider, [0, 1.048, 0.17])
  body.rotation.x = -0.884
  jersey(body)
  for (const i of [-1, 1]) {
    const shoulder = [i * 0.182, 1.376, -0.238],
      elbow = [i * 0.264, 1.138, -0.325]
    const end = [i * 0.24, 1.22, -0.297],
      hand = [i * 0.21, 0.935, -0.598]
    ball(rider, gold, shoulder, 0.079, 0.072, 0.079)
    tube(rider, gold, shoulder, end, 0.078, 0.06)
    tube(rider, ink, end, [i * 0.246, 1.195, -0.306], 0.061, 0.058)
    tube(rider, flesh, [i * 0.246, 1.195, -0.306], elbow, 0.056, 0.042)
    ball(rider, flesh, elbow, 0.043, 0.045, 0.044)
    tube(rider, flesh, elbow, hand, 0.046, 0.029)
    ball(rider, ink, hand, 0.044, 0.044, 0.064, 0.5)
  }
  tube(rider, flesh, [0, 1.412, -0.28], [0, 1.525, -0.38], 0.072)
  const head = group(rider, [0, 1.536, -0.404])
  head.rotation.x = -0.3
  ball(head, flesh, [0, 0, -0.013], 0.095, 0.122, 0.106)
  ball(head, '#422e26', [0, 0.016, 0.028], 0.098, 0.103, 0.09)
  ball(head, ink, [0, 0.066, 0.012], 0.123, 0.102, 0.154)
  ball(head, gold, [0, 0.081, 0.01], 0.126, 0.104, 0.156)
  for (const i of [-2, -1, 0, 1, 2]) {
    const vent = ball(head, ink, [i * 0.037, 0.117 - i * i * 0.009, 0.052], 0.012, 0.063, 0.105, -0.26)
    vent.rotation.z = -i * 0.29
    if (i) ball(head, black, [i * 0.042, 0.087, 0.149 - i * i * 0.009], 0.014, 0.023, 0.014)
  }
  for (const i of [-1, 1]) {
    ball(head, flesh, [i * 0.096, 0, 0], 0.015, 0.029, 0.017)
    tube(head, ink, [i * 0.097, 0.05, 0.06], [i * 0.08, -0.078, -0.04], 0.007)
  }
  return {
    root,
    animate(distance, phase) {
      for (const w of wheels) w.rotation.x = -distance / 0.344
      for (const update of legs) update(phase)
      body.rotation.z = 0.033 * Math.sin(phase)
      head.position.x = 0.016 * Math.sin(phase)
    },
  }
}

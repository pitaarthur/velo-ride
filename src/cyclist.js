import * as T from 'three'
import { BIKE_TYPES, DEFAULT_PROFILE, POSITIONS, normalizeProfile } from './profile.js'

const black = '#0f141c'
const ink = '#151d2a'
const darkMetal = '#26303c'
const silver = '#9babb5'
const up = new T.Vector3(0, 1, 0)
const V = (...p) => new T.Vector3(...p)

function makeMat(color, opts = {}) {
  return new T.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.05,
    flatShading: opts.flatShading ?? true,
  })
}

function build(parent, geo, mat, p) {
  const obj = new T.Mesh(geo, mat)
  obj.position.set(...p)
  obj.castShadow = true
  parent.add(obj)
  return obj
}

function ball(parent, mat, p, x, y, z, angle = 0) {
  const obj = build(parent, new T.SphereGeometry(1, 16, 12), mat, p)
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

function tube(parent, mat, a, b, r, t = r) {
  const obj = build(parent, new T.CylinderGeometry(t, r, 1, 12), mat, a)
  positionTube(obj, a, b)
  return obj
}

// Procedural gradient texture matching the SPPC teal/mist-grey/charcoal aero jersey.
function createJerseyTexture(profile) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height)
  grad.addColorStop(0, profile.jerseyTopColor)
  grad.addColorStop(0.24, profile.jerseyTopColor)
  grad.addColorStop(0.42, profile.jerseyColor)
  grad.addColorStop(0.84, profile.jerseyColor)
  grad.addColorStop(1, profile.jerseyHemColor)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  if (profile.jerseyText) {
    ctx.fillStyle = '#f8fafc'
    ctx.font = 'italic 800 34px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // Front chest (centered near x = 256) and subtle back mark (near edges).
    ctx.fillText(profile.jerseyText, 256, 118)
    ctx.font = 'italic 700 22px Inter, sans-serif'
    ctx.fillText(profile.jerseyText, 12, 118)
    ctx.fillText(profile.jerseyText, 500, 118)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createPalette(profile) {
  const jerseyTex = createJerseyTexture(profile)
  return {
    frame: makeMat(profile.frameColor, { roughness: 0.36, metalness: 0.14 }),
    dark: makeMat(ink, { roughness: 0.58, metalness: 0.08 }),
    black: makeMat(black, { roughness: 0.72 }),
    rim: makeMat('#181f28', { roughness: 0.38, metalness: 0.25 }),
    tire: makeMat('#151920', { roughness: 0.88 }),
    tireWall: makeMat(profile.tireWall === 'tan' ? '#a67449' : '#252b34', { roughness: 0.82 }),
    rotor: makeMat('#b8c3cc', { roughness: 0.32, metalness: 0.72 }),
    hub: makeMat(silver, { roughness: 0.35, metalness: 0.5 }),
    spoke: makeMat('#596678', { roughness: 0.45, metalness: 0.35 }),
    metal: makeMat(darkMetal, { roughness: 0.4, metalness: 0.45 }),
    tailLight: makeMat('#ff3421', { roughness: 0.35 }),
    jersey: new T.MeshStandardMaterial({
      color: jerseyTex ? '#ffffff' : profile.jerseyColor,
      map: jerseyTex,
      roughness: 0.68,
      flatShading: true,
    }),
    jerseySolid: makeMat(profile.jerseyColor, { roughness: 0.68 }),
    jerseyTop: makeMat(profile.jerseyTopColor, { roughness: 0.68 }),
    jerseyHem: makeMat(profile.jerseyHemColor, { roughness: 0.72 }),
    sleeveLower: makeMat(profile.sleeve === 'long' ? profile.jerseyColor : profile.skinColor, { roughness: 0.68 }),
    sleeveCuff: makeMat(profile.sleeve === 'long' ? profile.jerseyTopColor : profile.skinColor, { roughness: 0.68 }),
    shorts: makeMat(profile.shortsColor, { roughness: 0.76 }),
    helmet: makeMat(profile.helmetColor, { roughness: 0.34, metalness: 0.08 }),
    socks: makeMat(profile.socksColor, { roughness: 0.72 }),
    shoes: makeMat(profile.shoesColor, { roughness: 0.42 }),
    skin: makeMat(profile.skinColor, { roughness: 0.65 }),
    hair: makeMat('#181a1f', { roughness: 0.85 }),
    accent: makeMat('#d7e0e6', { roughness: 0.5 }),
    pocket: makeMat(profile.jerseyColor, { roughness: 0.72 }),
    pocketTrim: makeMat('#e5edf2', { roughness: 0.55 }),
    shoeSole: makeMat('#12161c', { roughness: 0.75 }),
    shoeToe: makeMat('#cbd5dc', { roughness: 0.45 }),
  }
}

function wheel(root, z, mats) {
  const rim = group(root, [0, 0.344, z])
  const tire = build(rim, new T.TorusGeometry(0.326, 0.018, 8, 52), mats.tire, [0, 0, 0])
  tire.rotation.y = Math.PI / 2
  // Deep-section aero carbon rim ring
  const deepRim = build(rim, new T.TorusGeometry(0.296, 0.019, 8, 52), mats.rim, [0, 0, 0])
  deepRim.rotation.y = Math.PI / 2
  deepRim.scale.set(0.68, 1, 1)
  // Tan-wall / black sidewall ring
  const wall = build(rim, new T.TorusGeometry(0.315, 0.005, 8, 52), mats.tireWall, [0, 0, 0])
  wall.rotation.y = Math.PI / 2
  // Hub & disc brake rotor
  tube(rim, mats.hub, [-0.069, 0, 0], [0.069, 0, 0], 0.024)
  const rotor = build(rim, new T.CylinderGeometry(0.08, 0.08, 0.003, 24), mats.rotor, [-0.056, 0, 0])
  rotor.rotation.z = Math.PI / 2
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10
    tube(
      rim,
      mats.spoke,
      [i % 2 ? 0.027 : -0.027, 0, 0],
      [0, 0.292 * Math.sin(a), 0.292 * Math.cos(a)],
      0.0018,
    )
  }
  return { rim, tire, deepRim, wall }
}

function jersey(parent, mats) {
  const rows = [
    [0, 0.133, 0.104],
    [0.068, 0.144, 0.122],
    [0.085, 0.147, 0.123],
    [0.14, 0.149, 0.129],
    [0.23, 0.144, 0.128],
    [0.33, 0.158, 0.132],
    [0.43, 0.192, 0.145],
    [0.467, 0.203, 0.145],
    [0.52, 0.203, 0.137],
    [0.575, 0.177, 0.11],
    [0.615, 0.086, 0.076],
    [0.64, 0.077, 0.07],
  ]
  const coords = []
  const uvs = []
  for (let i = 1; i < rows.length; i++) {
    const v0 = (i - 1) / (rows.length - 1)
    const v1 = i / (rows.length - 1)
    for (let j = 0; j < 20; j++) {
      const p = (k, n) => {
        const [y, x, z] = rows[k]
        const a = (n * Math.PI) / 10
        return [x * Math.sin(a), y, z * Math.cos(a)]
      }
      const u0 = j / 20
      const u1 = (j + 1) / 20
      coords.push(
        ...p(i - 1, j),
        ...p(i - 1, j + 1),
        ...p(i, j),
        ...p(i, j),
        ...p(i - 1, j + 1),
        ...p(i, j + 1),
      )
      uvs.push(u0, v0, u1, v0, u0, v1, u0, v1, u1, v0, u1, v1)
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geom.computeVertexNormals()
  build(parent, geom, mats.jersey, [0, 0, 0])

  // Subtle collar band
  tube(parent, mats.jerseyHem, [0, 0.612, 0], [0, 0.642, 0], 0.082, 0.076)
  // Back pockets
  for (let i = -1; i <= 1; i++) {
    const pocket = group(parent, [i * 0.08, 0.17, i ? 0.097 : 0.125])
    pocket.rotation.y = i * 0.52
    build(pocket, new T.BoxGeometry(0.078, 0.112, 0.012), mats.pocket, [0, 0, 0])
    build(pocket, new T.BoxGeometry(0.078, 0.009, 0.015), mats.pocketTrim, [0, 0.056, 0])
  }
}

function bicycle(root, mats) {
  const rear = [0, 0.344, 0.5]
  const head = [0, 0.82, -0.406]
  const crown = [0, 0.65, -0.45]
  const seat = [0, 0.811, 0.192]
  const bb = [0, 0.288, 0.073]

  const seatStays = []
  tube(root, mats.dark, bb, [0, 0.99, 0.243], 0.022)
  tube(root, mats.frame, bb, seat, 0.036, 0.029)
  tube(root, mats.frame, seat, head, 0.021, 0.029)
  tube(root, mats.frame, bb, crown, 0.038, 0.046)
  tube(root, mats.frame, head, crown, 0.032)
  tube(root, mats.black, head, [0, 0.89, -0.505], 0.019)
  tube(root, mats.black, [-0.208, 0.89, -0.505], [0.208, 0.89, -0.505], 0.017)
  ball(root, mats.black, [0, 0.97, 0.193], 0.092, 0.032, 0.135)

  for (const i of [-1, 1]) {
    const axle = [i * 0.059, 0.344, 0.5]
    tube(root, mats.frame, bb, axle, 0.016, 0.011)
    // Seatstays saved so we can drop them for Aero Road frame silhouette.
    const stay = tube(root, mats.frame, seat, axle, 0.012, 0.008)
    seatStays.push({ stay, i, axle })
    tube(root, mats.frame, crown, [i * 0.053, 0.344, -0.51], 0.025, 0.014)
    tube(root, mats.black, [i * 0.204, 0.89, -0.505], [i * 0.209, 0.908, -0.62], 0.018)
    const hook = build(root, new T.TorusGeometry(0.077, 0.016, 8, 16, Math.PI), mats.black, [
      i * 0.21,
      0.823,
      -0.59,
    ])
    hook.rotation.y = Math.PI / 2
    hook.rotation.z = -Math.PI / 2
    tube(root, mats.spoke, [0.068, 0.344 + i * 0.047, 0.5], [0.068, 0.288 + i * 0.104, 0.073], 0.003)
  }
  tube(root, mats.metal, [0.052, 0.288, 0.073], [0.066, 0.288, 0.073], 0.103)
  tube(root, mats.hub, [0.045, ...rear.slice(1)], [0.08, ...rear.slice(1)], 0.052, 0.035)
  tube(root, mats.dark, [0.067, 0.344, 0.49], [0.076, 0.212, 0.54], 0.012)

  // Saddle bag + rear taillight (visible in user's reference photo)
  const saddleBag = group(root, [0, 0.905, 0.275])
  ball(saddleBag, mats.black, [0, 0, 0], 0.054, 0.048, 0.082, 0.25)
  ball(saddleBag, mats.tailLight, [0, -0.01, 0.078], 0.02, 0.028, 0.012)

  // Downtube bottle cage
  const bottleCage = group(root, [0, 0.455, -0.13])
  bottleCage.rotation.x = 0.72
  build(bottleCage, new T.TorusGeometry(0.038, 0.006, 6, 14), mats.black, [0, 0.04, 0])
  tube(bottleCage, mats.black, [0, -0.02, -0.034], [0, 0.11, -0.034], 0.007)

  const wheels = [wheel(root, 0.5, mats), wheel(root, -0.51, mats)]
  return { wheels, seatStays, saddleBag, bottleCage }
}

function leg(root, side, mats) {
  const hip = [side * 0.091, 1.035, 0.191]
  const crank = tube(root, mats.dark, [0, 0, 0], [0, 1, 0], 0.015)
  const upper = tube(root, mats.shorts, hip, [0, 0, 0], 0.091, 0.068)
  const seam = tube(root, mats.black, hip, [0, 0, 0], 0.069, 0.067)
  const thigh = tube(root, mats.skin, hip, [0, 0, 0], 0.066, 0.049)
  const kneeCap = ball(root, mats.skin, hip, 0.05, 0.053, 0.049)
  const calf = tube(root, mats.skin, hip, [0, 0, 0], 0.049, 0.054)
  const shin = tube(root, mats.skin, hip, [0, 0, 0], 0.054, 0.034)
  const sock = tube(root, mats.socks, hip, [0, 0, 0], 0.044, 0.033)
  const band = tube(root, mats.socks, hip, [0, 0, 0], 0.045)
  const shoe = group(root, hip)
  ball(shoe, mats.shoes, [0, 0.031, 0], 0.05, 0.05, 0.119)
  ball(shoe, mats.shoeSole, [0, -0.002, 0], 0.052, 0.016, 0.12)
  ball(shoe, mats.shoeToe, [0, 0.04, 0.096], 0.034, 0.028, 0.023)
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
    const dy = ankle[1] - hip[1]
    const dz = ankle[2] - hip[2]
    const d = Math.hypot(dy, dz)
    const bend = Math.sqrt(Math.max(0, 0.427 ** 2 - (d * d) / 4))
    const knee = [side * 0.117, hip[1] + dy / 2 - (bend * dz) / d, hip[2] + dz / 2 + (bend * dy) / d]
    positionTube(upper, hip, lerp(hip, knee, 0.74))
    positionTube(seam, lerp(hip, knee, 0.74), lerp(hip, knee, 0.793))
    positionTube(thigh, lerp(hip, knee, 0.79), knee)
    kneeCap.position.set(...knee)
    positionTube(calf, knee, lerp(knee, ankle, 0.39))
    positionTube(shin, lerp(knee, ankle, 0.39), lerp(knee, ankle, 0.56))
    // High aero cycling socks
    positionTube(sock, lerp(knee, ankle, 0.48), ankle)
    positionTube(band, lerp(knee, ankle, 0.48), lerp(knee, ankle, 0.52))
  }
}

export function cyclist(scene, initialProfile = DEFAULT_PROFILE) {
  let profile = normalizeProfile(initialProfile)
  const mats = createPalette(profile)
  const root = group(scene, [0, 0, 0])
  const bikeParts = bicycle(root, mats)
  const rider = group(root, [0, 0, 0])
  const legs = [leg(rider, -1, mats), leg(rider, 1, mats)]
  ball(rider, mats.shorts, [0, 1.042, 0.193], 0.167, 0.116, 0.141, -0.53)
  const body = group(rider, [0, 1.048, 0.17])
  jersey(body, mats)

  for (const i of [-1, 1]) {
    const shoulder = [i * 0.182, 1.376, -0.238]
    const elbow = [i * 0.264, 1.138, -0.325]
    const end = [i * 0.24, 1.22, -0.297]
    const hand = [i * 0.21, 0.935, -0.598]
    ball(rider, mats.jerseyTop, shoulder, 0.079, 0.072, 0.079)
    tube(rider, mats.jerseySolid, shoulder, end, 0.078, 0.06)
    tube(rider, mats.jerseyHem, end, [i * 0.246, 1.195, -0.306], 0.061, 0.058)
    tube(rider, mats.sleeveLower, [i * 0.246, 1.195, -0.306], elbow, 0.056, 0.042)
    ball(rider, mats.sleeveLower, elbow, 0.043, 0.045, 0.044)
    tube(rider, mats.sleeveCuff, elbow, hand, 0.046, 0.029)
    ball(rider, mats.black, hand, 0.044, 0.044, 0.064, 0.5)
  }

  tube(rider, mats.skin, [0, 1.412, -0.28], [0, 1.525, -0.38], 0.072)
  const head = group(rider, [0, 1.536, -0.404])
  head.rotation.x = -0.3
  ball(head, mats.skin, [0, 0, -0.013], 0.095, 0.122, 0.106)
  ball(head, mats.hair, [0, 0.016, 0.028], 0.098, 0.103, 0.09)
  // Aero helmet shell + vents
  ball(head, mats.dark, [0, 0.066, 0.012], 0.123, 0.102, 0.154)
  ball(head, mats.helmet, [0, 0.081, 0.01], 0.127, 0.105, 0.158)
  for (const i of [-2, -1, 0, 1, 2]) {
    const vent = ball(head, mats.dark, [i * 0.037, 0.117 - i * i * 0.009, 0.052], 0.012, 0.063, 0.105, -0.26)
    vent.rotation.z = -i * 0.29
    if (i) ball(head, mats.black, [i * 0.042, 0.087, 0.149 - i * i * 0.009], 0.014, 0.023, 0.014)
  }
  for (const i of [-1, 1]) {
    ball(head, mats.skin, [i * 0.096, 0, 0], 0.015, 0.029, 0.017)
    tube(head, mats.black, [i * 0.097, 0.05, 0.06], [i * 0.08, -0.078, -0.04], 0.007)
  }

  function applyProfile(next) {
    profile = normalizeProfile(next)
    const bikeSpec = BIKE_TYPES[profile.bikeType] ?? BIKE_TYPES.aero
    const posSpec = POSITIONS[profile.position] ?? POSITIONS.hoods

    mats.frame.color.set(profile.frameColor)
    mats.tireWall.color.set(profile.tireWall === 'tan' ? '#a67449' : '#252b34')
    mats.jerseySolid.color.set(profile.jerseyColor)
    mats.jerseyTop.color.set(profile.jerseyTopColor)
    mats.jerseyHem.color.set(profile.jerseyHemColor)
    mats.pocket.color.set(profile.jerseyColor)
    mats.sleeveLower.color.set(profile.sleeve === 'long' ? profile.jerseyColor : profile.skinColor)
    mats.sleeveCuff.color.set(profile.sleeve === 'long' ? profile.jerseyTopColor : profile.skinColor)
    mats.shorts.color.set(profile.shortsColor)
    mats.helmet.color.set(profile.helmetColor)
    mats.socks.color.set(profile.socksColor)
    mats.shoes.color.set(profile.shoesColor)
    mats.skin.color.set(profile.skinColor)

    const nextTex = createJerseyTexture(profile)
    if (nextTex) {
      mats.jersey.map?.dispose()
      mats.jersey.map = nextTex
      mats.jersey.color.set('#ffffff')
      mats.jersey.needsUpdate = true
    } else {
      mats.jersey.color.set(profile.jerseyColor)
    }

    // Bike visual cues: dropped seatstays for aero, tire width scale for gravel/mtb.
    const seatJoinY = profile.bikeType === 'aero' ? 0.695 : 0.811
    const seatJoinZ = profile.bikeType === 'aero' ? 0.165 : 0.192
    for (const { stay, axle } of bikeParts.seatStays) {
      positionTube(stay, [0, seatJoinY, seatJoinZ], axle)
    }
    for (const w of bikeParts.wheels) {
      w.tire.scale.set(bikeSpec.tireScale, 1, 1)
      w.deepRim.visible = profile.bikeType === 'aero' || profile.bikeType === 'road'
    }
    bikeParts.saddleBag.visible = profile.saddleBag
    bikeParts.bottleCage.visible = profile.bottleCage

    // Scale rider gently around the 172 cm baseline, anchoring near the bottom bracket/saddle.
    const s = Math.max(0.85, Math.min(1.18, profile.heightCm / 172))
    rider.scale.set(s, s, s)
    rider.position.y = (1 - s) * 0.288
    body.rotation.x = posSpec.torsoPitch
  }

  applyProfile(profile)

  return {
    root,
    applyProfile,
    animate(distance, phase) {
      for (const w of bikeParts.wheels) w.rim.rotation.x = -distance / 0.344
      for (const update of legs) update(phase)
      body.rotation.z = 0.033 * Math.sin(phase)
      head.position.x = 0.016 * Math.sin(phase)
    },
  }
}

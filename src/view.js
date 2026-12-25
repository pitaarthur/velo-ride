import * as T from 'three'
import { landscape } from './landscape.js'
import { cyclist } from './cyclist.js'
import { grade } from './ride.js'
import { gpsLandscape } from './gps-landscape.js'

export function view(canvas, invalidate = () => {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const camera = new T.PerspectiveCamera(51, 1, 0.07, 1100)
  const riderScene = new T.Group()
  const bike = cyclist(riderScene)
  const sun = new T.DirectionalLight(0xfff2d6, 2.25)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 100 })
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.00018
  let scene, world, route, profileKey = ''
  const vec = (p) => new T.Vector3(...p)
  function setProfile(profile) {
    if (!profile) return
    const key = JSON.stringify(profile)
    if (key === profileKey) return
    profileKey = key
    bike.applyProfile(profile)
  }
  function load(next) {
    if (scene) {
      world.dispose?.()
      scene.remove(riderScene, sun, sun.target)
      scene.traverse((obj) => {
        obj.geometry?.dispose()
        if (obj.material?.isShaderMaterial) obj.material.dispose()
      })
    }
    route = next
    scene = new T.Scene()
    const gps = route.type === 'gps'
    camera.far = gps ? 10000 : 1100
    camera.updateProjectionMatrix()
    scene.fog = new T.FogExp2(0xb3daef, gps ? 0.00044 : 0.0068)
    scene.add(riderScene, sun, sun.target, new T.HemisphereLight(0xe3f2ff, 0xffedd8, 1.68))
    world = gps ? gpsLandscape(scene, route, invalidate) : landscape(scene, route)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w < 700 ? 62 : 51
    camera.updateProjectionMatrix()
  }
  resize()
  function draw(ride, mode, shadows, context) {
    if (route !== ride.route) load(ride.route)
    if (ride.profile) setProfile(ride.profile)
    renderer.shadowMap.enabled = shadows
    const s = ride.distance,
      at = world.at
    world.update(s, context)
    const gps = route.type === 'gps'
    const lane = gps ? -1.55 : 1.22
    const center = vec(at(s, lane))
    const forward = vec(at(s + 0.5, gps ? 0 : lane))
      .sub(vec(at(s - 0.5, gps ? 0 : lane)))
      .normalize()
    const lateral = new T.Vector3(-forward.z, 0, forward.x).normalize()
    const heading = Math.atan2(forward.x, -forward.z)
    const slope = grade(route, s)
    bike.root.position.copy(center)
    bike.root.position.y += 0.015
    const curve =
      vec(at(s + 2))
        .add(vec(at(s - 2)))
        .sub(vec(at(s)).multiplyScalar(2))
        .dot(lateral) * 0.25
    bike.root.rotation.set(
      Math.atan(slope),
      -heading,
      -Math.max(-0.38, Math.min(0.38, (curve * ride.speed ** 2) / 9.81)),
      'YXZ',
    )
    bike.animate(s, ride.phase)
    bike.root.visible = mode !== 1
    sun.target.position.copy(center).addScaledVector(forward, 8)
    sun.position.copy(sun.target.position).add(new T.Vector3(-29, 39, 15))
    const portrait = camera.aspect < 0.86
    const heightScale = ride.profile?.heightCm ? Math.max(0.85, Math.min(1.18, ride.profile.heightCm / 172)) : 1
    if (mode === 1) {
      camera.position.copy(center).addScaledVector(forward, 0.3)
      camera.position.y += 1.52 * heightScale
      camera.lookAt(vec(at(s + 8, lane, 0.78 * heightScale)))
    } else {
      const back = mode === 2 ? (gps ? 17 : 9) : portrait ? 4.65 : gps ? 5.95 : 5.3
      camera.position.copy(center).addScaledVector(forward, -back)
      if (mode === 0)
        camera.position.addScaledVector(lateral, (portrait ? -0.24 : -0.85) * (gps ? -1 : 1))
      camera.position.y += mode === 2 ? (gps ? 11 : 5.7) : 1.94
      if (mode === 2) camera.lookAt(vec(at(s + 4, gps ? lane : 1, 0)))
      else camera.lookAt(center.clone().add(new T.Vector3(0, gps ? 1.06 : portrait ? 1.37 : 1.24, 0)))
    }
    renderer.render(scene, camera)
  }
  return { resize, draw, setProfile }
}

import './style.css'
import {
  createIcons,
  Map as MapIcon,
  MountainSnow,
  ChevronDown,
  Camera,
  Settings,
  Maximize,
  Minimize,
  Route,
  Timer,
  TrendingUp,
  CircleStop,
  Play,
  Pause,
  RotateCcw,
  Mountain,
  Zap,
  Minus,
  Plus,
  X,
  User,
} from 'lucide'
import { routes, newRide, advance, grade, elevation, clamp } from './ride.js'
import { view } from './view.js'
import { loadProfile, totalMass, estimateCdA, rollingResistance } from './profile.js'
import { createProfileDialog } from './profile-ui.js'

const icons = {
  Map: MapIcon,
  MountainSnow,
  ChevronDown,
  Camera,
  Settings,
  Maximize,
  Minimize,
  Route,
  Timer,
  TrendingUp,
  CircleStop,
  Play,
  Pause,
  RotateCcw,
  Mountain,
  Zap,
  Minus,
  Plus,
  X,
  User,
}
const refreshIcons = () => createIcons({ icons })
const $ = (id) => document.getElementById(id)
const panel = $('panel'),
  content = $('content')
const cameras = ['ตามหลัง', 'มุมผู้ปั่น', 'มุมสูง']
let profile = loadProfile()
let ride = newRide(routes[0], 160, profile)
let mode = 0,
  shadows = true,
  rate = 1,
  brake = false,
  dirty = true,
  last = 0
let noticeTimer
function notice(text) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = text
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 1600)
}
let scene
try {
  scene = view($('stage'))
} catch (e) {
  $('notice').textContent = 'เปิดภาพ 3D ไม่ได้ กรุณาใช้เบราว์เซอร์ที่รองรับ WebGL 2'
  $('notice').hidden = false
  throw e
}
function clock(t) {
  const pad = (v) => String(Math.floor(v)).padStart(2, '0')
  return (t >= 3600 ? pad(t / 3600) + ':' : '') + pad((t / 60) % 60) + ':' + pad(t % 60)
}
function chart(s) {
  const r = ride.route,
    lo = Math.min(...r.heights),
    hi = Math.max(...r.heights)
  return [(s / r.length) * 300, 51 - ((elevation(r, s) - lo) / Math.max(1, hi - lo)) * 45]
}
function routeInfo() {
  const r = ride.route
  $('routeName').textContent = r.name
  $('length').textContent = $('end').textContent = (r.length / 1000).toFixed(1) + ' km'
  const points = Array.from({ length: 201 }, (_, i) => chart((i * r.length) / 200))
  const line = 'M' + points.join('L')
  $('line').setAttribute('d', line)
  $('area').setAttribute('d', line + 'L300,56L0,56Z')
}
function stats() {
  const s = ride.distance
  $('speed').textContent = (ride.speed * 3.6).toFixed(1)
  $('distance').textContent = (s / 1000).toFixed(2)
  $('time').textContent = clock(ride.time)
  $('grade').textContent = (grade(ride.route, s) * 100).toFixed(1).replace('-0.0', '0.0')
  $('height').textContent = Math.round(elevation(ride.route, s)) + ' m'
  const [x, y] = chart(s)
  $('marker').setAttribute('d', `M${x} ${y}V56`)
  $('dot').setAttribute('cx', x)
  $('dot').setAttribute('cy', y)
}
function controls() {
  const active = ride.status === 'riding',
    ready = ride.status === 'ready'
  const label = active
    ? 'พักปั่น'
    : ready
      ? 'เริ่มปั่น'
      : ride.status === 'finished'
        ? 'ปั่นอีกครั้ง'
        : 'ปั่นต่อ'
  $('play').innerHTML = `<i data-lucide="${active ? 'pause' : 'play'}"></i><span>${label}</span>`
  $('hint').textContent = label
  $('rateTag').hidden = rate === 1
  $('rateTag').textContent = rate + '×'
  $('brake').hidden = !active
  $('reset').hidden = ready
  $('viewName').textContent = cameras[mode]
  $('power').textContent = ride.power + ' W'
  $('wkg').textContent =
    (ride.power / profile.riderWeightKg).toFixed(2) + ' W/kg · ' + totalMass(profile).toFixed(1) + ' kg'
  $('minus').disabled = ride.power === 0
  $('plus').disabled = ride.power === 400
  refreshIcons()
  dirty = true
}
function reset(r = ride.route) {
  ride = newRide(r, ride.power, profile)
  braking(false)
  routeInfo()
  controls()
}
function toggle() {
  if (ride.status === 'finished') reset()
  ride.status = ride.status === 'riding' ? 'paused' : 'riding'
  braking(false)
  controls()
}
function power(delta) {
  ride.power = clamp(ride.power + delta, 0, 400)
  controls()
}
function braking(on) {
  brake = on && ride.status === 'riding'
  $('brake').classList.toggle('active', brake)
}
function openPanel(title, html) {
  braking(false)
  $('title').textContent = title
  content.innerHTML = html
  panel.showModal()
}
panel.onclose = controls
$('close').onclick = () => panel.close()
panel.onclick = (e) => {
  if (e.target === panel) {
    const { left, right, top, bottom } = panel.getBoundingClientRect()
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) panel.close()
  }
}
function confirmRide(route) {
  const same = route === ride.route
  if (!ride.time || ride.status === 'finished') {
    reset(route)
    panel.close()
    return
  }
  openPanel(
    same ? 'เริ่มใหม่หรือไม่' : 'เปลี่ยนเส้นทางหรือไม่',
    `<p>ระยะทาง ${(ride.distance / 1000).toFixed(2)} km และเวลาปั่นรอบนี้จะถูกล้าง</p>
    <button class="option selected" id="confirm">${same ? 'เริ่มใหม่' : 'ไปที่ ' + route.name}</button>
    <button class="option" id="cancel">ยกเลิก</button>`,
  )
  $('confirm').onclick = () => {
    reset(route)
    panel.close()
  }
  $('cancel').onclick = () => panel.close()
}
$('routes').onclick = () => {
  openPanel(
    'เลือกเส้นทาง',
    routes
      .map(
        (r, i) => `
    <button class="option ${r === ride.route ? 'selected' : ''}" data-index="${i}">
    <span><strong>${r.name}</strong><small>${r.title} · ${r.level}</small></span>
    <span>${r.length / 1000} km <em>ไต่ขึ้น ${r.ascent} m</em></span></button>`,
      )
      .join('') +
      '<a class="option gpsChoice" href="./replay.html#ride"><span><strong>ปั่นเส้นทาง GPS</strong><small>เปิดเส้นทางของคุณจาก GPX หรือ FIT</small></span>→</a>',
  )
  content.querySelectorAll('button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (routes[i] === ride.route) panel.close()
        else confirmRide(routes[i])
      }),
  )
}
$('settings').onclick = () => {
  openPanel(
    'ตั้งค่า',
    `
    <label class="row">ความเร็วจำลอง<select id="rate">${[1, 2, 5, 10].map((n) => `<option value="${n}" ${rate === n ? 'selected' : ''}>${n}×</option>`).join('')}</select></label>
    <label class="row">แสดงเงา<input type="checkbox" id="shadows" ${shadows ? 'checked' : ''}></label>
    <p>จักรยานเลี้ยวตามถนนอัตโนมัติ เพิ่มแรงปั่นเมื่อขึ้นเนิน ลดเหลือ 0 W เพื่อปล่อยไหล หรือกดปุ่มเบรกค้างไว้เพื่อชะลอ</p>
    <div class="row">เริ่มหรือพักปั่น <kbd>Space</kbd></div>
    <div class="row">เพิ่มหรือลดแรงปั่น <span><kbd>↑</kbd><kbd>↓</kbd></span></div>
    <div class="row">กดค้างเพื่อเบรก <kbd>B</kbd></div>
    <div class="row">เปลี่ยนมุมกล้อง <kbd>C</kbd></div>`,
  )
  $('rate').onchange = (e) => {
    rate = Number(e.target.value)
  }
  $('shadows').onchange = (e) => {
    shadows = e.target.checked
    dirty = true
  }
}
function finish() {
  controls()
  openPanel(
    'เข้าเส้นชัยแล้ว',
    `<p>${ride.route.name} · ${ride.route.title}</p>
    <div class="row">ระยะทาง <b>${ride.route.length / 1000} km</b></div>
    <div class="row">เวลาปั่น <b>${clock(ride.time)}</b></div>
    <div class="row">ความเร็วเฉลี่ย <b>${((ride.distance * 3.6) / ride.time).toFixed(1)} km/h</b></div>
    <div class="row">ไต่ขึ้นสะสม <b>${ride.route.ascent} m</b></div>
    <button class="option selected" id="again">ปั่นอีกครั้ง</button>`,
  )
  $('again').onclick = () => {
    panel.close()
    toggle()
  }
}
const profileDialog = createProfileDialog({
  getProfile: () => profile,
  onChange: (next) => {
    profile = next
    ride.profile = next
    scene.setProfile?.(next)
    controls()
    notice(`Profile saved · ${totalMass(next).toFixed(1)} kg · CdA ${estimateCdA(next).toFixed(3)} · Crr ${rollingResistance(next).toFixed(4)}`)
  },
})
$('profile').onclick = () => {
  braking(false)
  profileDialog.open()
}
$('play').onclick = toggle
$('reset').onclick = () => confirmRide(ride.route)
$('plus').onclick = () => power(20)
$('minus').onclick = () => power(-20)
$('brake').onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId)
  braking(true)
}
$('brake').onlostpointercapture = () => braking(false)
$('brake').oncontextmenu = (e) => e.preventDefault()
$('camera').onclick = () => {
  mode = (mode + 1) % 3
  controls()
  notice(cameras[mode])
}
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notice('เบราว์เซอร์ไม่รองรับโหมดเต็มหน้าจอ')
  }
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  $('full').innerHTML = `<i data-lucide="${full ? 'minimize' : 'maximize'}"></i>`
  $('full').title = full ? 'ออกจากเต็มหน้าจอ' : 'เต็มหน้าจอ'
  $('full').setAttribute('aria-label', $('full').title)
  refreshIcons()
}
window.addEventListener('keydown', (e) => {
  if (panel.open || e.ctrlKey || e.altKey || e.metaKey) return
  const actions = {
    Space: toggle,
    KeyC: () => $('camera').click(),
    KeyB: () => braking(true),
    ArrowUp: () => power(20),
    ArrowDown: () => power(-20),
  }
  if (!actions[e.code]) return
  e.preventDefault()
  if (!e.repeat || e.code.startsWith('Arrow')) actions[e.code]()
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyB') braking(false)
})
window.addEventListener('blur', () => braking(false))
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ride.status === 'riding') toggle()
})
window.addEventListener('resize', () => {
  scene.resize()
  dirty = true
})
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000)
  last = now
  if (!panel.open && ride.status === 'riding') {
    advance(ride, dt * rate, brake)
    dirty = true
    if (ride.status === 'finished') finish()
  }
  if (dirty) {
    stats()
    scene.draw(ride, mode, shadows)
    dirty = false
  }
  requestAnimationFrame(frame)
}
reset()
requestAnimationFrame(frame)

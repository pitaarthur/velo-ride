import {
  createIcons,
  Upload,
  Bike,
  Navigation2,
  Plus,
  Minus,
  Layers,
  LocateFixed,
  Scan,
  Route,
  Mountain,
  HeartPulse,
  Thermometer,
  RotateCcw,
  Play,
  Pause,
  Film,
  TrendingUp,
  Flag,
  Camera,
  Expand,
  Zap,
  User,
  Gauge,
} from 'lucide'
import { parseFiles, sample } from './track.js'
import { createMap } from './ride-map.js'
import { makeCourse } from './course.js'
import { advance, clamp, newRide } from './ride.js'
import { loadProfile } from './profile.js'
import { enrichTrackPower } from './power.js'
import { createProfileDialog } from './profile-ui.js'
import './replay.css'
import './cycling.css'

const $ = (id) => document.getElementById(id)
const icons = {
  Upload,
  Bike,
  Navigation2,
  Plus,
  Minus,
  Layers,
  LocateFixed,
  Scan,
  Route,
  Mountain,
  HeartPulse,
  Thermometer,
  RotateCcw,
  Play,
  Pause,
  Film,
  TrendingUp,
  Flag,
  Camera,
  Expand,
  Zap,
  User,
  Gauge,
}
let profile = loadProfile()
let course,
  bike,
  scene,
  cycling = false,
  brake = false,
  redraw = false,
  camera = 0
let streets = { urban: false, roads: [] }
let replayRate = 60,
  rideRate = 1
let targetMode = location.hash.startsWith('#ride')
const invalidate = () => {
  redraw = true
}
createIcons({ icons })
let track,
  point,
  t = 0,
  playing = false,
  skip = true,
  last = 0,
  loadId = 0,
  timer,
  jumpToPeak = false
const local = new Intl.DateTimeFormat('th-TH', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Asia/Bangkok',
})
const date = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Bangkok',
})
const total = () => (cycling ? course.length : skip ? track.duration : track.elapsed)
const clock = (t) =>
  [t / 3600, (t / 60) % 60, t % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')
function message(text, hide = true) {
  clearTimeout(timer)
  $('status').textContent = text
  $('status').hidden = false
  if (hide) timer = setTimeout(() => ($('status').hidden = true), 3500)
}
const pressed = (id, flag) => $(id).setAttribute('aria-pressed', String(flag))
const map = createMap($('map'), {
  mode: (m) => {
    pressed('follow', m === 'follow')
    pressed('overview', m === 'overview')
  },
  seek: (p) => {
    seek(skip ? p.active : p.t)
    map.follow()
  },
  warning: (text) => {
    if (track) message(text)
  },
  ready: () => {
    if (jumpToPeak) goToPeak()
    jumpToPeak = false
    if (targetMode) changeMode(true)
  },
  streets: (data) => {
    streets = data
    invalidate()
  },
  bearing: (b) => ($('north').firstElementChild.style.transform = 'rotate(' + -b + 'deg)'),
})
function goToPeak() {
  const p = track.points[track.high]
  play(false)
  seek(cycling ? course.stations[track.high] : skip ? p.active : p.t)
  map.follow()
}
function chart() {
  $('seek').max = total()
  $('total').textContent = clock(total())
  const series = Array.from({ length: 641 }, (_, i) => {
    const p = cycling ? course.position((i / 640) * total()) : sample(track, (i / 640) * total(), skip)
    return [(1000 * i) / 640, 56 - ((p.alt - track.lo) / Math.max(1, track.hi - track.lo)) * 51]
  })
  const path = 'M' + series.join('L')
  $('line').setAttribute('d', path)
  $('area').setAttribute('d', path + 'L1000,60L0,60Z')
}
function updatePowerSummary() {
  if (!track) return
  const s = enrichTrackPower(track, profile)
  const recorded = s.powerSource === 'recorded'
  const badge = $('powerBadge')
  badge.textContent = recorded ? 'จริง' : '≈ Est'
  badge.classList.toggle('recorded', recorded)
  $('sumPower').textContent = `${s.avgPower} / ${s.maxPower} W`
  $('sumNp').textContent = `${s.normalizedPower} W · ${s.avgWkg.toFixed(2)}`
  $('sumEnergy').textContent = `${s.workKj} kJ (~${s.estCalories} kcal)`
  $('sumSpeed').textContent = `${s.avgSpeed.toFixed(1)} km/h`
  $('sumTss').textContent =
    s.intensityFactor !== null ? `${s.intensityFactor.toFixed(2)} / ${s.tss ?? '—'}` : '—'
  $('sumMass').textContent = `${s.totalMassKg.toFixed(1)} kg`
  $('powerSummary').hidden = false
}
function render(jump = false) {
  point = cycling ? course.position(t) : sample(track, t, skip)
  $('now').textContent = clock(cycling ? bike.time : t)
  $('seek').value = t
  $('seek').setAttribute('aria-valuetext', cycling ? (t / 1000).toFixed(2) + ' km' : clock(t))
  $('cursor').style.left = (t / total()) * 100 + '%'
  $('localTime').textContent = cycling ? 'บนเส้นทาง GPS' : local.format((track.start + point.t) * 1000)
  $('speed').textContent = ((cycling ? bike.speed : point.v) * 3.6).toFixed(1)
  $('heart').textContent = point.hr || '—'
  $('temp').textContent = point.temp ?? '—'
  const liveW = cycling
    ? bike.power
    : track.hasPower
      ? point.power
      : point.estPower
  $('livePower').textContent = point.paused ? 0 : Math.round(liveW ?? 0)
  $('cadence').textContent = point.cadence || '—'
  $('alt').textContent = track.hasAltitude ? Math.round(point.alt) : '—'
  $('distance').textContent = (point.d / 1000).toFixed(2)
  $('gap').textContent =
    t === total()
      ? cycling
        ? 'ถึงเส้นชัยแล้ว'
        : 'จบกิจกรรม'
      : cycling
        ? playing
          ? ''
          : 'กด ▶ เพื่อปั่น · ลากกราฟเพื่อเลือกจุดเริ่ม'
        : point.paused
          ? 'ช่วงหยุดบันทึก'
          : ''
  if (cycling) {
    $('slope').textContent = track.hasAltitude ? (course.slope(t) * 100).toFixed(1) : '—'
    $('remaining').textContent = ((total() - point.d) / 1000).toFixed(2)
    invalidate()
  }
  map.update(point, jump)
}
function setRates() {
  $('rate').replaceChildren()
  const speeds = cycling ? [1, 2, 5, 10] : [1, 2, 5, 10, 20, 30, 60, 120, 240, 480]
  for (const n of speeds)
    $('rate').add(new Option(n + '×', n, false, n === (cycling ? rideRate : replayRate)))
}
$('rate').onchange = () => {
  if (cycling) rideRate = +$('rate').value
  else replayRate = +$('rate').value
}
function setPower(delta) {
  bike.power = clamp(bike.power + delta, 0, 400)
  $('watts').textContent = `${bike.power} W (${(bike.power / profile.riderWeightKg).toFixed(1)})`
  $('more').disabled = bike.power === 400
  $('less').disabled = bike.power === 0
}
function braking(flag) {
  brake = cycling && playing && flag
  $('brake').classList.toggle('on', brake)
}
function syncMode() {
  document.body.classList.toggle('cycling', cycling)
  pressed('rideMode', cycling)
  pressed('replayMode', !cycling)
  $('street').hidden = !cycling
  $('seek').setAttribute(
    'aria-label',
    cycling ? 'เลือกจุดเริ่มปั่นตามระยะทาง' : 'เลื่อนไปยังเวลาในกิจกรรม',
  )
  $('play').title = cycling ? 'เริ่มหรือพักปั่น (Space)' : 'เล่นหรือพัก (Space)'
  setRates()
}
async function changeMode(next) {
  targetMode = next
  if (!track) {
    $('files').click()
    return
  }
  if (cycling === next) return
  play(false)
  if (next) {
    const id = loadId
    try {
      course ??= makeCourse(track)
      if (!scene) {
        const { view } = await import('./view.js')
        if (!targetMode || id !== loadId || cycling) return
        scene = view($('street'), invalidate)
      }
      scene.setProfile?.(profile)
    } catch (e) {
      message('เปิดมุมมองปั่นไม่ได้ · ' + e.message)
      return
    }
    t = course.distanceAt(point.active)
    if (!bike || Math.abs(t - bike.distance) > 0.1) {
      bike = newRide(course, bike?.power, profile)
      bike.distance = t
    }
    bike.profile = profile
    setPower(0)
  } else {
    t = skip ? point.active : point.t
  }
  cycling = next
  syncMode()
  if (cycling) scene.resize()
  map.cycling(cycling ? course : null, point)
  chart()
  play(false)
  render(true)
}
$('rideMode').onclick = () => changeMode(true)
$('replayMode').onclick = $('expand').onclick = () => changeMode(false)
$('less').onclick = () => setPower(-20)
$('more').onclick = () => setPower(20)
$('brake').onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId)
  braking(true)
}
$('brake').onlostpointercapture = () => braking(false)
$('brake').oncontextmenu = (e) => e.preventDefault()
$('camera').onclick = () => {
  camera = (camera + 1) % 3
  $('camera').lastElementChild.textContent = ['ตามหลัง', 'มุมผู้ปั่น', 'มุมสูง'][camera]
  invalidate()
}
window.addEventListener('resize', () => {
  if (cycling) {
    scene.resize()
    invalidate()
  }
})
window.addEventListener('blur', () => braking(false))
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyB') braking(false)
})
function play(flag) {
  if (flag && t >= total()) seek(0)
  if (flag) map.start()
  playing = flag
  if (cycling) {
    braking(false)
    bike.status = flag ? 'riding' : t === total() ? 'finished' : 'paused'
    $('gap').textContent = flag
      ? ''
      : t === total()
        ? 'ถึงเส้นชัยแล้ว'
        : 'กด ▶ เพื่อปั่น · ลากกราฟเพื่อเลือกจุดเริ่ม'
  }
  last = performance.now()
  $('play').innerHTML = '<i data-lucide="' + (playing ? 'pause' : 'play') + '"></i>'
  createIcons({ icons, root: $('play') })
  $('play').setAttribute('aria-label', playing ? 'หยุดชั่วคราว' : cycling ? 'เริ่มปั่น' : 'เล่นรีเพลย์')
}
function seek(seconds) {
  t = Math.min(total(), Math.max(0, seconds))
  if (cycling) {
    bike = newRide(course, bike.power, profile)
    bike.distance = t
    if (playing) bike.status = 'riding'
  }
  if (t === total()) play(false)
  last = performance.now()
  render(true)
}
async function load(files, preset = false) {
  const id = ++loadId
  if (playing) play(false)
  try {
    message('กำลังอ่านข้อมูลการปั่น…', false)
    const inputs = await files
    if (!inputs.length) throw Error('เลือกไฟล์ GPX หรือ FIT จากปุ่มนำเข้าเพื่อเริ่มดูรีเพลย์')
    const data = await parseFiles(inputs)
    if (id !== loadId) return
    if (cycling) {
      cycling = false
      syncMode()
      map.cycling(null, point)
    }
    course = bike = null
    streets = { urban: false, roads: [] }
    track = data
    updatePowerSummary()
    t = 0
    point = sample(track, 0, skip)
    jumpToPeak = preset && location.hash.endsWith('peak')
    $('highest').hidden = !track.hasAltitude
    $('highest').lastElementChild.textContent = 'จุดสูงสุด ' + Math.round(track.hi) + ' m'
    $('title').textContent = preset ? 'อุดรธานี' : inputs[0].name.replace(/\.[^.]+$/, '')
    $('date').textContent = date.format(data.start * 1000) + ' · ' + local.format(data.start * 1000)
    $('format').textContent = data.source
    $('ascent').textContent = track.hasAltitude ? Math.round(data.ascent) + ' m' : '—'
    $('length').textContent = (data.length / 1000).toFixed(2) + ' km'
    document.querySelector('main').hidden = false
    $('status').hidden = true
    chart()
    play(false)
    map.setTrack(track)
    render(true)
  } catch (e) {
    if (id === loadId) message(e.message, !!track)
  }
}
const profileDialog = createProfileDialog({
  getProfile: () => profile,
  onChange: (next) => {
    profile = next
    if (bike) bike.profile = next
    if (scene) {
      scene.setProfile?.(next)
      invalidate()
    }
    if (track) {
      updatePowerSummary()
      render(true)
    }
    if (cycling && bike) setPower(0)
    message(`Profile saved · ${next.riderWeightKg} kg rider · ${next.bikeWeightKg} kg bike`)
  },
})
$('profile').onclick = () => profileDialog.open()
async function localFiles() {
  if (!['127.0.0.1', 'localhost'].includes(location.hostname)) return []
  const pair = await Promise.all(
    ['gpx', 'fit'].map(async (ext) => {
      try {
        const r = await fetch('./local-ride/ride.' + ext, { cache: 'no-store' })
        if (!r.ok || r.headers.get('content-type')?.includes('text/html')) return
        return new File([await r.blob()], '2026_06_27Ride.' + ext)
      } catch {
        return
      }
    }),
  )
  return pair.filter(Boolean)
}
$('upload').onclick = () => $('files').click()
$('files').onchange = (e) => {
  const files = Array.from(e.target.files)
  if (files.length) load(files)
  e.target.value = ''
}
$('skip').onchange = (e) => {
  skip = e.target.checked
  const seconds = skip ? point.active : point.t
  chart()
  seek(seconds)
}
setRates()
$('play').onclick = () => play(!playing)
$('restart').onclick = () => {
  play(false)
  seek(0)
  if (cycling) map.follow()
  else map.fit()
}
$('highest').onclick = goToPeak
window.addEventListener('hashchange', async () => {
  if (!track) return
  await changeMode(location.hash.startsWith('#ride'))
  if (location.hash.endsWith('peak')) goToPeak()
  else if (!location.hash) map.fit(true)
})
let scrubbing = false
$('seek').onpointerdown = (e) => {
  e.target.setPointerCapture(e.pointerId)
  scrubbing = playing
  if (scrubbing) play(false)
}
$('seek').onlostpointercapture = () => {
  if (scrubbing && t < total()) play(true)
  scrubbing = false
}
$('seek').oninput = (e) => seek(+e.target.value)
$('north').onclick = map.north
$('in').onclick = () => map.zoom(1)
$('out').onclick = () => map.zoom(-1)
$('follow').onclick = map.follow
$('overview').onclick = () => map.fit(true)
$('layers').onclick = () => {
  const satellite = map.satellite()
  pressed('layers', satellite)
  message(satellite ? 'ภาพดาวเทียม + ถนน' : 'แผนที่ถนน')
}
$('terrain').onclick = () => {
  const on = map.terrain()
  $('scale').hidden = !on
  pressed('terrain', on)
  $('terrain').textContent = on ? '3D' : '2D'
  message(on ? 'ภูมิประเทศ 3D · ความสูง ' + $('scale').textContent : 'แผนที่ 2D')
}
$('scale').onclick = () => {
  const n = map.scale()
  $('scale').textContent = n + '×'
  message(n === 1 ? 'ความสูงตามสัดส่วนจริง' : 'ขยายความสูงภูมิประเทศ 3 เท่า')
}
window.addEventListener('keydown', (e) => {
  if (!track || e.ctrlKey || e.metaKey || e.altKey) return
  if (cycling && ['ArrowUp', 'ArrowDown', 'KeyC', 'KeyB'].includes(e.code)) {
    e.preventDefault()
    if (e.code === 'KeyB') braking(true)
    else if (e.code === 'KeyC') {
      if (!e.repeat) $('camera').click()
    } else setPower(e.code === 'ArrowUp' ? 20 : -20)
    return
  }
  if (e.target.tagName === 'SELECT') return
  if (e.code === 'Space' && e.target !== $('skip')) {
    e.preventDefault()
    if (!e.repeat) play(!playing)
  } else if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    seek(t + (e.code === 'ArrowLeft' ? -30 : 30))
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) play(false)
})
function frame(now) {
  if (playing && now > last) {
    if (cycling) {
      advance(bike, Math.min(0.35, (now - last) / 1000) * rideRate, brake)
      t = bike.distance
    } else t = Math.min(total(), t + ((now - last) * Number($('rate').value)) / 1000)
    last = now
    render()
    if (t === total()) play(false)
  }
  if (cycling && redraw) {
    redraw = false
    scene.draw(bike, camera, true, streets)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
load(localFiles(), true)

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeCourse } from '../src/course.js'
import { buildTrack, sample } from '../src/track.js'
import { advance, newRide, grade } from '../src/ride.js'

const track = buildTrack([
  { lat: 17, lon: 102, time: 10, alt: 100, d: 0 },
  { lat: 17.001, lon: 102, time: 22, alt: 102, d: 110 },
  { lat: 17.001, lon: 102, time: 120, alt: 102, d: 110 },
  { lat: 17.001, lon: 102.001, time: 135, alt: 108, d: 130 },
  { lat: 17.001, lon: 102.002, time: 150, alt: 104, d: 240 },
])
const course = makeCourse(track)
test('GPS road bends with the track and uses the elevation profile', () => {
  assert.equal(course.at(0)[0], 0)
  assert.ok(course.at(25)[2] < -20)
  assert.ok(course.at(210)[0] > 160)
  assert.ok(grade(course, 50) > 0)
  assert.ok(grade(course, 210) < 0)
  assert.equal(course.position(course.length).d, 240)
  assert.ok(course.at(-5).every(Number.isFinite))
  assert.ok(course.at(300).every(Number.isFinite))
})
test('switching modes keeps the same position across stopped time and odometer gaps', () => {
  for (const t of [0, 2, 12, 90, 121, 128, 140]) {
    const a = sample(track, t, false),
      b = course.position(course.distanceAt(a.active))
    assert.ok(Math.abs(b.lat - a.lat) < 1e-7)
    assert.ok(Math.abs(b.lon - a.lon) < 1e-7)
    assert.ok(Math.abs(b.d - a.d) < 1e-7)
  }
  for (let i = 0; i < course.length; i++) {
    const a = course.at(i),
      b = course.at(i + 1)
    assert.ok(Math.hypot(b[0] - a[0], b[2] - a[2]) < 1.5)
    const p = course.position(i)
    assert.ok(Math.abs(sample(track, p.t, false).lon - p.lon) < 1e-7)
    assert.ok(Math.abs(sample(track, p.active, true).lat - p.lat) < 1e-7)
  }
})
test('power determines speed independently of recorded timing, and the ride ends at the finish', () => {
  const slow = newRide(course, 100),
    fast = newRide(course, 320)
  slow.status = fast.status = 'riding'
  advance(slow, 10)
  advance(fast, 10)
  assert.ok(fast.distance > slow.distance)
  advance(fast, 180)
  assert.equal(fast.distance, track.length)
  assert.equal(fast.status, 'finished')
  assert.equal(fast.speed, 0)
})
test('missing elevation gives a flat course', () => {
  const flat = makeCourse(
    buildTrack([
      { lat: 10, lon: 0, time: 1 },
      { lat: 10, lon: 0.001, time: 60 },
    ]),
  )
  assert.equal(grade(flat, 10), 0)
})

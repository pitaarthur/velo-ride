import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTrack, sample } from '../src/track.js'
const points = [
  { lat: 17, lon: 102, time: 100, alt: 211, d: 0, v: 5, hr: 120 },
  { lat: 17, lon: 102.001, time: 105, alt: 217, d: 35, v: 9 },
  { lat: 17, lon: 102.001, time: 205, alt: 217, d: 35, v: 0 },
  { lat: 17, lon: 102.002, time: 210, alt: 215, d: 72, v: 4 },
]
test('Replay interpolates location, distance and measurements on the device clock', () => {
  const tr = buildTrack(points)
  const p = sample(tr, 2.5, true)
  assert.equal(p.d, 17.5)
  assert.equal(p.lon, 102.0005)
  assert.equal(p.v, 7)
  assert.equal(p.alt, 214)
  assert.equal(tr.high, 1)
  assert.equal(tr.ascent, 6)
  assert.equal(sample(tr, 999, true).d, 72)
})
test('Playback skips gaps or holds position without fabricating sensor data', () => {
  const tr = buildTrack(points)
  assert.equal(tr.elapsed, 110)
  assert.equal(tr.duration, 11)
  const p = sample(tr, 75, false)
  assert.equal(p.d, 35)
  assert.equal(p.v, 0)
  assert.equal(p.hr, undefined)
  assert.equal(p.paused, true)
  assert.equal(sample(tr, 6, true).t, 105)
  assert.equal(sample(tr, 8, true).d, sample(tr, 107, false).d)
})
test('FIT session totals calibrate the active clock and distance', () => {
  const tr = buildTrack(points, { total_distance: 73, total_timer_time: 10, total_ascent: 5 })
  assert.equal(tr.duration, 10)
  assert.equal(tr.ascent, 5)
  assert.equal(sample(tr, 10, true).d, 73)
  assert.equal(sample(tr, 10, true).t, 110)
})
test('Missing elevation, duplicate times and invalid locations', () => {
  const tr = buildTrack([
    { time: 1, lat: 0, lon: 0 },
    { time: 1, lat: 1, lon: 0 },
    { time: 2, lat: 0, lon: 0.001 },
  ])
  assert.equal(tr.points.length, 2)
  assert.equal(tr.hasAltitude, false)
  assert.ok(tr.length > 111 && tr.length < 112)
  assert.throws(() => buildTrack([{ time: 1, lat: 90, lon: 0 }]))
})
test('sample exposes recorded power and cadence when present', () => {
  const tr = buildTrack([
    { time: 10, lat: 17, lon: 102, alt: 200, power: 190, cadence: 85 },
    { time: 15, lat: 17.001, lon: 102, alt: 202, power: 210, cadence: 90 },
  ])
  assert.equal(tr.hasPower, true)
  assert.equal(tr.hasCadence, true)
  const p = sample(tr, 4, true)
  assert.equal(p.power, 210)
  assert.equal(p.cadence, 90)
})

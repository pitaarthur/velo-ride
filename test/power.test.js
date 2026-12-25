import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTrack } from '../src/track.js'
import { enrichTrackPower, estimatePowerAtPoint } from '../src/power.js'
import { DEFAULT_PROFILE, normalizeProfile } from '../src/profile.js'

test('estimatePowerAtPoint increases with grade, speed, and rider weight', () => {
  const flat = estimatePowerAtPoint({ speed: 8.33, grade: 0, profile: DEFAULT_PROFILE })
  const climb = estimatePowerAtPoint({ speed: 8.33, grade: 0.05, profile: DEFAULT_PROFILE })
  const heavyProfile = normalizeProfile({ ...DEFAULT_PROFILE, riderWeightKg: 90 })
  const heavyClimb = estimatePowerAtPoint({ speed: 8.33, grade: 0.05, profile: heavyProfile })
  const coast = estimatePowerAtPoint({ speed: 10, grade: -0.08, profile: DEFAULT_PROFILE })

  assert.ok(flat > 80 && flat < 250)
  assert.ok(climb > flat * 2)
  assert.ok(heavyClimb > climb)
  assert.equal(coast, 0)
  assert.equal(estimatePowerAtPoint({ speed: 0, grade: 0.05, profile: DEFAULT_PROFILE }), 0)
})

test('enrichTrackPower estimates watts when GPX/FIT has no power meter data', () => {
  const pts = Array.from({ length: 40 }, (_, i) => ({
    lat: 17 + i * 0.0001,
    lon: 102,
    time: 1000 + i,
    alt: 200 + i * 0.1,
    v: 8,
  }))
  const tr = buildTrack(pts)
  const summary = enrichTrackPower(tr, DEFAULT_PROFILE)
  assert.equal(summary.powerSource, 'estimated')
  assert.equal(tr.hasPower, false)
  assert.ok(summary.avgPower > 50)
  assert.ok(summary.maxPower >= summary.avgPower)
  assert.ok(summary.normalizedPower > 0)
  assert.ok(summary.workKj > 0)
  assert.ok(summary.estCalories === summary.workKj)
  assert.ok(summary.avgWkg > 0)
  assert.ok(summary.intensityFactor !== null)
  assert.ok(summary.tss !== null)
})

test('enrichTrackPower preserves recorded power meter data and cadence', () => {
  const pts = Array.from({ length: 40 }, (_, i) => ({
    lat: 17 + i * 0.0001,
    lon: 102,
    time: 2000 + i,
    alt: 200,
    v: 8.5,
    power: 210,
    cadence: 88,
  }))
  const tr = buildTrack(pts)
  const summary = enrichTrackPower(tr, DEFAULT_PROFILE)
  assert.equal(summary.powerSource, 'recorded')
  assert.equal(tr.hasPower, true)
  assert.equal(tr.hasCadence, true)
  assert.equal(summary.avgPower, 210)
  assert.equal(summary.maxPower, 210)
  assert.equal(summary.avgCadence, 88)
  assert.equal(summary.avgWkg, 3)
})

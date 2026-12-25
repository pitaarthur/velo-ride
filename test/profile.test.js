import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_PROFILE,
  airDensity,
  estimateCdA,
  loadProfile,
  normalizeProfile,
  rollingResistance,
  totalMass,
} from '../src/profile.js'

test('default profile uses SPPC Aero Road preset with tan-wall tires', () => {
  assert.equal(DEFAULT_PROFILE.bikeType, 'aero')
  assert.equal(DEFAULT_PROFILE.kitPreset, 'sppc')
  assert.equal(DEFAULT_PROFILE.sleeve, 'long')
  assert.equal(DEFAULT_PROFILE.tireWall, 'tan')
  assert.equal(DEFAULT_PROFILE.jerseyText, 'SPPC')
  assert.equal(totalMass(DEFAULT_PROFILE), 80)
})

test('normalizeProfile clamps out-of-range values and falls back on invalid enums', () => {
  const p = normalizeProfile({
    heightCm: 999,
    riderWeightKg: 10,
    bikeWeightKg: 50,
    gearWeightKg: -5,
    bikeType: 'rocket',
    position: 'standing',
    frameColor: 'not-a-hex',
  })
  assert.equal(p.heightCm, 210)
  assert.equal(p.riderWeightKg, 35)
  assert.equal(p.bikeWeightKg, 20)
  assert.equal(p.gearWeightKg, 0)
  assert.equal(p.bikeType, 'aero')
  assert.equal(p.position, 'hoods')
  assert.equal(p.frameColor, DEFAULT_PROFILE.frameColor)
})

test('aero drops has lower CdA than upright MTB, and Crr increases from aero to mtb', () => {
  const aeroDrops = normalizeProfile({ bikeType: 'aero', position: 'drops' })
  const mtbUpright = normalizeProfile({ bikeType: 'mtb', position: 'upright' })
  assert.ok(estimateCdA(aeroDrops) < estimateCdA(mtbUpright))
  assert.ok(rollingResistance(aeroDrops) < rollingResistance({ bikeType: 'road' }))
  assert.ok(rollingResistance({ bikeType: 'road' }) < rollingResistance({ bikeType: 'gravel' }))
  assert.ok(rollingResistance({ bikeType: 'gravel' }) < rollingResistance(mtbUpright))
})

test('airDensity decreases with higher altitude and higher temperature', () => {
  const seaCool = airDensity(10, 0)
  const seaHot = airDensity(35, 0)
  const highAlt = airDensity(10, 2000)
  assert.ok(seaHot < seaCool)
  assert.ok(highAlt < seaCool)
  assert.equal(airDensity(undefined, undefined), 1.225)
})

test('loadProfile falls back safely in Node without localStorage', () => {
  const p = loadProfile()
  assert.deepEqual(p, DEFAULT_PROFILE)
})

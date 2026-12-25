import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, newRide, routes, elevation, grade } from '../src/ride.js'

function moving(route = routes[0], power = 160) {
  return { ...newRide(route, power), status: 'riding' }
}
test('stopped clock, no rollback and stable braking', () => {
  const r = newRide(routes[0])
  advance(r, 2)
  assert.equal(r.time, 0)
  r.status = 'riding'
  advance(r, 5)
  assert.ok(r.speed > 0)
  r.status = 'paused'
  const before = { ...r }
  advance(r, 4)
  assert.deepEqual(r, before)
  r.status = 'riding'
  advance(r, 4, true)
  assert.equal(r.speed, 0)
  const d = r.distance
  advance(r, 5, true)
  assert.equal(r.distance, d)
})
test('more power increases speed, coasting on a climb slows the bicycle', () => {
  const slow = moving(),
    fast = moving(routes[0], 300)
  advance(slow, 10)
  advance(fast, 10)
  assert.ok(slow.speed < fast.speed)
  slow.power = 0
  const v = slow.speed
  advance(slow, 1)
  assert.ok(slow.speed < v)
})
test('downhill coasting and uphill resistance', () => {
  const up = moving(routes[0], 0),
    down = moving(routes[0], 0)
  up.speed = down.speed = 5
  up.distance = 150
  down.distance = 350
  advance(up, 2)
  advance(down, 2)
  assert.ok(up.speed < 5 && down.speed > 5)
})
for (const route of routes) {
  test(route.name + ' road interpolates checkpoints and has a finite grade', () => {
    route.heights.forEach((h, i) => assert.equal(elevation(route, i * 100), h))
    for (let i = 0; i <= route.length; i++) assert.ok(Math.abs(grade(route, i)) < 0.16)
  })
  test(route.name + ' can be completed at default power', () => {
    const r = moving(route)
    advance(r, 3600)
    assert.equal(r.status, 'finished')
    assert.equal(r.distance, route.length)
    assert.equal(r.speed, 0)
    const t = r.time
    advance(r, 5)
    assert.equal(r.time, t)
  })
}
test('heavier rider climbs slower and aero position is faster at equal power', () => {
  const light = { ...newRide(routes[2], 220, { riderWeightKg: 60, bikeWeightKg: 7.5 }), status: 'riding' }
  const heavy = { ...newRide(routes[2], 220, { riderWeightKg: 90, bikeWeightKg: 10 }), status: 'riding' }
  advance(light, 30)
  advance(heavy, 30)
  assert.ok(light.distance > heavy.distance)

  const aero = { ...newRide(routes[1], 200, { bikeType: 'aero', position: 'drops' }), status: 'riding' }
  const mtb = { ...newRide(routes[1], 200, { bikeType: 'mtb', position: 'upright' }), status: 'riding' }
  advance(aero, 30)
  advance(mtb, 30)
  assert.ok(aero.distance > mtb.distance)
})

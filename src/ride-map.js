import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { sample } from './track.js'

// Retry a truncated image once. Cancel obsolete tiles when the camera moves.
maplibregl.addProtocol('cloudless', async ({ url }, { signal }) => {
  const endpoint = url.replace('cloudless://', 'https://')
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(endpoint, { signal, cache: attempt ? 'reload' : 'default' })
      if (!r.ok) throw Error('Satellite tile HTTP ' + r.status)
      const blob = await r.blob()
      const data =
        typeof createImageBitmap === 'function'
          ? await createImageBitmap(blob)
          : await blob.arrayBuffer()
      return { data, cacheControl: r.headers.get('cache-control'), expires: r.headers.get('expires') }
    } catch (error) {
      if (signal.aborted || attempt) throw error
    }
  }
})
const coords = (p) => [p.lon, p.lat]
const osm = (id, type, layer, paint, options = {}) => ({
  id,
  type,
  source: 'osm',
  'source-layer': layer,
  paint,
  ...options,
})
const ramp = (a, b) => ['interpolate', ['linear'], ['zoom'], 9, a, 16, b]
const mainRoad = [
  'in',
  ['get', 'class'],
  ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']],
]
const textStyle = { 'text-color': '#ffffff', 'text-halo-color': '#17282d', 'text-halo-width': 1.35 }
const name = {
  'text-field': ['coalesce', ['get', 'name:th'], ['get', 'name'], ['get', 'name:en']],
  'text-font': ['Noto Sans Regular'],
}
const dem = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 12,
  attribution:
    '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain © Mapzen</a>',
}
function style() {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      imagery: {
        type: 'raster',
        tiles: [
          'cloudless://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg',
        ],
        tileSize: 256,
        maxzoom: 14,
        attribution:
          '<a href="https://s2maps.eu/">Sentinel-2 cloudless 2024 by EOX</a> · Modified Copernicus data 2024',
      },
      relief: dem,
      shading: { ...dem, maxzoom: 11 },
    },
    sky: {
      'sky-color': '#82c0e5',
      'horizon-color': '#deedf2',
      'fog-color': '#cddce3',
      'fog-ground-blend': 0.35,
      'horizon-fog-blend': 0.45,
      'sky-horizon-blend': 0.68,
    },
    layers: [
      { id: 'base', type: 'background', paint: { 'background-color': '#9ea88d' } },
      osm('cover', 'fill', 'landcover', {
        'fill-color': ['match', ['get', 'class'], 'wood', '#487958', 'grass', '#8da776', '#a8b593'],
      }),
      osm('land', 'fill', 'landuse', {
        'fill-color': [
          'match',
          ['get', 'class'],
          'residential',
          '#c9c3b0',
          'industrial',
          '#bdac9b',
          '#aebd96',
        ],
      }),
      osm('water', 'fill', 'water', { 'fill-color': '#5ca2c1' }),
      {
        id: 'satellite',
        type: 'raster',
        source: 'imagery',
        paint: {
          'raster-saturation': 0.18,
          'raster-contrast': 0.12,
          'raster-brightness-max': 0.9,
          'raster-fade-duration': 160,
        },
      },
      {
        id: 'shade',
        type: 'hillshade',
        source: 'shading',
        paint: {
          'hillshade-exaggeration': 0.72,
          'hillshade-shadow-color': '#142840',
          'hillshade-highlight-color': '#fffadc',
        },
      },
      osm(
        'streams',
        'line',
        'waterway',
        { 'line-color': '#79bdd5', 'line-width': ramp(0.3, 2), 'line-opacity': 0.68 },
        { minzoom: 12 },
      ),
      osm(
        'small',
        'line',
        'transportation',
        { 'line-color': '#fffee2', 'line-opacity': 0.58, 'line-width': ramp(0.16, 2.4) },
        {
          minzoom: 11,
          filter: [
            'in',
            ['get', 'class'],
            ['literal', ['minor', 'service', 'track', 'street', 'path']],
          ],
        },
      ),
      osm(
        'casing',
        'line',
        'transportation',
        { 'line-color': '#222b32', 'line-opacity': 0.58, 'line-width': ramp(1.4, 6) },
        { filter: mainRoad },
      ),
      osm(
        'roads',
        'line',
        'transportation',
        { 'line-color': '#fff7d4', 'line-width': ramp(0.55, 4), 'line-opacity': 0.82 },
        { filter: mainRoad },
      ),
      osm(
        'buildings',
        'fill-extrusion',
        'building',
        {
          'fill-extrusion-color': '#d8d3c5',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5],
          'fill-extrusion-opacity': 0.83,
        },
        { minzoom: 14.4 },
      ),
      osm('street', 'symbol', 'transportation_name', textStyle, {
        minzoom: 12,
        layout: { ...name, 'symbol-placement': 'line', 'text-size': 12, 'symbol-spacing': 320 },
      }),
      osm('town', 'symbol', 'place', textStyle, {
        minzoom: 6,
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['city', 'town', 'village', 'suburb', 'hamlet', 'neighbourhood']],
        ],
        layout: {
          ...name,
          'text-padding': 14,
          'text-size': ['match', ['get', 'class'], 'city', 19, 'town', 16, 12],
          'symbol-sort-key': ['match', ['get', 'class'], 'city', 1, 'town', 2, 'village', 3, 4],
        },
      }),
    ],
  }
}
function symbol(className, html) {
  const el = document.createElement('div')
  el.className = className
  el.innerHTML = html
  return new maplibregl.Marker({ element: el, anchor: className === 'rider' ? 'center' : 'bottom' })
}

export function createMap(container, callbacks) {
  const map = new maplibregl.Map({
    container,
    style: style(),
    center: [102.74, 17.3],
    zoom: 9.5,
    maxZoom: 18,
    maxPitch: 78,
    attributionControl: false,
    renderWorldCopies: false,
    canvasContextAttributes: { antialias: true },
  })
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right')
  let track,
    pos,
    ready = false,
    following = false,
    terrain = true,
    satellite = true,
    overview = true,
    progress = -1,
    scale = 3,
    autoFollow = true
  const rider = symbol('rider', '<svg viewBox="0 0 24 24"><path d="M12 2L21 21 12 17 3 21Z"/></svg>')
  const peak = symbol(
    'summit',
    '<button title="ไปยังจุดสูงสุด"><svg viewBox="0 0 24 24"><path d="M2 20L10 4 15 13 18 9 23 20Z"/></svg><span></span></button>',
  )
  peak.getElement().onclick = (e) => {
    e.stopPropagation()
    callbacks.seek(track.points[track.high])
  }
  const end = symbol('endpoint', '<span>🏁</span>')
  const errors = new Set()
  let course = null,
    contextAt = -Infinity,
    miniUpdated = 0
  // Reuse the OSM tiles already visible in the small moving map.
  function loadStreets() {
    if (!course || !ready || !pos || map.getZoom() < 14 || Math.abs(contextAt - pos.d) < 120) return
    const streets = map.querySourceFeatures('osm', { sourceLayer: 'transportation' })
    if (!streets.length && !map.areTilesLoaded()) return
    const x = course.x(pos.lon),
      z = course.z(pos.lat)
    const roads = []
    for (const f of streets) {
      if (
        ![
          'motorway',
          'trunk',
          'primary',
          'secondary',
          'tertiary',
          'minor',
          'service',
          'street',
        ].includes(f.properties.class)
      )
        continue
      const geom = f.geometry
      const lines = geom.type === 'MultiLineString' ? geom.coordinates : [geom.coordinates]
      for (const l of lines) {
        if (!Array.isArray(l[0])) continue
        const line = l.map(([u, v]) => [course.x(u), course.z(v)])
        if (line.some(([u, v]) => Math.abs(u - x) < 300 && Math.abs(v - z) < 300)) roads.push(line)
      }
    }
    const urban = roads.length > 14
    contextAt = pos.d
    callbacks.streets({ urban, roads })
  }
  map.on('idle', loadStreets)
  map.on('sourcedata', (e) => {
    if (course && e.sourceId === 'osm' && e.isSourceLoaded) loadStreets()
  })
  map.on('error', (e) => {
    if (e.error?.status === 404 && e.sourceId === 'osm') return
    console.warn(e.sourceId, e.error?.message)
    if (e.sourceId && !errors.has(e.sourceId)) {
      errors.add(e.sourceId)
      callbacks.warning(
        e.sourceId === 'imagery'
          ? 'ภาพดาวเทียมบางส่วนโหลดไม่ได้'
          : e.sourceId === 'osm'
            ? 'ข้อมูลถนนบางส่วนโหลดไม่ได้'
            : 'ข้อมูลความสูงบางส่วนโหลดไม่ได้',
      )
    }
  })
  map.on('style.load', () => {
    map.setTerrain({ source: 'relief', exaggeration: scale })
    ready = true
    if (track) drawTrack()
  })
  for (const event of ['dragstart', 'rotatestart', 'pitchstart', 'zoomstart']) {
    map.on(event, (e) => {
      if (e.originalEvent) free()
    })
  }
  function free() {
    following = false
    overview = false
    callbacks.mode('free')
  }
  map.on('rotate', () => callbacks.bearing(map.getBearing()))
  function fit() {
    if (!track) return
    if (course) return
    overview = true
    following = false
    callbacks.mode('overview')
    const w = container.clientWidth,
      h = container.clientHeight
    const small = w < 760
    const box = track.points.reduce((b, p) => b.extend(coords(p)), new maplibregl.LngLatBounds())
    const left = small ? 52 : 345,
      right = small ? 66 : 137
    const top = h < 590 ? 110 : small ? 172 : 90,
      bottom = h < 590 ? 120 : small ? 185 : 186
    const padding = { top, bottom, left, right }
    const bearing = small ? 0 : -43
    const cam = map.cameraForBounds(box, { padding, bearing, maxZoom: 16 })
    if (!cam) return
    map.stop()
    map.jumpTo({ center: cam.center, zoom: cam.zoom, bearing, pitch: terrain ? 46 : 0 })
    // Fit the projected track itself and leave space for the replay controls.
    for (let n = 0; n < 3; n++) {
      let x1 = Infinity,
        y1 = Infinity,
        x2 = -Infinity,
        y2 = -Infinity
      for (
        let i = 0;
        i < track.points.length;
        i += Math.max(1, Math.floor(track.points.length / 500))
      ) {
        const { x, y } = map.project(coords(track.points[i]))
        x1 = Math.min(x1, x)
        x2 = Math.max(x2, x)
        y1 = Math.min(y1, y)
        y2 = Math.max(y2, y)
      }
      const scale = Math.min((w - left - right) / (x2 - x1), (h - top - bottom) / (y2 - y1))
      if (!Number.isFinite(scale) || scale <= 0) break
      const center = map.unproject([(x1 + x2 - left + right) / 2, (y1 + y2 - top + bottom) / 2])
      map.jumpTo({ center, zoom: Math.min(16, map.getZoom() + Math.log2(scale) * 0.86) })
    }
  }
  function drawTrack() {
    const data = {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: track.points.map(coords) },
      properties: {},
    }
    if (map.getSource('ride')) map.getSource('ride').setData(data)
    else {
      map.addSource('ride', { type: 'geojson', data, lineMetrics: true, tolerance: 0.12 })
      const line = (id, paint) =>
        map.addLayer({
          id,
          type: 'line',
          source: 'ride',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint,
        })
      line('outline', { 'line-color': '#182231', 'line-width': ramp(6.5, 11), 'line-opacity': 0.88 })
      line('path', { 'line-color': '#ffdb17', 'line-width': ramp(3.5, 7.5) })
    }
    progress = -1
    const summit = track.points[track.high]
    peak.getElement().querySelector('span').textContent = Math.round(summit.alt) + ' m'
    peak.remove()
    if (track.hasAltitude && track.hi - track.lo > 2) peak.setLngLat(coords(summit)).addTo(map)
    end.setLngLat(coords(track.points.at(-1))).addTo(map)
    rider.setLngLat(coords(pos)).addTo(map)
    fit()
    update(pos)
    callbacks.ready()
  }
  function heading(p) {
    const a = sample(track, p.active - 5, true),
      b = sample(track, p.active + 6, true)
    return (
      (Math.atan2((b.lon - a.lon) * Math.cos((p.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI
    )
  }
  function follow() {
    if (!track) return
    following = true
    overview = false
    callbacks.mode('follow')
    map.stop()
    map.jumpTo({
      center: coords(pos),
      zoom: course ? 14.55 : 14.2,
      bearing: heading(pos),
      pitch: course ? 0 : terrain ? 65 : 0,
    })
  }
  function update(point, seek = false) {
    pos = point
    if (!ready || !map.getLayer('path')) return
    if (course && !seek && performance.now() - miniUpdated < 150) return
    miniUpdated = performance.now()
    const dir = heading(pos)
    const fraction = pos.d / track.length
    if (Math.abs(progress - fraction) > 0.00024 || seek || fraction === 1) {
      progress = fraction
      map.setPaintProperty('path', 'line-gradient', [
        'step',
        ['line-progress'],
        '#4de6f4',
        fraction,
        '#ffdb17',
      ])
    }
    const ll = coords(pos)
    if (following) {
      const bearing = map.getBearing()
      const delta = ((dir - bearing + 540) % 360) - 180
      map.jumpTo({ center: ll, bearing: seek ? dir : bearing + delta * 0.093 })
    }
    rider.setLngLat(ll).setRotation(dir - map.getBearing())
    const a = map.project(ll),
      b = map.project(coords(track.points.at(-1)))
    end.getElement().hidden = Math.hypot(a.x - b.x, a.y - b.y) < 42
  }
  map.on('move', () => {
    if (pos && !following) {
      rider.setRotation(heading(pos) - map.getBearing())
      const a = map.project(coords(pos)),
        b = map.project(coords(track.points.at(-1)))
      end.getElement().hidden = Math.hypot(a.x - b.x, a.y - b.y) < 42
    }
  })
  map.on('resize', () => {
    if (overview) fit()
  })
  return {
    cycling(next, p) {
      course = next
      pos = p
      contextAt = -Infinity
      map.resize()
      const credit = container.querySelector('details.maplibregl-ctrl-attrib')
      if (credit && credit.open === !!course) credit.querySelector('summary').click()
      peak.getElement().hidden = !!course
      if (ready) {
        map.setTerrain(!course && terrain ? { source: 'relief', exaggeration: scale } : null)
        map.setLayoutProperty('buildings', 'visibility', course ? 'none' : 'visible')
        follow()
        update(pos, true)
        loadStreets()
      }
    },
    setTrack(data) {
      track = data
      autoFollow = true
      pos = sample(track, 0, true)
      if (ready) drawTrack()
    },
    update,
    fit(user = false) {
      autoFollow = !user
      fit()
    },
    follow,
    start() {
      if (overview && autoFollow) follow()
    },
    zoom(by) {
      free()
      map.zoomTo(map.getZoom() + by, { duration: 260 })
    },
    north() {
      free()
      map.resetNorth()
    },
    satellite() {
      satellite = !satellite
      map.setLayoutProperty('satellite', 'visibility', satellite ? 'visible' : 'none')
      map.setPaintProperty('small', 'line-opacity', satellite ? 0.58 : 1)
      return satellite
    },
    scale() {
      scale = scale === 3 ? 1 : 3
      map.setTerrain({ source: 'relief', exaggeration: scale })
      return scale
    },
    terrain() {
      terrain = !terrain
      map.setTerrain(terrain ? { source: 'relief', exaggeration: scale } : null)
      if (overview) fit()
      else map.easeTo({ pitch: terrain ? 65 : 0, duration: 450 })
      return terrain
    },
  }
}

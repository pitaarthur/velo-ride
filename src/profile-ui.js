import {
  BIKE_TYPES,
  KIT_PRESETS,
  POSITIONS,
  estimateCdA,
  normalizeProfile,
  resetProfile,
  rollingResistance,
  saveProfile,
  totalMass,
} from './profile.js'
import './profile.css'

export function createProfileDialog({ getProfile, onChange }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'profile-dialog'
  dialog.setAttribute('aria-label', 'Rider & Bike Profile')
  document.body.appendChild(dialog)

  let draft = normalizeProfile(getProfile())

  function updateMetrics() {
    const mass = totalMass(draft)
    const cda = estimateCdA(draft)
    const crr = rollingResistance(draft)
    const ftpWkg = draft.ftpW > 0 ? (draft.ftpW / draft.riderWeightKg).toFixed(2) : '—'
    const el = (id) => dialog.querySelector('#' + id)
    if (el('pf-mass')) el('pf-mass').textContent = mass.toFixed(1) + ' kg'
    if (el('pf-cda')) el('pf-cda').textContent = cda.toFixed(3) + ' m²'
    if (el('pf-crr')) el('pf-crr').textContent = crr.toFixed(4)
    if (el('pf-ftpwkg')) el('pf-ftpwkg').textContent = ftpWkg === '—' ? '—' : ftpWkg + ' W/kg'
  }

  function render() {
    dialog.innerHTML = `
      <div class="pf-head">
        <h2>Rider &amp; Bike Profile · นักปั่นและจักรยาน</h2>
        <button type="button" id="pf-close" aria-label="Close">×</button>
      </div>
      <div class="pf-body">
        <div class="pf-metrics">
          <div><span>Total Mass</span><strong id="pf-mass"></strong></div>
          <div><span>CdA (Aero)</span><strong id="pf-cda"></strong></div>
          <div><span>Crr (Rolling)</span><strong id="pf-crr"></strong></div>
          <div><span>FTP W/kg</span><strong id="pf-ftpwkg"></strong></div>
        </div>

        <div class="pf-section">
          <h3>Rider &amp; Weight</h3>
          <div class="pf-grid three">
            <label class="pf-field">Height (cm)
              <input type="number" id="pf-height" min="140" max="210" step="1" value="${draft.heightCm}" />
            </label>
            <label class="pf-field">Rider (kg)
              <input type="number" id="pf-riderW" min="35" max="150" step="0.5" value="${draft.riderWeightKg}" />
            </label>
            <label class="pf-field">FTP (W, optional)
              <input type="number" id="pf-ftp" min="0" max="800" step="5" value="${draft.ftpW}" />
            </label>
          </div>
          <div class="pf-grid">
            <label class="pf-field">Bike Weight (kg)
              <input type="number" id="pf-bikeW" min="5" max="20" step="0.1" value="${draft.bikeWeightKg}" />
            </label>
            <label class="pf-field">Gear / Kit / Water (kg)
              <input type="number" id="pf-gearW" min="0" max="10" step="0.1" value="${draft.gearWeightKg}" />
            </label>
          </div>
        </div>

        <div class="pf-section">
          <h3>Bike Setup</h3>
          <div class="pf-chips" id="pf-bikes">
            ${Object.entries(BIKE_TYPES)
              .map(
                ([key, b]) =>
                  `<button type="button" class="pf-chip ${draft.bikeType === key ? 'active' : ''}" data-bike="${key}">${b.label}</button>`,
              )
              .join('')}
          </div>
          <div class="pf-grid three">
            <label class="pf-field">Frame Color
              <input type="color" id="pf-frame" value="${draft.frameColor}" />
            </label>
            <label class="pf-field">Tire Sidewall
              <select id="pf-tireWall">
                <option value="tan" ${draft.tireWall === 'tan' ? 'selected' : ''}>Tan Wall</option>
                <option value="black" ${draft.tireWall === 'black' ? 'selected' : ''}>Black</option>
              </select>
            </label>
            <label class="pf-field">Position
              <select id="pf-pos">
                ${Object.entries(POSITIONS)
                  .map(
                    ([k, pos]) =>
                      `<option value="${k}" ${draft.position === k ? 'selected' : ''}>${pos.label}</option>`,
                  )
                  .join('')}
              </select>
            </label>
          </div>
          <div class="pf-checks">
            <label><input type="checkbox" id="pf-bag" ${draft.saddleBag ? 'checked' : ''} /> Saddle bag</label>
            <label><input type="checkbox" id="pf-cage" ${draft.bottleCage ? 'checked' : ''} /> Bottle cage</label>
          </div>
        </div>

        <div class="pf-section">
          <h3>Outfit / Kit Presets</h3>
          <div class="pf-chips" id="pf-kits">
            ${Object.entries(KIT_PRESETS)
              .map(
                ([key, kit]) =>
                  `<button type="button" class="pf-chip ${draft.kitPreset === key ? 'active' : ''}" data-kit="${key}">${kit.label}</button>`,
              )
              .join('')}
          </div>
          <div class="pf-grid three">
            <label class="pf-field">Jersey
              <input type="color" id="pf-jersey" value="${draft.jerseyColor}" />
            </label>
            <label class="pf-field">Shoulder / Top
              <input type="color" id="pf-jerseyTop" value="${draft.jerseyTopColor}" />
            </label>
            <label class="pf-field">Shorts / Bib
              <input type="color" id="pf-shorts" value="${draft.shortsColor}" />
            </label>
            <label class="pf-field">Helmet
              <input type="color" id="pf-helmet" value="${draft.helmetColor}" />
            </label>
            <label class="pf-field">Socks
              <input type="color" id="pf-socks" value="${draft.socksColor}" />
            </label>
            <label class="pf-field">Shoes
              <input type="color" id="pf-shoes" value="${draft.shoesColor}" />
            </label>
          </div>
          <div class="pf-grid">
            <label class="pf-field">Sleeves
              <select id="pf-sleeve">
                <option value="long" ${draft.sleeve === 'long' ? 'selected' : ''}>Long Sleeve</option>
                <option value="short" ${draft.sleeve === 'short' ? 'selected' : ''}>Short Sleeve</option>
              </select>
            </label>
            <label class="pf-field">Jersey Text
              <input type="text" id="pf-text" maxlength="8" placeholder="SPPC" value="${draft.jerseyText}" />
            </label>
          </div>
        </div>
      </div>
      <div class="pf-foot">
        <button type="button" class="pf-btn" id="pf-reset">Reset Default (SPPC)</button>
        <div>
          <button type="button" class="pf-btn" id="pf-cancel">Cancel</button>
          <button type="button" class="pf-btn primary" id="pf-save">Save &amp; Apply</button>
        </div>
      </div>
    `
    updateMetrics()

    const q = (id) => dialog.querySelector('#' + id)
    q('pf-close').onclick = () => dialog.close()
    q('pf-cancel').onclick = () => dialog.close()
    q('pf-reset').onclick = () => {
      draft = resetProfile()
      render()
    }
    q('pf-save').onclick = () => {
      const saved = saveProfile(draft)
      onChange(saved)
      dialog.close()
    }

    const bindNum = (id, key) => {
      q(id).oninput = (e) => {
        draft = normalizeProfile({ ...draft, [key]: e.target.value })
        updateMetrics()
      }
    }
    bindNum('pf-height', 'heightCm')
    bindNum('pf-riderW', 'riderWeightKg')
    bindNum('pf-bikeW', 'bikeWeightKg')
    bindNum('pf-gearW', 'gearWeightKg')
    bindNum('pf-ftp', 'ftpW')

    const bindVal = (id, key, markCustomKit = false) => {
      q(id).oninput = (e) => {
        draft = normalizeProfile({
          ...draft,
          [key]: e.target.value,
          ...(markCustomKit ? { kitPreset: 'custom' } : {}),
        })
        updateMetrics()
      }
    }
    bindVal('pf-frame', 'frameColor')
    bindVal('pf-tireWall', 'tireWall')
    bindVal('pf-pos', 'position')
    bindVal('pf-jersey', 'jerseyColor', true)
    bindVal('pf-jerseyTop', 'jerseyTopColor', true)
    bindVal('pf-shorts', 'shortsColor', true)
    bindVal('pf-helmet', 'helmetColor', true)
    bindVal('pf-socks', 'socksColor', true)
    bindVal('pf-shoes', 'shoesColor', true)
    bindVal('pf-sleeve', 'sleeve', true)
    bindVal('pf-text', 'jerseyText', true)

    q('pf-bag').onchange = (e) => {
      draft = { ...draft, saddleBag: e.target.checked }
    }
    q('pf-cage').onchange = (e) => {
      draft = { ...draft, bottleCage: e.target.checked }
    }

    dialog.querySelectorAll('[data-bike]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.bike
        draft = normalizeProfile({ ...draft, bikeType: key, bikeWeightKg: BIKE_TYPES[key].weight })
        render()
      }
    })
    dialog.querySelectorAll('[data-kit]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.kit
        draft = normalizeProfile({ ...draft, ...KIT_PRESETS[key], kitPreset: key })
        render()
      }
    })
  }

  dialog.onclick = (e) => {
    if (e.target === dialog) {
      const { left, right, top, bottom } = dialog.getBoundingClientRect()
      if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) dialog.close()
    }
  }

  return {
    open() {
      draft = normalizeProfile(getProfile())
      render()
      dialog.showModal()
    },
    close() {
      dialog.close()
    },
  }
}

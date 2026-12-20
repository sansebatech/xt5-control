// Widgets interactivos del sitio (sin imágenes generadas): cockpit/simulador de
// autonomía con el modelo físico real y demo del descubrimiento del EROBOT.

export function cockpitDemo(lang) {
  const es = lang === 'es';
  const t = es
    ? {
        tag: 'XT5 · MODELO FÍSICO',
        rainBadge: 'Lluvia activa',
        speed: 'Velocidad sostenida',
        battery: 'Batería',
        range: 'Autonomía total',
        reserve: 'Hasta la reserva (15 %)',
        usable: 'Batería útil',
        note: 'Asfalto plano, 20 °C, sin viento ni semáforos.',
        noteRain: 'Con lluvia: +16 % de rodadura, −6 % de eficiencia y −5 % de velocidad.',
        ctrlBattery: 'Batería',
        ctrlWeight: 'Peso total (scooter + conductor + carga)',
        ctrlSpeed: 'Velocidad',
        ctrlRain: 'Lluvia moderada',
        speedGroup: 'Velocidad sostenida',
        dialAria: 'Consumo estimado en Wh/km',
      }
    : {
        tag: 'XT5 · PHYSICS MODEL',
        rainBadge: 'Rain on',
        speed: 'Sustained speed',
        battery: 'Battery',
        range: 'Total range',
        reserve: 'Before reserve (15%)',
        usable: 'Usable battery',
        note: 'Flat asphalt, 20 °C, no wind, no traffic lights.',
        noteRain: 'With rain: +16% rolling, −6% efficiency and −5% speed.',
        ctrlBattery: 'Battery',
        ctrlWeight: 'Total weight (scooter + rider + cargo)',
        ctrlSpeed: 'Speed',
        ctrlRain: 'Moderate rain',
        speedGroup: 'Sustained speed',
        dialAria: 'Estimated consumption in Wh/km',
      };
  const speeds = [15, 25, 35, 50];
  return `
      <div class="cockpit" data-cockpit>
        <div class="cockpit__display">
          <div class="cockpit__top">
            <span class="cockpit__tag">${t.tag}</span>
            <span class="cockpit__rain" data-cockpit-rainbadge hidden>${t.rainBadge}</span>
          </div>
          <div class="cockpit__grid">
            <div>
              <span class="cockpit__label">${t.speed}</span>
              <strong class="cockpit__big"><span data-cockpit-speed>25</span><small>km/h</small></strong>
            </div>
            <div>
              <span class="cockpit__label">${t.battery}</span>
              <strong class="cockpit__big"><span data-cockpit-batt>87</span><small>%</small></strong>
              <div class="cockpit__cells" data-cockpit-cells aria-hidden="true"></div>
            </div>
          </div>
          <div class="cockpit__dial">
            <svg viewBox="0 0 260 142" role="img" aria-label="${t.dialAria}">
              <path d="M28 122 A102 102 0 0 1 232 122" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10" stroke-linecap="round"/>
              <path data-cockpit-arc d="M28 122 A102 102 0 0 1 232 122" fill="none" stroke="#ff6a1a" stroke-width="10" stroke-linecap="round" stroke-dasharray="320.4" stroke-dashoffset="222"/>
              <path d="M28 122 A102 102 0 0 1 232 122" fill="none" stroke="rgba(127,215,255,.35)" stroke-width="1.5" stroke-dasharray="2 9" transform="translate(0 12)"/>
            </svg>
            <div class="cockpit__dial-value">
              <strong data-cockpit-wh>13,7</strong>
              <span>Wh/km</span>
            </div>
          </div>
          <div class="cockpit__stats">
            <div><span class="cockpit__label">${t.range}</span><b><span data-cockpit-range>41,3</span> km</b></div>
            <div><span class="cockpit__label">${t.reserve}</span><b><span data-cockpit-reserve>34,2</span> km</b></div>
            <div><span class="cockpit__label">${t.usable}</span><b><span data-cockpit-usable>564</span> Wh</b></div>
          </div>
          <p class="cockpit__note" data-cockpit-note>${t.note}</p>
        </div>
        <div class="cockpit__controls">
          <label class="cockpit__control">
            <span>${t.ctrlBattery} <b data-cockpit-batt-label>87 %</b></span>
            <input type="range" min="5" max="100" step="1" value="87" data-cockpit-battery />
          </label>
          <label class="cockpit__control">
            <span>${t.ctrlWeight} <b data-cockpit-weight-label>112 kg</b></span>
            <input type="range" min="62" max="152" step="1" value="112" data-cockpit-weight />
          </label>
          <div class="cockpit__control">
            <span>${t.ctrlSpeed}</span>
            <div class="cockpit__seg" role="group" aria-label="${t.speedGroup}">
              ${speeds
                .map(
                  (v) =>
                    `<button type="button" data-cockpit-speed-btn="${v}" aria-pressed="${v === 25 ? 'true' : 'false'}">${v}</button>`,
                )
                .join('')}
            </div>
          </div>
          <label class="cockpit__toggle">
            <input type="checkbox" data-cockpit-rain />
            <span class="cockpit__switch" aria-hidden="true"></span>
            <span>${t.ctrlRain}</span>
          </label>
        </div>
      </div>
  `;
}

export function erobotDemo(lang) {
  const es = lang === 'es';
  const t = es
    ? {
        head: 'Bluetooth del teléfono',
        sim: 'Simulación ilustrativa',
        intro: 'Las apps descargadas no lo reconocían, pero el teléfono sí veía un dispositivo llamado EROBOT.',
        scan: 'Buscar dispositivos',
        scanning: 'Buscando…',
        device: 'Bluetooth LE · FF60',
        connect: 'Conectar',
        battery: 'Batería',
        voltage: 'Voltaje',
        mode: 'Modo',
        lock: 'Estado',
        modeValue: 'D · 15 km/h',
        lockValue: 'Desbloqueado',
        lockedCmd: 'Modo',
        lightsCmd: 'Luces',
        alarmCmd: 'Alarma',
        noReply: 'Sin respuesta: solo lectura',
        reset: 'Reiniciar',
        frame: 'Trama de ejemplo',
      }
    : {
        head: 'Phone Bluetooth',
        sim: 'Illustrative simulation',
        intro: 'The downloaded apps did not recognize it, but the phone did see a device named EROBOT.',
        scan: 'Scan for devices',
        scanning: 'Scanning…',
        device: 'Bluetooth LE · FF60',
        connect: 'Connect',
        battery: 'Battery',
        voltage: 'Voltage',
        mode: 'Mode',
        lock: 'State',
        modeValue: 'D · 15 km/h',
        lockValue: 'Unlocked',
        lockedCmd: 'Mode',
        lightsCmd: 'Lights',
        alarmCmd: 'Alarm',
        noReply: 'No reply: read-only',
        reset: 'Reset',
        frame: 'Example frame',
      };
  return `
      <div class="erobot-demo" data-erobot>
        <div class="erobot-demo__head">
          <span class="erobot-demo__dot" aria-hidden="true"></span>
          <strong>${t.head}</strong>
          <small>${t.sim}</small>
        </div>
        <div class="erobot-demo__body">
          <div class="erobot-demo__scan" data-erobot-scan-state>
            <p>${t.intro}</p>
            <button class="btn btn--primary btn--small" type="button" data-erobot-scan>${t.scan}</button>
          </div>
          <div class="erobot-demo__found" data-erobot-found hidden>
            <div class="erobot-demo__device">
              <span class="erobot-demo__sig" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="erobot-demo__devname"><b>EROBOT</b><small>${t.device}</small></span>
              <button class="btn btn--primary btn--small" type="button" data-erobot-connect>${t.connect}</button>
            </div>
          </div>
          <div class="erobot-demo__panel" data-erobot-panel hidden>
            <div class="erobot-demo__readouts">
              <div><span>${t.battery}</span><b data-erobot-battery>87 %</b></div>
              <div><span>${t.voltage}</span><b data-erobot-voltage>52,96 V</b></div>
              <div><span>${t.mode}</span><b>${t.modeValue}</b></div>
              <div><span>${t.lock}</span><b>${t.lockValue}</b></div>
            </div>
            <code class="erobot-demo__frame"><span>${t.frame}</span> <b data-erobot-frame>0x20 · 0x21 · 0x22</b></code>
            <div class="erobot-demo__locked">
              <button type="button" disabled>${t.lockedCmd}</button>
              <button type="button" disabled>${t.lightsCmd}</button>
              <button type="button" disabled>${t.alarmCmd}</button>
              <em>${t.noReply}</em>
            </div>
            <div class="erobot-demo__actions">
              <button class="btn btn--ghost btn--small" type="button" data-erobot-reset>${t.reset}</button>
            </div>
          </div>
        </div>
      </div>
  `;
}

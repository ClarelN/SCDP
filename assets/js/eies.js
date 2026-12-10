/*
 * Cartographie EIES – rendu des stations de mesure sur carte Leaflet.
 *
 * Les données de chaque site sont déclarées dans assets/js/sites/<site>.js
 * (window.EIES_SITES). Ce module ne contient aucune donnée de mesure : il
 * calcule les dépassements à partir des valeurs brutes et des seuils ci-dessous.
 *
 * API :
 *   EIES.mountSite(element, siteKey, { headingLevel })
 *   EIES.mountTabs(element, [siteKey, ...])
 */
(function () {
  'use strict';

  const THRESHOLDS = {
    pm25: { label: 'PM<sub>2,5</sub>', plain: 'PM2.5', unit: 'µg/m³', limit: 25, source: 'OMS, 24 h' },
    pm10: { label: 'PM<sub>10</sub>', plain: 'PM10', unit: 'µg/m³', limit: 50, source: 'OMS, 24 h' },
    leqDay: { label: 'Leq jour', plain: 'Leq jour', unit: 'dB(A)', limit: 55, source: 'OMS' },
    lmax: { label: 'Lmax', plain: 'Lmax', unit: 'dB(A)', limit: 70, source: 'OMS' },
    lel: { label: 'Explosivité', plain: 'LEL', unit: '%LEL', limit: 10, source: 'alarme IFC/OSHA' },
  };

  const STATUS = {
    ok: { label: 'Conforme', rank: 0 },
    warn: { label: 'À surveiller', rank: 1 },
    alert: { label: 'Non conforme', rank: 2 },
    critical: { label: 'Critique', rank: 3 },
  };

  // Au-delà du seuil, un dépassement de moins de 20 % est qualifié de léger.
  const SLIGHT_EXCEEDANCE = 1.2;

  const BASE_LAYERS = {
    Plan: {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      options: { maxZoom: 19, attribution: '&copy; contributeurs OpenStreetMap' },
    },
    Satellite: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      options: { maxZoom: 19, attribution: 'Imagerie &copy; Esri, Maxar, Earthstar Geographics' },
    },
  };

  const INSTRUMENTS = 'ES60A (gaz), Temtop LKC-1000S+ (particules), REED R8080 classe 1 (sonomètre)';

  // ---------------------------------------------------------------- helpers

  const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const ratioFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const coordFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 5, maximumFractionDigits: 5 });

  const fmt = (n) => numberFormat.format(n);
  const fmtRange = (r) => (r[0] === r[1] ? fmt(r[0]) : `${fmt(r[0])}–${fmt(r[1])}`);

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function levelFor(ratio) {
    if (ratio <= 1) return 'ok';
    return ratio <= SLIGHT_EXCEEDANCE ? 'warn' : 'alert';
  }

  /** Valeur maximale observée d'un indicateur sur toute la campagne. */
  function peakOf(station, key) {
    if (key === 'lel') return station.lel ? station.lel[1] : null;
    const rows = key === 'pm25' || key === 'pm10' ? station.particles : station.noise;
    const values = rows.flatMap((row) => {
      if (!row[key]) return [];
      return key === 'pm10' && row.pm10Peak ? [row[key][1], row.pm10Peak] : [row[key][1]];
    });
    return values.length ? Math.max(...values) : null;
  }

  function indicatorsOf(station) {
    return Object.keys(THRESHOLDS)
      .map((key) => {
        const peak = peakOf(station, key);
        if (peak === null) return null;
        const ratio = peak / THRESHOLDS[key].limit;
        // Pour l'explosivité, atteindre le seuil d'alarme suffit à déclencher l'alerte.
        const level = key === 'lel'
          ? (ratio >= 1 ? 'alert' : ratio >= 0.7 ? 'warn' : 'ok')
          : levelFor(ratio);
        return { key, peak, ratio, level, ...THRESHOLDS[key] };
      })
      .filter(Boolean);
  }

  function worstIndicator(station) {
    return indicatorsOf(station).reduce((worst, item) => (item.ratio > worst.ratio ? item : worst));
  }

  function cellClass(range, key) {
    if (!range) return '';
    return `cell-${levelFor(range[1] / THRESHOLDS[key].limit)}`;
  }

  // ---------------------------------------------------------------- CSV

  function toCsv(site) {
    const header = ['Site', 'Station', 'Nom', 'Latitude', 'Longitude', 'Statut', 'Indicateur',
      'Période', 'Créneau', 'Min', 'Max', 'Pic observé', 'Unité', 'Seuil'];
    const lines = [header];
    const decimal = (n) => (n === undefined || n === null ? '' : String(n).replace('.', ','));

    site.stations.forEach((st) => {
      const base = [site.shortName, st.id, st.name, decimal(st.lat), decimal(st.lon), STATUS[st.status].label];
      st.particles.forEach((row) => {
        ['pm25', 'pm10'].forEach((key) => {
          lines.push([...base, THRESHOLDS[key].plain, row.period, row.time || '',
            decimal(row[key][0]), decimal(row[key][1]), key === 'pm10' ? decimal(row.pm10Peak) : '',
            THRESHOLDS[key].unit, THRESHOLDS[key].limit]);
        });
      });
      st.noise.forEach((row) => {
        [['lmax', 'Lmax', 70], ['leqDay', 'Leq jour', 55], ['leqNight', 'Leq nuit', '']].forEach(([key, label, limit]) => {
          if (!row[key]) return;
          lines.push([...base, label, row.period, '', decimal(row[key][0]), decimal(row[key][1]), '', 'dB(A)', limit]);
        });
      });
      if (st.lel) {
        lines.push([...base, 'LEL', 'Campagne', '', decimal(st.lel[0]), decimal(st.lel[1]), '', '%LEL', 10]);
      }
    });

    return lines
      .map((cols) => cols.map((c) => {
        const text = String(c);
        return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
      }).join(';'))
      .join('\r\n');
  }

  function downloadCsv(site) {
    // BOM UTF-8 + séparateur « ; » : ouverture directe dans Excel en paramètres régionaux français.
    const blob = new Blob(['﻿', toCsv(site)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eies-kribi-2026-${site.key}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  // ---------------------------------------------------------------- templates

  function gaugeHtml(item, scale) {
    const width = Math.min(item.ratio / scale, 1) * 100;
    const tick = (1 / scale) * 100;
    let ratioText = `${Math.round(item.ratio * 100)} % du seuil`;
    if (item.ratio === 1) ratioText = 'seuil atteint';
    if (item.ratio > 1) ratioText = `${ratioFormat.format(item.ratio)} × le seuil`;
    return `
      <div class="gauge gauge-${item.level}">
        <div class="gauge-label">${item.label}</div>
        <div class="gauge-track" role="img"
             aria-label="${escapeHtml(item.plain)} : ${fmt(item.peak)} ${item.unit}, ${ratioText} (${item.limit} ${item.unit})">
          <span class="gauge-fill" style="width:${width}%"></span>
          <span class="gauge-limit" style="left:${tick}%"></span>
        </div>
        <div class="gauge-value"><strong>${fmt(item.peak)}</strong> ${item.unit}</div>
        <div class="gauge-ratio">${ratioText}</div>
      </div>`;
  }

  function listItemHtml(st, siteKey) {
    const worst = worstIndicator(st);
    const summary = worst.ratio > 1
      ? `${worst.label} à ${ratioFormat.format(worst.ratio)} × le seuil`
      : 'Tous les indicateurs sous les seuils';
    return `
      <li>
        <button type="button" class="station-row" data-station="${st.id}" data-status="${st.status}"
                aria-controls="${siteKey}-detail">
          <span class="station-code code-${st.status}">${st.id}</span>
          <span class="station-text">
            <span class="station-name">${escapeHtml(st.name)}</span>
            <span class="station-summary">${summary}</span>
          </span>
          <span class="status-tag tag-${st.status}">${STATUS[st.status].label}</span>
        </button>
      </li>`;
  }

  function particlesTable(st) {
    const hasAqi = st.particles.some((r) => r.aqi);
    const rows = st.particles.map((r) => `
      <tr>
        <th scope="row">${r.period}${r.time ? `<span class="muted">${r.time}</span>` : ''}</th>
        <td class="${cellClass(r.pm25, 'pm25')}">${fmtRange(r.pm25)}</td>
        <td class="${cellClass(r.pm10, 'pm10')}">${fmtRange(r.pm10)}${r.pm10Peak ? `<span class="muted">pic ${fmt(r.pm10Peak)}</span>` : ''}</td>
        ${hasAqi ? `<td>${r.aqi || ''}</td>` : ''}
      </tr>`).join('');
    return `
      <table class="data-table">
        <caption>Particules en suspension, µg/m³</caption>
        <thead><tr>
          <th scope="col">Journée</th>
          <th scope="col">PM<sub>2,5</sub> <span class="muted">seuil 25</span></th>
          <th scope="col">PM<sub>10</sub> <span class="muted">seuil 50</span></th>
          ${hasAqi ? '<th scope="col">IQA</th>' : ''}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  function noiseTable(st) {
    const hasNight = st.noise.some((r) => r.leqNight);
    const rows = st.noise.map((r) => `
      <tr>
        <th scope="row">${r.period}</th>
        <td class="${cellClass(r.lmax, 'lmax')}">${fmtRange(r.lmax)}</td>
        <td class="${cellClass(r.leqDay, 'leqDay')}">${fmtRange(r.leqDay)}</td>
        ${hasNight ? `<td>${r.leqNight ? fmtRange(r.leqNight) : ''}</td>` : ''}
      </tr>`).join('');
    return `
      <table class="data-table">
        <caption>Bruit ambiant, dB(A)</caption>
        <thead><tr>
          <th scope="col">Journée</th>
          <th scope="col">Lmax <span class="muted">seuil 70</span></th>
          <th scope="col">Leq jour <span class="muted">seuil 55</span></th>
          ${hasNight ? '<th scope="col">Leq nuit</th>' : ''}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  function detailHtml(st, scale) {
    const indicators = indicatorsOf(st);
    return `
      <button type="button" class="back-link" data-action="back">Toutes les stations</button>
      <header class="detail-head">
        <span class="station-code code-${st.status} code-large">${st.id}</span>
        <div>
          <h3 class="detail-title" tabindex="-1">${escapeHtml(st.name)}</h3>
          <p class="detail-coords">${coordFormat.format(st.lat)}° N, ${coordFormat.format(st.lon)}° E</p>
        </div>
        <span class="status-tag tag-${st.status}">${STATUS[st.status].label}</span>
      </header>
      <p class="detail-note">${escapeHtml(st.note)}</p>
      ${st.action ? `<div class="action-box action-${st.status}"><h4>Mesures recommandées</h4><p>${escapeHtml(st.action)}</p></div>` : ''}

      <section class="detail-section" aria-label="Valeurs maximales comparées aux seuils">
        <h4>Maximum mesuré par rapport au seuil</h4>
        <div class="gauges">${indicators.map((i) => gaugeHtml(i, scale)).join('')}</div>
        <p class="gauge-legend"><span class="gauge-legend-tick"></span>Trait vertical : seuil de référence</p>
      </section>

      <section class="detail-section">${particlesTable(st)}</section>
      <section class="detail-section">${noiseTable(st)}</section>

      <section class="detail-section">
        <h4>Gaz, explosivité et vibrations</h4>
        <ul class="plain-list">${st.gases.map((g) => `<li>${escapeHtml(g)}</li>`).join('')}</ul>
      </section>

      <section class="detail-section">
        <h4>Conditions météorologiques</h4>
        <ul class="plain-list">${st.weather.map((w) => `<li>${escapeHtml(w).replace(/ \| /g, ', ')}</li>`).join('')}</ul>
      </section>

      <p class="detail-footnote">Appareils : ${INSTRUMENTS}.</p>`;
  }

  function siteHtml(site, headingLevel) {
    const h = `h${headingLevel}`;
    const counts = site.stations.reduce((acc, st) => ({ ...acc, [st.status]: (acc[st.status] || 0) + 1 }), {});
    const filters = Object.keys(STATUS)
      .filter((key) => counts[key])
      .map((key) => `
        <button type="button" class="filter filter-${key}" data-filter="${key}" aria-pressed="false">
          <span class="filter-count">${counts[key]}</span> ${STATUS[key].label.toLowerCase()}
        </button>`).join('');

    return `
      <div class="site-head">
        <div class="site-title">
          <${h}>${escapeHtml(site.name)}</${h}>
          <p class="site-meta">${site.stations.length} stations de mesure, ${escapeHtml(site.context)}. Réf. ${site.reference}</p>
        </div>
        <div class="site-tools">
          <div class="filters" role="group" aria-label="Filtrer les stations par statut">${filters}</div>
          <button type="button" class="button-secondary" data-action="export">Exporter les mesures (CSV)</button>
        </div>
      </div>
      <div class="workspace">
        <div class="map" role="region" aria-label="Carte des stations ${escapeHtml(site.shortName)}"></div>
        <aside class="panel" aria-label="Stations ${escapeHtml(site.shortName)}">
          <div class="panel-list">
            <ul class="station-list">${site.stations.map((st) => listItemHtml(st, site.key)).join('')}</ul>
            <p class="empty-filter" hidden>Aucune station ne correspond à ce filtre.</p>
          </div>
          <div class="panel-detail" id="${site.key}-detail" hidden></div>
        </aside>
      </div>`;
  }

  // ---------------------------------------------------------------- site view

  class SiteView {
    constructor(root, site, options) {
      this.root = root;
      this.site = site;
      this.options = options;
      this.markers = new Map();
      this.map = null;
      this.selectedId = null;
      this.filter = null;
      // Échelle commune à toutes les jauges du site pour qu'elles restent comparables.
      const maxRatio = Math.max(...site.stations.flatMap((st) => indicatorsOf(st).map((i) => i.ratio)));
      this.scale = Math.max(2, Math.ceil(maxRatio));

      root.classList.add('site-view');
      root.innerHTML = siteHtml(site, options.headingLevel || 2);
      this.listEl = root.querySelector('.panel-list');
      this.detailEl = root.querySelector('.panel-detail');
      this.bindEvents();
    }

    bindEvents() {
      this.root.addEventListener('click', (event) => {
        const row = event.target.closest('[data-station]');
        if (row) return this.select(row.dataset.station, { pan: true, focus: true });

        const filterBtn = event.target.closest('[data-filter]');
        if (filterBtn) return this.setFilter(filterBtn.dataset.filter);

        const action = event.target.closest('[data-action]');
        if (!action) return undefined;
        if (action.dataset.action === 'back') return this.clearSelection();
        if (action.dataset.action === 'export') return downloadCsv(this.site);
        return undefined;
      });

      this.root.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.selectedId) this.clearSelection();
      });
    }

    /** Crée la carte au premier affichage : Leaflet a besoin d'un conteneur visible. */
    ensureMap() {
      if (this.map) {
        this.map.invalidateSize();
        return;
      }
      const container = this.root.querySelector('.map');
      this.map = L.map(container, { scrollWheelZoom: false });

      const layers = {};
      Object.entries(BASE_LAYERS).forEach(([name, def]) => {
        layers[name] = L.tileLayer(def.url, def.options);
      });
      layers.Plan.addTo(this.map);
      L.control.layers(layers, null, { position: 'topright' }).addTo(this.map);
      L.control.scale({ imperial: false }).addTo(this.map);

      // Molette active seulement après un clic sur la carte, pour ne pas bloquer le défilement de la page.
      this.map.on('click', () => this.map.scrollWheelZoom.enable());
      container.addEventListener('mouseleave', () => this.map.scrollWheelZoom.disable());

      this.site.stations.forEach((st) => {
        const marker = L.marker([st.lat, st.lon], {
          icon: this.iconFor(st, false),
          title: `${st.id} – ${st.name}`,
          alt: `${st.id} – ${st.name}`,
          riseOnHover: true,
        }).addTo(this.map);
        marker.on('click', () => this.select(st.id, { pan: false, focus: false }));
        this.markers.set(st.id, marker);
      });

      this.fitAll();
    }

    iconFor(st, selected) {
      return L.divIcon({
        className: `pin pin-${st.status}${selected ? ' is-selected' : ''}`,
        html: `<span>${st.id}</span>`,
        iconSize: selected ? [40, 40] : [30, 30],
        iconAnchor: selected ? [20, 20] : [15, 15],
      });
    }

    fitAll() {
      const visible = this.site.stations.filter((st) => !this.filter || st.status === this.filter);
      const points = (visible.length ? visible : this.site.stations).map((st) => [st.lat, st.lon]);
      this.map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 16 });
    }

    select(id, { pan, focus }) {
      const st = this.site.stations.find((s) => s.id === id);
      if (!st) return;

      if (this.selectedId && this.markers.has(this.selectedId)) {
        const prev = this.site.stations.find((s) => s.id === this.selectedId);
        this.markers.get(this.selectedId).setIcon(this.iconFor(prev, false));
      }
      this.selectedId = id;

      if (this.map) {
        const marker = this.markers.get(id);
        marker.setIcon(this.iconFor(st, true));
        marker.setZIndexOffset(1000);
        if (pan) this.map.setView([st.lat, st.lon], Math.max(this.map.getZoom(), 15));
      }

      this.detailEl.innerHTML = detailHtml(st, this.scale);
      this.detailEl.hidden = false;
      this.listEl.hidden = true;
      this.detailEl.scrollTop = 0;
      if (focus) this.detailEl.querySelector('.detail-title').focus();
      if (this.options.onSelect) this.options.onSelect(id);
    }

    clearSelection() {
      const previous = this.selectedId;
      if (previous && this.markers.has(previous)) {
        const st = this.site.stations.find((s) => s.id === previous);
        const marker = this.markers.get(previous);
        marker.setIcon(this.iconFor(st, false));
        marker.setZIndexOffset(0);
      }
      this.selectedId = null;
      this.detailEl.hidden = true;
      this.listEl.hidden = false;
      const row = this.root.querySelector(`[data-station="${previous}"]`);
      if (row) row.focus();
      if (this.options.onSelect) this.options.onSelect(null);
    }

    setFilter(status) {
      this.filter = this.filter === status ? null : status;
      this.root.querySelectorAll('[data-filter]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.filter === this.filter));
      });

      let visibleCount = 0;
      this.root.querySelectorAll('.station-row').forEach((row) => {
        const visible = !this.filter || row.dataset.status === this.filter;
        row.parentElement.hidden = !visible;
        if (visible) visibleCount += 1;
      });
      this.root.querySelector('.empty-filter').hidden = visibleCount > 0;

      if (this.map) {
        this.site.stations.forEach((st) => {
          const marker = this.markers.get(st.id);
          const visible = !this.filter || st.status === this.filter;
          if (visible && !this.map.hasLayer(marker)) marker.addTo(this.map);
          if (!visible && this.map.hasLayer(marker)) marker.remove();
        });
        this.fitAll();
      }
      if (this.selectedId) this.clearSelection();
    }
  }

  // ---------------------------------------------------------------- mounting

  function getSite(key) {
    const site = window.EIES_SITES && window.EIES_SITES[key];
    if (!site) throw new Error(`Site EIES inconnu : « ${key} ». Vérifiez que assets/js/sites/${key}.js est chargé.`);
    return site;
  }

  function stationFromHash() {
    const [, station] = decodeURIComponent(window.location.hash.slice(1)).split('/');
    return station || decodeURIComponent(window.location.hash.slice(1));
  }

  function setHash(value) {
    const url = value ? `#${value}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }

  function mountSite(element, siteKey, options = {}) {
    const view = new SiteView(element, getSite(siteKey), {
      ...options,
      onSelect: (id) => setHash(id),
    });
    view.ensureMap();
    const initial = stationFromHash();
    if (initial) view.select(initial, { pan: true, focus: false });
    return view;
  }

  function mountTabs(element, siteKeys) {
    const sites = siteKeys.map(getSite);
    const views = new Map();

    element.innerHTML = `
      <div class="tabs" role="tablist" aria-label="Sites de la campagne">
        ${sites.map((site) => `
          <button type="button" role="tab" class="tab" id="tab-${site.key}" data-site="${site.key}"
                  aria-controls="panel-${site.key}" aria-selected="false" tabindex="-1">
            <span class="tab-name">${escapeHtml(site.shortName)}</span>
            <span class="tab-stations">${site.stations.length} stations</span>
          </button>`).join('')}
      </div>
      ${sites.map((site) => `
        <section role="tabpanel" id="panel-${site.key}" aria-labelledby="tab-${site.key}" hidden></section>`).join('')}`;

    const tabs = [...element.querySelectorAll('[role="tab"]')];

    function activate(key, { focus = false, station = null } = {}) {
      tabs.forEach((tab) => {
        const active = tab.dataset.site === key;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active && focus) tab.focus();
      });
      sites.forEach((site) => {
        element.querySelector(`#panel-${site.key}`).hidden = site.key !== key;
      });

      if (!views.has(key)) {
        const panel = element.querySelector(`#panel-${key}`);
        views.set(key, new SiteView(panel, getSite(key), {
          headingLevel: 2,
          onSelect: (id) => setHash(id ? `${key}/${id}` : key),
        }));
      }
      const view = views.get(key);
      view.ensureMap();
      if (station) view.select(station, { pan: true, focus: false });
      else setHash(view.selectedId ? `${key}/${view.selectedId}` : key);
    }

    element.querySelector('[role="tablist"]').addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) activate(tab.dataset.site);
    });

    element.querySelector('[role="tablist"]').addEventListener('keydown', (event) => {
      const index = tabs.indexOf(document.activeElement);
      if (index < 0) return;
      const moves = { ArrowRight: 1, ArrowLeft: -1, Home: -index, End: tabs.length - 1 - index };
      if (!(event.key in moves)) return;
      event.preventDefault();
      const next = tabs[(index + moves[event.key] + tabs.length) % tabs.length];
      activate(next.dataset.site, { focus: true });
    });

    const [hashSite, hashStation] = decodeURIComponent(window.location.hash.slice(1)).split('/');
    const initial = siteKeys.includes(hashSite) ? hashSite : siteKeys[0];
    activate(initial, { station: initial === hashSite ? hashStation : null });
  }

  window.EIES = { mountSite, mountTabs, toCsv, indicatorsOf };
}());

'use strict';
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[<>"'&]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const paths = {
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  disk: 'M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8',
  git: 'M6 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M6 9v6M6 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6M18 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M18 9q0 9-9 9',
  menu: 'M3 5h18M3 12h18M3 19h18',
  x: 'M5 5l14 14M19 5 5 19',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  up: 'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  down: 'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17M15 5v17',
  table: 'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
  chart: 'M4 3v17h17M9 15V9M14 15V4M19 15v-4',
  pin: 'M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  bridge: 'M2 16h20M6 4v16M18 4v16M2 12l4-6q6 13 12 0l4 6M10 12v4M14 12v4',
  camera: 'M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  star: 'M12 2l3.1 6.4 7 1-5.1 5 1.2 7L12 18l-6.2 3.4 1.2-7-5.1-5 7-1z',
  heart: 'M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5Z',
  flag: 'M5 22V3q4-2 8 0t7 0v11q-3 2-7 0t-8 0',
  folder: 'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',
  date: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  eye: 'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  off: 'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 6M10 10q-2 5 4 4',
  dots: 'M5 12h.2M12 12h.2M19 12h.2',
  chev: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  sort: 'M8 4h13M8 10h9M8 16h5M4 4v16m-3-3 3 3 3-3',
  cluster:
    'M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0M10 17a4 4 0 1 1-8 0 4 4 0 1 1 8 0M22 17a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  heat: 'M12 2c1 6-6 7-4 12q-3-1-3-5c-8 16 18 18 15 3q-1-6-8-10ZM12 13q-6 8 0 8t0-8',
  fit: 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  locate: 'M3 10 21 3l-7 18-3-8Z',
  save: 'M21 12a9 9 0 1 1-9-9q4 0 6 2M8 11l4 4 9-10',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k === 'dots' ? 3.4 : 1.85}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
all('[data-i]').forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.i)));
all('button[title]').forEach((b) => b.setAttribute('aria-label', b.title));
const modal = $('#modal');
let db = demoData(),
  timer;
let hidden = new Set(),
  shown = [],
  view = 'map',
  mode = 'pins',
  sort = 'default',
  picking = null,
  layer,
  base;
const listOf = (id) => db.lists.find((l) => l.id === id);
const pointOf = (id) => db.points.find((p) => p.id === id);
const showDate = (d) => d?.split('-').reverse().join('.') || '';
const badge = (l) => `<span class="badge" style="--c:${l.color}">${icon(l.icon)}</span>`;
function toast(msg) {
  clearTimeout(timer);
  $('#toast').textContent = msg;
  $('#toast').hidden = false;
  timer = setTimeout(() => ($('#toast').hidden = true), 3500);
}
function save(next) {
  db = next;
  setDirty(true);
  return true;
}
const map = L.map('map', { zoomControl: false, minZoom: 2, maxZoom: 19, worldCopyJump: true }).setView(
  [59.932, 30.3215],
  innerWidth >= 1340 && innerHeight >= 740 ? 13 : 12,
);
map.attributionControl.setPrefix(false);
L.control.scale({ imperial: false }).addTo(map);
const osm = '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';
const bases = [
  ['Светлая', 'light'],
  ['OpenStreetMap', 'standard'],
  ['Монохромная', 'gray'],
  ['Тёмная', 'dark'],
];
function setBase(i) {
  $('#map').dataset.style = bases[i][1];
  if (base) return;
  let ok = 0,
    bad = 0;
  base = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: osm, maxZoom: 19 })
    .on('loading', () => {
      ok = bad = 0;
    })
    .on('tileload', () => {
      ok++;
      $('#offline').hidden = true;
    })
    .on('tileerror', () => {
      if (++bad > 3 && !ok) $('#offline').hidden = false;
    })
    .addTo(map);
}
$('#layerMenu').innerHTML =
  '<h3>Подложка</h3>' +
  bases
    .map(
      ([name], i) =>
        `<label class="check"><input type="radio" name="base" value="${i}" ${i ? '' : 'checked'}>${name}</label>`,
    )
    .join('') +
  '<hr><label class="check"><input type="checkbox" id="labels">Подписи меток</label>';
setBase(0);
$('#layers').onclick = () => ($('#layerMenu').hidden = !$('#layerMenu').hidden);
document.addEventListener('click', (e) => {
  if (!e.target.closest('#layerMenu,#layers')) $('#layerMenu').hidden = true;
});
$('#layerMenu').onchange = (e) => (e.target.id === 'labels' ? paint() : setBase(+e.target.value));
$('#plus').onclick = () => map.zoomIn();
$('#minus').onclick = () => map.zoomOut();
$('#fit').onclick = () => fit(shown);
let locationMark;
$('#locate').onclick = () => map.locate({ setView: true, maxZoom: 15 });
map.on('locationerror', () => toast('Геопозиция недоступна. Проверь разрешения браузера.'));
map.on('locationfound', (e) => {
  locationMark?.remove();
  locationMark = L.circleMarker(e.latlng, {
    radius: 8,
    color: 'white',
    fillColor: colors[0],
    fillOpacity: 1,
  }).addTo(map);
});
const coords = (p) => [p.lat, p.lng];
function fit(rows) {
  if (!rows.length) return toast('Нет выбранных меток');
  map.fitBounds(
    rows.flatMap((p) => p.path || [coords(p)]),
    {
      paddingTopLeft: [32, 96],
      paddingBottomRight: [58, 42],
      maxZoom: 15,
      animate: false,
    },
  );
}
function card(p) {
  const l = listOf(p.list);
  return `<strong style="color:${l.color}">${esc(l.name)}</strong><h3>${esc(p.name)}</h3>
 <div>${esc([p.group, showDate(p.date)].filter(Boolean).join(' · '))}</div>
 <small>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</small>
 ${p.note ? ' <p>' + esc(p.note) + '</p>' : ''}${p.url ? `<br><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Открыть ссылку ↗</a>` : ''}
 <button data-edit="${p.id}">${icon('edit')}Изменить</button>`;
}
function focusPoint(p, center = true) {
  switchView('map');
  drawer(false);
  map.closePopup();
  if (center && p.path) fit([p]);
  else if (center) map.setView(coords(p), Math.max(map.getZoom(), 14), { animate: false });

  revealPoint(p);
  L.popup({
    offset: [0, mode === 'heat' ? 0 : -38],
    autoPanPaddingTopLeft: [12, 77],
    autoPanPaddingBottomRight: [56, 30],
  })
    .setLatLng(coords(p))
    .setContent(card(p))
    .openOn(map);
}
// Leaflet moves the padded canvas with the map. Only renew the buffer when
// the viewport approaches its edge. Filters and movement share one frame.
const projected = new WeakMap();
const heatPad = 96;
const HeatOverlay = L.Layer.extend({
  getEvents() {
    return {
      move: this._move,
      moveend: this.schedule,
      resize: this.schedule,
      zoomanim: this._zoom,
      zoom: this._pinch,
    };
  },
  onAdd() {
    this.canvas = L.DomUtil.create(
      'canvas',
      'leaflet-heatmap-layer leaflet-layer leaflet-zoom-animated',
      this.getPane(),
    );
    this.canvas.style.pointerEvents = 'none';
    this.canvas.getContext('2d', { willReadFrequently: true });
    this.schedule();
  },
  onRemove() {
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.origin = null;
    this.canvas.remove();
  },
  setPoints(points) {
    this.points = points;
    this.referenceZoom = map.getZoom();
    this.schedule();
    return this;
  },
  schedule() {
    if (!this._map || this.frame != null || view !== 'map') return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      if (this._map && view === 'map' && !map._animatingZoom) this._redraw();
    });
  },
  _move() {
    if (!this.origin || map.getZoom() !== this.zoom) return;
    const pos = map.getPixelBounds().min;
    if (Math.max(Math.abs(pos.x - this.origin.x), Math.abs(pos.y - this.origin.y)) >= heatPad / 2)
      this.schedule();
  },
  _pinch() {
    if (!map._animatingZoom) this._zoom({ center: map.getCenter(), zoom: map.getZoom() });
  },
  _zoom(e) {
    if (!this.origin) return;
    const scale = map.getZoomScale(e.zoom, this.zoom);
    const offset = this.origin
      .subtract([heatPad, heatPad])
      .multiplyBy(scale)
      .subtract(map._getNewPixelOrigin(e.center, e.zoom));
    L.DomUtil.setTransform(this.canvas, offset, scale);
  },
  _redraw() {
    const { x: w, y: h } = map.getSize();
    if (!w || !h) return;
    const zoom = map.getZoom(),
      origin = map.getPixelBounds().min;
    const width = Math.ceil(w / 2) + heatPad,
      height = Math.ceil(h / 2) + heatPad;
    const canvas = this.canvas;
    // The soft kernel is rendered at half resolution, retaining its CSS radius.
    if (!this.heat || canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = width * 2 + 'px';
      canvas.style.height = height * 2 + 'px';
      this.heat = window.simpleheat(canvas).radius(19, 14);
    }
    this.origin = origin;
    this.zoom = zoom;
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([-heatPad, -heatPad]));
    const scale = map.getZoomScale(zoom, 0),
      weight = 2 ** -Math.max(0, Math.min(this.referenceZoom - zoom, 12));
    const buckets = new Map();
    const left = origin.x - heatPad,
      top = origin.y - heatPad;
    // Keep aggregation anchored to world pixels while panning.
    for (const p of this.points) {
      if (p.path) continue;
      let pt = projected.get(p);
      if (!pt) {
        pt = map.project(p, 0);
        projected.set(p, pt);
      }
      const x = pt.x * scale,
        y = pt.y * scale;
      if (x < left - 66 || y < top - 66 || x > left + 2 * width + 66 || y > top + 2 * height + 66) continue;
      const key = Math.floor(x / 33) + Math.floor(y / 33) * 10000000;
      let cell = buckets.get(key);
      if (!cell) {
        cell = [0, 0, 0];
        buckets.set(key, cell);
      }
      cell[0] += x - left;
      cell[1] += y - top;
      cell[2]++;
    }
    const pixels = [];
    for (const [x, y, count] of buckets.values()) {
      pixels.push([Math.round(x / count / 2), Math.round(y / count / 2), Math.min(1, count * weight)]);
    }
    this.heat.data(pixels);
    this._drawPixels(pixels, width, height);
  },
  // Reuse the bundled simpleheat kernel and colour scale. For a sparse
  // selection read back only the rectangle touched by nontransparent pixels.
  _drawPixels(pixels, width, height) {
    const heat = this.heat,
      ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    if (!pixels.length) return;
    const r = heat._r;
    let x0 = width,
      y0 = height,
      x1 = 0,
      y1 = 0;
    for (const [x, y, value] of pixels) {
      ctx.globalAlpha = Math.max(0.55, value);
      ctx.drawImage(heat._circle, x - r, y - r);
      x0 = Math.min(x0, x - r);
      y0 = Math.min(y0, y - r);
      x1 = Math.max(x1, x + r);
      y1 = Math.max(y1, y + r);
    }
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(width, x1);
    y1 = Math.min(height, y1);
    if (x1 <= x0 || y1 <= y0) return;
    if (!heat._grad) heat.gradient(heat.defaultGradient);
    const image = ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
    heat._colorize(image.data, heat._grad);
    ctx.putImageData(image, x0, y0);
  },
});
let mapDirty = false;

function paint() {
  map.closePopup();
  mapDirty = view !== 'map';
  if (mapDirty) return;
  lines?.remove();
  lines = L.layerGroup().addTo(map);
  for (const p of shown)
    if (p.path)
      L.polyline(p.path, { color: listOf(p.list).color, weight: 5, bubblingMouseEvents: false })
        .bindTooltip(esc(p.name))
        .on('click', () => focusPoint(p, false))
        .addTo(lines);
  if (mode === 'heat' && layer instanceof HeatOverlay) {
    layer.setPoints(shown);
    return;
  }
  layer?.remove();
  if (mode === 'heat') {
    layer = new HeatOverlay().setPoints(shown).addTo(map);
    return;
  }
  layer =
    mode === 'clusters'
      ? L.markerClusterGroup({
          maxClusterRadius: 55,
          showCoverageOnHover: false,
          iconCreateFunction: (c) =>
            L.divIcon({ className: 'count', html: String(c.getChildCount()), iconSize: [40, 40] }),
        })
      : L.layerGroup();
  const grouped = new Map();
  for (const p of shown) {
    if (p.path) continue;
    const key = coords(p).join();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(p);
    const l = listOf(p.list);
    const html = `<div class="pin"><svg viewBox="0 0 38 46"><path fill="${l.color}" stroke="white" stroke-width="2.4" d="M19 44C16 44 2 28 2 19a17 17 0 1 1 34 0c0 9-14 25-17 25Z"/></svg>${icon(l.icon)}</div>`;
    const m = L.marker(coords(p), {
      icon: L.divIcon({ html, className: 'marker', iconSize: [38, 46], iconAnchor: [19, 45] }),
      title: p.name,
      alt: p.name,
      riseOnHover: true,
    });
    m.on('click', () => {
      if (collecting && !picking) {
        if ($('#drawMode').value === 'move') {
          const list = $('#targetList').value;
          if (list !== p.list && confirm('Перенести «' + p.name + '» в ' + treeNames.get(list) + '?')) {
            save({ ...db, points: db.points.map((a) => (a === p ? { ...p, list, demo: false } : a)) });
            refresh(true);
          }
          return;
        }
        if ($('#drawMode').value === 'route') {
          addVertex(coords(p));
          return;
        }
      }
      const same = grouped.get(key);
      if (picking) {
        const draft = { ...picking, lat: p.lat, lng: p.lng };
        endPick();
        editor(draft);
        return;
      }
      if (mode === 'pins' && same.length > 1) dialog('Метки в этой точке', same.map(entry).join(''));
      else focusPoint(p, false);
    });
    if ($('#labels').checked)
      m.bindTooltip(esc(p.name), { permanent: true, direction: 'right', offset: [15, -24] });
    layer.addLayer(m);
  }
  layer.addTo(map);
}
function drawer(open) {
  document.body.classList.toggle('drawer', open);
}
$('#menu').onclick = () => drawer(true);
$('#hide').onclick = $('#shade').onclick = () => drawer(false);
function switchView(next) {
  view = next;
  $('#mapView').hidden = next !== 'map';
  $('#other').hidden = next === 'map' || next === 'travel';
  $('#travel').hidden = next !== 'travel';
  all('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'map') {
    map.invalidateSize();
    if (mapDirty) paint();
    else if (layer instanceof HeatOverlay) layer.schedule();
  } else if (next === 'travel') travel.render();
  else renderOther();
}
all('[data-view]').forEach(
  (b) =>
    (b.onclick = () => {
      endPick();
      switchView(b.dataset.view);
    }),
);
all('[data-mode]').forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.mode;
      all('[data-mode]').forEach((a) => a.classList.toggle('active', a === b));
      paint();
    }),
);
const options = (items, selected) =>
  items
    .map(
      ([id, text]) => `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${esc(text)}</option>`,
    )
    .join('');
function filterOptions(id, values, label) {
  const el = $(id);
  el.innerHTML = options(
    [
      ['', label],
      ...unique(values.filter(Boolean))
        .sort()
        .map((v) => [v, v]),
    ],
    el.value,
  );
}
let chosen = '',
  treeNames,
  collapsed = new Set(['s1']),
  collecting = false,
  vertices = [],
  guide,
  lines;
const branch = (id) =>
  new Set(
    db.lists
      .filter((l) => l.id === id || treeNames.get(l.id).startsWith(treeNames.get(id) + folderSep))
      .map((l) => l.id),
  );
const listChoices = () => db.lists.map((l) => [l.id, treeNames.get(l.id)]);
function resetTree() {
  chosen = '';
  collapsed.clear();
  stopDrawing();
}
function renderLists() {
  treeNames = listPaths(db.lists);
  const groups = new Map(),
    sizes = new Map();
  for (const l of db.lists) {
    const id = l.parent || '';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(l);
  }
  for (const p of db.points) sizes.set(p.list, (sizes.get(p.list) || 0) + 1);
  let html =
    '<div class="list ' +
    (!hidden.size ? 'on' : '') +
    '"><button class="listName all" data-list="all">' +
    icon('layers') +
    '<span>Все метки</span><b>' +
    db.points.length +
    '</b></button></div>';
  function row(l, d) {
    const children = groups.get(l.id) || [],
      sub = children.map((c) => row(c, d + 1)),
      count = (sizes.get(l.id) || 0) + sub.reduce((v, r) => v + r.count, 0),
      off = hidden.has(l.id) && sub.every((r) => r.off);
    return {
      count,
      off,
      html:
        '<div class="list ' +
        (off ? 'off' : chosen === l.id ? 'on' : '') +
        '" style="padding-left:' +
        Math.min(8 + d * 13, 78) +
        'px">' +
        (children.length
          ? '<button class="plain" data-fold="' +
            l.id +
            '" aria-expanded="' +
            !collapsed.has(l.id) +
            '">' +
            (collapsed.has(l.id) ? '▸' : '▾') +
            '</button>'
          : '') +
        '<button class="listName" data-list="' +
        l.id +
        '" title="' +
        esc(treeNames.get(l.id)) +
        '"><i style="color:' +
        l.color +
        '">' +
        icon(l.icon) +
        '</i><span>' +
        esc(l.name) +
        '</span><b>' +
        count +
        '</b></button><button class="plain" data-eye="' +
        l.id +
        '" title="Видимость ветки">' +
        icon(off ? 'off' : 'eye') +
        '</button><button class="plain" data-settings="' +
        l.id +
        '" title="Настройки списка">' +
        icon('dots') +
        '</button></div>' +
        (collapsed.has(l.id) ? '' : sub.map((r) => r.html).join('')),
    };
  }
  $('#lists').innerHTML = html + (groups.get('') || []).map((l) => row(l, 0).html).join('');
  $('#targetList').innerHTML = options(listChoices(), chosen || $('#targetList').value);
  $('#demo').hidden = !db.points.some((p) => p.demo) && !db.lists.some((l) => l.demo);
}
const entry = (p) =>
  `<button class="entry" data-point="${p.id}">${badge(listOf(p.list))}<span><b>${esc(p.name)}</b><small>${esc([p.group || treeNames.get(p.list), showDate(p.date)].filter(Boolean).join(' · '))}</small></span>${icon('right')}</button>`;
const empty = () =>
  `<div class="empty">${db.points.length ? 'Нет подходящих меток<button data-clear>Сбросить фильтры</button>' : 'Пока нет меток<button data-create>Добавить метку</button>'}</div>`;
// Keep the full filtered dataset for the map and exports. Only mount rows
// within a few screens of the scroll position for large datasets.
const pointList = $('#points'),
  rowHeight = 68;
let firstRow = -1,
  lastRow = -1,
  highlightId = null,
  filterData;
function renderPointList() {
  const large = shown.length > 150;
  const start = large ? Math.max(0, Math.floor(pointList.scrollTop / rowHeight / 8) * 8 - 12) : 0;
  const end = large
    ? Math.min(shown.length, start + Math.ceil(pointList.clientHeight / rowHeight) + 25)
    : shown.length;
  if (start === firstRow && end === lastRow) return;
  const focused = pointList.contains(document.activeElement) ? document.activeElement.dataset.point : null;
  firstRow = start;
  lastRow = end;
  pointList.classList.toggle('windowed', large);
  const spacer = (count) =>
    count ? '<div aria-hidden="true" style="height:' + count * rowHeight + 'px"></div>' : '';
  pointList.innerHTML = shown.length
    ? spacer(start) + shown.slice(start, end).map(entry).join('') + spacer(shown.length - end)
    : empty();
  if (highlightId) pointList.querySelector('[data-point="' + highlightId + '"]')?.classList.add('current');
  if (focused) pointList.querySelector('[data-point="' + focused + '"]')?.focus({ preventScroll: true });
}
pointList.addEventListener('scroll', renderPointList);
new ResizeObserver(renderPointList).observe(pointList);
function revealPoint(p) {
  if (shown.length > 150) {
    const idx = shown.indexOf(p);
    if (idx < 0) return;
    const top = idx * rowHeight;
    if (top < pointList.scrollTop || top + rowHeight > pointList.scrollTop + pointList.clientHeight) {
      pointList.scrollTop = Math.max(0, top - pointList.clientHeight / 2);
      renderPointList();
    }
  }
  const item = pointList.querySelector('[data-point="' + p.id + '"]');
  item?.classList.add('current');
  item?.scrollIntoView({ block: 'nearest' });
  highlightId = p.id;
  map.once('popupclose', () => {
    highlightId = null;
    pointList.querySelector('.current')?.classList.remove('current');
  });
}
function refresh(reset = false) {
  if (reset) {
    chosen = '';
    hidden.clear();
    $('#query').value = $('#group').value = $('#year').value = '';
  }
  renderLists();
  if (filterData !== db) {
    filterData = db;
    filterOptions(
      '#group',
      db.points.map((p) => p.group),
      'Все группы',
    );
    filterOptions(
      '#year',
      db.points.map((p) => p.date.slice(0, 4)),
      'Все годы',
    );
  }
  const g = $('#group').value,
    y = $('#year').value,
    q = clean($('#query').value).toLowerCase();
  shown = db.points.filter(
    (p) =>
      !hidden.has(p.list) &&
      (!g || p.group === g) &&
      p.date.startsWith(y) &&
      (!q || [p.name, p.group, p.note, p.date, treeNames.get(p.list)].join(' ').toLowerCase().includes(q)),
  );
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  if (sort === 'date') shown.sort((a, b) => b.date.localeCompare(a.date));
  $('#reset').hidden = !(g || y || q || hidden.size);
  $('#pointsTitle').innerHTML = 'Метки <b>' + shown.length + '</b>';
  firstRow = -1;
  if (reset || pointList.scrollTop > Math.max(0, shown.length * rowHeight - pointList.clientHeight))
    pointList.scrollTop = 0;
  renderPointList();
  paint();
  if (view === 'travel') travel.render();
  else if (view !== 'map') renderOther();
}
$('#query').oninput =
  $('#group').onchange =
  $('#year').onchange =
    () => {
      pointList.scrollTop = 0;
      refresh();
    };
$('#reset').onclick = () => refresh(true);
$('#sort').onclick = () =>
  dialog(
    'Сортировка',
    [
      ['default', 'По порядку добавления'],
      ['name', 'По названию'],
      ['date', 'Сначала новые даты'],
    ]
      .map(
        ([k, s]) =>
          `<label class="check"><input type="radio" name="sort" value="${k}" ${sort === k ? 'checked' : ''}>${s}</label>`,
      )
      .join(''),
    () => {
      sort = $('input[name=sort]:checked').value;
      modal.close();
      refresh();
    },
    'Применить',
  );

function dialog(title, content, submit, button = 'Сохранить', extra = '') {
  modal.innerHTML = `<form><div class="line"><h2 id="modalTitle">${title}</h2><button class="plain" type="button" data-close title="Закрыть">${icon('x')}</button></div>${content}
 <div role="alert" id="error" class="error"></div><div class="controls">${extra}<button type="button" data-close>${submit ? 'Отмена' : 'Закрыть'}</button>${submit ? `<button class="primary" id="submit">${button}</button>` : ''}</div></form>`;
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    try {
      submit?.(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      $('#error').textContent = err.message;
    }
  };
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
const delButton = '<button type="button" class="plain danger" id="del">Удалить</button>';
function listEditor(l, parentId = l?.parent || '') {
  const omit = l ? branch(l.id) : new Set();
  let color = l?.color || colors[db.lists.length % colors.length],
    symbol = l?.icon || 'pin';
  dialog(
    l ? 'Изменить список' : 'Новый список',
    `<label>Название<input name="name" value="${esc(l?.name)}" autofocus required placeholder="Например, Мосты России"></label>
 <label>Вложить в<select name="parent">${options([['', 'Верхний уровень'], ...listChoices().filter(([id]) => !omit.has(id))], parentId)}</select></label>
 <label>Уровень «Где были»<select name="level">${options([['', 'По масштабу'], ...geoLevels], l?.level)}</select></label>
 <p>Цвет</p><div class="choice" id="palette">${colors.map((c) => `<button type="button" title="${c}" data-color="${c}" class="${c === color ? 'active' : ''}"><span class="swatch" style="background:${c}"></span></button>`).join('')}</div>
 <p>Значок</p><div class="choice" id="symbols">${symbols.map((k, i) => `<button type="button" data-symbol="${k}" title="${['Мост', 'Камера', 'Звезда', 'Метка', 'Сердце', 'Флаг', 'Папка', 'Карта'][i]}" class="${k === symbol ? 'active' : ''}">${icon(k)}</button>`).join('')}</div>`,
    ({ name, parent, level }) => {
      name = clean(name);
      check(name, 'Укажи название');
      check(
        !db.lists.some(
          (a) => a.id !== l?.id && (a.parent || '') === parent && a.name.toLowerCase() === name.toLowerCase(),
        ),
        'Такой список уже есть',
      );
      check(!name.includes('›'), 'Символ › разделяет уровни');
      const item = { parent, level, id: l?.id || uid(), name, color, icon: symbol };
      if (save({ ...db, lists: l ? db.lists.map((a) => (a === l ? item : a)) : [...db.lists, item] })) {
        modal.close();
        for (let a = item; a?.parent; a = listOf(a.parent)) collapsed.delete(a.parent);
        refresh(true);
        selectList(item.id);
      }
    },
    l ? 'Сохранить' : 'Создать',
    l ? delButton + '<button type="button" id="subList">+ Подсписок</button>' : '',
  );
  for (const b of all('.choice button'))
    b.onclick = () => {
      b.parentNode.querySelector('.active')?.classList.remove('active');
      b.classList.add('active');
      if (b.dataset.color) color = b.dataset.color;
      else symbol = b.dataset.symbol;
    };
  if (l) $('#subList').onclick = () => listEditor(null, l.id);
  if (l)
    $('#del').onclick = () => {
      if (db.lists.some((a) => a.parent === l.id)) {
        $('#error').textContent = 'Сначала перенеси вложенные списки.';
        return;
      }
      if (db.lists.length === 1) {
        $('#error').textContent = 'Оставь хотя бы один список.';
        return;
      }
      const n = db.points.filter((p) => p.list === l.id).length;
      if (n) {
        $('#error').textContent = 'Сначала перенеси или удали метки этого списка (' + n + ').';
        return;
      }
      if (
        confirm('Удалить список «' + l.name + '»?') &&
        save({ ...db, lists: db.lists.filter((a) => a !== l) })
      ) {
        modal.close();
        refresh(true);
      }
    };
}
function endPick() {
  picking = null;
  $('#pick').hidden = true;
  $('#map').classList.remove('picking');
}
function startPick(p) {
  modal.close();
  drawer(false);
  switchView('map');
  map.closePopup();
  picking = p;
  $('#pick').hidden = false;
  $('#map').classList.add('picking');
}
$('#cancelPick').onclick = () => {
  const p = picking;
  endPick();
  if (p?.name || p?.id) editor(p);
};
map.on('click', (e) => {
  if (collecting && !picking) {
    const ll = e.latlng.wrap(),
      kind = $('#drawMode').value;
    if (kind === 'route') addVertex([+ll.lat.toFixed(6), +ll.lng.toFixed(6)]);
    if (kind === 'point') editor({ ...blank(), lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
    return;
  }
  if (!picking) {
    const ll = e.latlng.wrap(),
      b = document.createElement('button');
    b.innerHTML = icon('plus') + 'Добавить метку здесь';
    b.className = 'plain link';
    b.onclick = () => {
      map.closePopup();
      editor({ ...blank(), lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
    };
    L.popup({ className: 'add-here', closeButton: false }).setLatLng(ll).setContent(b).openOn(map);
    return;
  }
  const ll = e.latlng.wrap(),
    p = { ...picking, lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) };
  endPick();
  editor(p);
});
map.on('contextmenu', (e) => {
  if (!picking) {
    const ll = e.latlng.wrap();
    editor({ ...blank(), lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) });
  }
});
function blank() {
  return {
    list: collecting
      ? $('#targetList').value
      : chosen || (db.lists.find((l) => !hidden.has(l.id)) || db.lists[0]).id,
    group: $('#group').value,
    date: $('#year').value,
  };
}
function editor(p) {
  dialog(
    p.path ? (p.id ? 'Изменить маршрут' : 'Новый маршрут') : p.id ? 'Изменить метку' : 'Новая метка',
    `<label>Название<input name="name" value="${esc(p.name)}" autofocus required placeholder="Название места или объекта"></label>
 <label>Список<select name="list">${options(listChoices(), p.list)}</select></label>
 ${p.path ? '<label>Узлы маршрута · широта, долгота<textarea rows="4" name="path" required>' + esc(p.path.map((v) => v.join(', ')).join('\n')) + '</textarea></label>' : '<div class="row"><label>Широта<input name="lat" value="' + esc(p.lat) + '" required></label><label>Долгота<input name="lng" value="' + esc(p.lng) + '" required></label></div><button type="button" id="choose" class="link plain">Указать на карте</button>'}
 <div class="row"><label>Группа<input name="group" list="groups" placeholder="Поездка, проект" value="${esc(p.group)}"></label><label>Год или дата<input name="date" placeholder="2026 или 31.12.2026" value="${esc(showDate(p.date))}"></label></div>
 <datalist id="groups">${unique(db.points.map((a) => a.group).filter(Boolean))
   .map((g) => `<option value="${esc(g)}"></option>`)
   .join('')}</datalist>
 <label>В «Где были»<select name="visit">${options(
   [
     ['Да', 'Был здесь'],
     ['Нет', 'Не учитывать · планы или другие метки'],
   ],
   p.visit || (plannedList(listOf(p.list)?.name) ? 'Нет' : 'Да'),
 )}</select></label>
 <label>Ссылка<input name="url" type="url" placeholder="https://" value="${esc(p.url)}"></label>
 <label>Заметка<textarea name="note" rows="2">${esc(p.note)}</textarea></label>`,
    (o) => {
      const item = { ...validate(o), id: p.id || uid(), list: o.list };
      if (
        !save({
          ...db,
          points: p.id ? db.points.map((a) => (a.id === p.id ? item : a)) : [item, ...db.points],
        })
      )
        return;
      modal.close();
      map.closePopup();
      refresh();
      if (!shown.includes(item)) refresh(true);
      if (p.draft) clearVertices();
      if (view === 'map' && !collecting) focusPoint(item);
      toast('Карта изменена. Сохрани файл или набор на GitHub.');
    },
    'Сохранить',
    p.id ? delButton : '',
  );
  const statusField = $('[name=visit]');
  let picked = !!p.id || !!p.visit;
  statusField.onchange = () => (picked = true);
  $('[name=list]').onchange = (e) => {
    if (!picked) statusField.value = plannedList(listOf(e.target.value)?.name) ? 'Нет' : 'Да';
  };
  if (!p.path)
    $('#choose').onclick = () =>
      startPick({ ...Object.fromEntries(new FormData(modal.querySelector('form'))), id: p.id });
  if (p.id)
    $('#del').onclick = () => {
      if (
        confirm('Удалить метку «' + pointOf(p.id).name + '»?') &&
        save({ ...db, points: db.points.filter((a) => a.id !== p.id) })
      ) {
        modal.close();
        refresh();
      }
    };
}
function selectList(id) {
  chosen = id === 'all' ? '' : id;
  const ids = branch(id);
  hidden = new Set(chosen ? db.lists.map((l) => l.id).filter((k) => !ids.has(k)) : []);
  if (chosen) collapsed.delete(chosen);
  travel.reset();
  refresh();
  if (shown.length && view === 'map') fit(shown);
}
$('#newList').onclick = () => listEditor();
$('#add').onclick = () => {
  endPick();
  editor(blank());
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.open) {
    if (picking) $('#cancelPick').click();
    else drawer(false);
    $('#layerMenu').hidden = true;
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('close' in d) modal.close();
  if ('clear' in d) refresh(true);
  if ('create' in d) $('#add').click();
  if (d.list) selectList(d.list);
  if (d.fold) {
    collapsed.has(d.fold) ? collapsed.delete(d.fold) : collapsed.add(d.fold);
    renderLists();
  }
  if (d.eye) {
    chosen = '';
    const ids = [...branch(d.eye)],
      off = ids.every((id) => hidden.has(id));
    for (const id of ids) off ? hidden.delete(id) : hidden.add(id);
    refresh();
  }
  if (d.settings) listEditor(listOf(d.settings));
  if (d.point) {
    modal.close();
    endPick();
    focusPoint(pointOf(d.point));
  }
  if (d.edit) editor(pointOf(d.edit));
  if (d.filter) {
    if (d.filter === 'list') selectList(d.key);
    else {
      $('#' + d.filter).value = d.key;
      refresh();
    }
  }
});
$('#demo').onclick = () =>
  dialog(
    'Демонстрационные данные',
    '<p>Места и даты приведены для примера. Удалить демонстрационные метки и опустевшие демонстрационные списки?</p><p>Все добавленные и изменённые тобой метки сохранятся.</p>',
    () => {
      const points = db.points.filter((p) => !p.demo),
        lists = db.lists
          .filter((l) => {
            const ids = branch(l.id);
            return db.lists.some((a) => !a.demo && ids.has(a.id)) || points.some((p) => ids.has(p.list));
          })
          .map((l) => ({ ...l, demo: false }));
      if (!lists.length) lists.push({ id: uid(), name: 'Мои места', color: colors[0], icon: 'pin' });
      if (save({ ...db, lists, points })) {
        modal.close();
        refresh(true);
        if (points.length) fit(points);
      }
    },
    'Убрать примеры',
  );
function renderOther() {
  let html = `<h2>${view === 'table' ? 'Таблица меток' : 'Статистика'} · ${shown.length}</h2>`;
  if (!shown.length) html += empty();
  else if (view === 'table') {
    html +=
      '<div class="sheet"><table><thead><tr><th>Название</th><th>Список</th><th>Группа</th><th>Дата</th><th>Широта</th><th>Долгота</th><th>Ссылка</th><th>Заметка</th><th></th></tr></thead><tbody>' +
      shown
        .map(
          (p) =>
            `<tr><td><button class="plain link" data-edit="${p.id}">${esc(p.name)}</button></td><td>${esc(treeNames.get(p.list))}</td><td>${esc(p.group)}</td><td>${showDate(p.date)}</td><td>${p.lat}</td><td>${p.lng}</td><td>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Открыть ↗</a>` : ''}</td><td title="${esc(p.note)}">${esc(p.note)}</td><td><button class="plain" data-point="${p.id}">${icon('pin')}На карте</button></td></tr>`,
        )
        .join('') +
      '</tbody></table></div>';
  } else {
    html += '<div class="stats">';
    for (const [title, field, keyOf] of [
      ['По спискам', 'list', (p) => p.list],
      ['По годам', 'year', (p) => p.date.slice(0, 4)],
      ['По группам', 'group', (p) => p.group],
    ]) {
      const counts = new Map();
      shown.forEach((p) => {
        const k = keyOf(p);
        counts.set(k, (counts.get(k) || 0) + 1);
      });
      html += '<section><h3>' + title + '</h3>';
      for (const [key, n] of [...counts].sort(([a, x], [b, y]) =>
        field === 'year' ? b.localeCompare(a) : y - x,
      )) {
        const l = field === 'list' && listOf(key);
        html += `<button class="bar" data-filter="${field}" data-key="${esc(key)}" ${!key ? 'disabled' : ''}><span>${n}</span>${esc((l && treeNames.get(l.id)) || key || 'Не указано')}<i style="background:${l?.color || colors[0]};width:${(100 * n) / shown.length}%"></i></button>`;
      }
      html += '</section>';
    }
    html += '</div>';
  }
  $('#other').innerHTML = html;
}
refresh();

function download(
  kind,
  points,
  lists,
  title = 'UserDataMap',
  data = makeExport(kind, points, lists, db.travelLevel),
) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
  a.download = title + '.' + kind;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('#export').onclick = () => {
  dialog(
    'Экспорт данных',
    `<label>Состав файла<select name="scope"><option value="all">Все данные (${db.points.length})</option><option value="visible">По текущим фильтрам (${shown.length})</option></select></label>
 <label>Формат<select name="kind"><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV для Excel (.csv)</option><option value="txt">Текст с табуляцией (.txt)</option><option value="geojson">GeoJSON (.geojson)</option><option value="json">Резервная копия (.json)</option></select></label>
 <p class="muted">JSON сохраняет оформление и пустые списки при экспорте всех данных. Для ГИС используй GeoJSON.</p>`,
    ({ scope, kind }) => {
      const filtered = scope === 'visible',
        rows = filtered ? shown : db.points;
      check(rows.length || (!filtered && kind === 'json'), 'Нет меток для экспорта');
      download(
        kind,
        rows,
        filtered
          ? db.lists.filter((l) => {
              const ids = branch(l.id);
              return rows.some((p) => ids.has(p.list));
            })
          : db.lists,
      );
      modal.close();
    },
    'Скачать',
  );
};
async function getFile(file) {
  check(file.size <= 20 * 1024 * 1024, 'Файл больше 20 МБ. Раздели его на части.');
  const bytes = await file.arrayBuffer();
  if (/\.xlsx?$/i.test(file.name)) {
    const book = XLSX.read(bytes, { type: 'array', cellDates: true, cellHTML: false });
    const cells = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1,
      defval: '',
      blankrows: false,
    });
    return { rows: records(cells) };
  }
  let s;
  try {
    s = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    s = new TextDecoder('windows-1251').decode(bytes);
  }
  return /\.json$|\.geojson$/i.test(file.name) ? decodeJSON(s) : decodeTable(s);
}
$('#import').onclick = () => {
  let batch;
  dialog(
    'Импорт меток',
    `<p class="muted">Новые метки добавятся к текущей карте. Для замены выбери «Файл → Открыть файл». Для Excel читается первый лист.</p>
 <input id="file" type="file" accept=".xlsx,.xls,.txt,.csv,.tsv,.geojson,.json" aria-label="Файл">
 <label>Вставить текст<textarea rows="3" id="paste" placeholder="Дворцовый мост;59.9407;30.3086"></textarea></label>
 <small>Порядок без заголовков — название, широта, долгота, список, группа, дата, ссылка, заметка, посещено (Да/Нет). Разделитель — точка с запятой, табуляция или запятая.</small>
 <button type="button" class="plain link" id="sample">${icon('down')}Шаблон Excel</button>
 <label>Если список не указан<select id="target">${options(
   listChoices().map(([, n]) => [n, n]),
   treeNames.get(blank().list),
 )}</select></label>
 <p id="preview"></p><div id="examples" class="muted"></div>`,
    () => {
      check(batch, 'Выбери файл или вставь текст');
      if (!save({ ...db, lists: db.lists.concat(batch.lists), points: batch.points.concat(db.points) }))
        return;
      modal.close();
      drawer(false);
      refresh(true);
      switchView('map');
      if (batch.points.length) fit(batch.points);
      toast('Добавлено меток — ' + batch.points.length);
    },
    'Добавить',
  );
  $('#submit').disabled = true;
  let rev = 0;
  const submit = $('#submit');
  async function preview() {
    const current = ++rev;
    batch = null;
    submit.disabled = true;
    $('#error').textContent = $('#examples').textContent = $('#preview').textContent = '';
    const file = $('#file').files[0],
      source = $('#paste').value.trim();
    if (!file && !source) return;
    try {
      const input = file
        ? await getFile(file)
        : /^[{\[]/.test(source)
          ? decodeJSON(source)
          : { rows: records(csvRows(source)) };
      if (current !== rev || !submit.isConnected) return;
      batch = stage(input, db, $('#target').value);
      $('#preview').textContent =
        `Новых меток — ${batch.points.length}, списков — ${batch.lists.length}. Повторов — ${batch.duplicates}, ошибок — ${batch.errors.length}.`;
      $('#examples').textContent = batch.points
        .slice(0, 100)
        .map((p) => p.name + ' (' + p.lat + ', ' + p.lng + ')')
        .join(' · ')
        .slice(0, 6000);
      $('#error').textContent = batch.errors.length
        ? ['Эти строки будут пропущены', ...batch.errors.slice(0, 5)].join('\n')
        : '';
      submit.disabled = !batch.points.length && !batch.lists.length;
    } catch (e) {
      if (current === rev && submit.isConnected)
        $('#error').textContent = 'Не удалось прочитать данные. ' + e.message;
    }
  }
  $('#file').onchange = () => {
    $('#paste').value = '';
    preview();
  };
  $('#paste').oninput = () => {
    $('#file').value = '';
    preview();
  };
  $('#target').onchange = preview;
  $('#sample').onclick = () => download('xlsx', [], [], 'UserDataMap-template');
};
function clearVertices() {
  vertices = [];
  guide?.remove();
  guide = null;
  updateDrawing();
}
function updateDrawing() {
  const mode = $('#drawMode').value;
  $('#undoVertex').hidden = $('#doneRoute').hidden = mode !== 'route';
  $('#doneRoute').disabled = vertices.length < 2;
  $('#hint').textContent =
    mode === 'point'
      ? 'Нажимай на карту для добавления мест'
      : mode === 'move'
        ? 'Нажми на существующую метку для переноса'
        : 'Выбери точки пути · ' + vertices.length;
}
function stopDrawing() {
  collecting = false;
  clearVertices();
  $('#collectBody').hidden = true;
  $('#collectStart').hidden = false;
}
function addVertex(v) {
  vertices.push(v);
  guide?.remove();
  guide = L.layerGroup().addTo(map);
  L.polyline(vertices, { interactive: false, dashArray: '6 5' }).addTo(guide);
  for (const pt of vertices)
    L.circleMarker(pt, { radius: 5, interactive: false, fillOpacity: 1 }).addTo(guide);
  updateDrawing();
}
$('#collectStart').onclick = () => {
  collecting = true;
  $('#collectBody').hidden = false;
  $('#collectStart').hidden = true;
  map.closePopup();
  updateDrawing();
};
$('#child').onclick = () => listEditor(null, $('#targetList').value);
$('#stopCollect').onclick = () => {
  if (!vertices.length || confirm('Отменить ввод маршрута?')) stopDrawing();
};
$('#drawMode').onchange = (e) => {
  if (vertices.length && !confirm('Отменить ввод маршрута?')) {
    e.target.value = 'route';
    return;
  }
  clearVertices();
  if (e.target.value === 'move') {
    $('[data-mode=pins]').click();
    const target = $('#targetList').value;
    refresh(true);
    $('#targetList').value = target;
  }
};
$('#undoVertex').onclick = () => {
  vertices.pop();
  const last = vertices.pop();
  if (last) addVertex(last);
  else clearVertices();
};
$('#doneRoute').onclick = () => editor({ ...blank(), path: vertices, draft: true });
$('#story').onclick = () => {
  const prompt =
    'Преобразуй мой рассказ в JSON-массив для UserDataMap. Верни только JSON. У каждого места name, list (путь через ›, например Путешествия › Италия › Ломбардия › Милан), lat, lng в десятичных градусах, date (ГГГГ или ГГГГ-ММ-ДД либо пусто), group, note, visit (Да или Нет для планов). Для явно описанных маршрутов используй отдельные объекты с path из пар [широта, долгота] в порядке остановок. Не придумывай посещения, даты или точные координаты. Отметь приближения в note. Для неоднозначных мест оставь координаты пустыми и задай уточняющие вопросы отдельно. Мой рассказ — ';
  dialog(
    'Из рассказа о поездке',
    '<p>Скопируй задание в ChatGPT и допиши рассказ. Проверь предложенные места и маршруты. Вставь ответ в окно импорта.</p><textarea id="taskText" rows="6" readonly>' +
      esc(prompt) +
      '</textarea><button type="button" id="copyTask">Скопировать задание</button>',
    () => $('#import').click(),
    'Вставить ответ',
  );
  $('#copyTask').onclick = async () => {
    $('#taskText').select();
    try {
      await navigator.clipboard.writeText(prompt);
      $('#copyTask').textContent = 'Скопировано';
    } catch {
      document.execCommand('copy');
    }
  };
};

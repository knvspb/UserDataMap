'use strict';
// The atlas is fetched once. Point coordinates, search and geometry tests stay local.
const travel = (() => {
  const keys = ['countries', 'regions', 'cities', 'hex'],
    titles = ['Посещённые страны', 'Посещённые регионы', 'Городские территории', 'Посещённые ячейки'];
  const colors = ['#73cbd3', '#1299a1', '#086779'],
    ink = (n) => colors[n >= 5 ? 2 : n >= 2 ? 1 : 0];
  let level = 'countries',
    world,
    canvas,
    loading,
    atlas,
    custom = null,
    selected = null,
    rows = [],
    counts = {},
    active = [],
    dots = [],
    frame,
    results = new WeakMap();
  const bins = 4;
  const key = (x, y) => Math.floor(x / bins) + ',' + Math.floor(y / bins);
  function model(name, code, polygons) {
    const parts = polygons.map((rings) => {
      let minX = 180,
        maxX = -180,
        minY = 90,
        maxY = -90;
      const path = new Path2D();
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const x = ring[i],
            y = ring[i + 1];
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          if (i) path.lineTo(x, -y);
          else path.moveTo(x, -y);
        }
        path.closePath();
      }
      return { minX, minY, maxX, maxY, path, rings };
    });
    return { name, code, parts };
  }
  function index(shapes) {
    const grid = new Map();
    for (const shape of shapes)
      for (const part of shape.parts) {
        const { minX, minY, maxX, maxY } = part;
        const obj = { part, shape };
        for (let i = Math.floor(minX / bins); i <= Math.floor(maxX / bins); i++) {
          for (let j = Math.floor(minY / bins); j <= Math.floor(maxY / bins); j++) {
            const id = i + ',' + j;
            if (!grid.has(id)) grid.set(id, []);
            grid.get(id).push(obj);
          }
        }
      }
    return { grid, shapes };
  }
  function decode(data) {
    return index(
      data.map(([name, code, polys]) => {
        for (const rings of polys)
          for (const ring of rings) {
            let x = 0,
              y = 0;
            for (let i = 0; i < ring.length; i += 2) {
              x += ring[i];
              y += ring[i + 1];
              ring[i] = x / 10000;
              ring[i + 1] = y / 10000;
            }
          }
        return model(name, code, polys);
      }),
    );
  }
  function inside(rings, x, y) {
    let hit = false;
    for (const r of rings) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if (
          r[i + 1] > y !== r[j + 1] > y &&
          x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]
        )
          hit = !hit;
      }
    }
    return hit;
  }
  function lookup(dataset, x, y, code) {
    let match;
    for (const { part, shape } of dataset.grid.get(key(x, y)) || []) {
      if (x < part.minX || x > part.maxX || y < part.minY || y > part.maxY) continue;
      if (!inside(part.rings, x, y)) continue;
      if (!code || shape.code === code) return shape;
      match = shape;
    }
    return match;
  }
  async function load() {
    const embedded = $('#embeddedAtlas') ? JSON.parse($('#embeddedAtlas').textContent) : null;
    const files = await Promise.all(
      ['countries', 'regions0', 'regions1', 'cities', 'places'].map(async (name) => {
        let blob;
        if (embedded) blob = new Blob([Uint8Array.from(atob(embedded[name]), (c) => c.charCodeAt(0))]);
        else {
          const response = await fetch('atlas/' + name + '.gzbin');
          check(response.ok, 'Не удалось загрузить границы.');
          blob = await response.blob();
        }
        const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).json();
      }),
    );
    const [c, r1, r2, u, places] = files;
    const countries = decode(c),
      regions = decode(r1.concat(r2)),
      cities = decode(u);
    const names = new Map(countries.shapes.map((s) => [s.code, s]));
    atlas = { countries, regions, cities, names, places };
  }
  function locate(p) {
    if (results.has(p)) return results.get(p);
    const { lng: x, lat: y } = p;
    let c = lookup(atlas.countries, x, y),
      r = lookup(atlas.regions, x, y, c?.code);
    if (!c && r) c = atlas.names.get(r.code);
    if (c && r && c.code !== r.code) r = null;
    const u = (custom && lookup(custom, x, y)) || lookup(atlas.cities, x, y, c?.code);
    const value = { countries: c, regions: r, cities: u };
    results.set(p, value);
    return value;
  }
  // Pointy-top hexagons in the map's equirectangular projection. Longitude wraps every 360°.
  let step = Number($('#hexStep').value);
  const cells = new Map();
  const spacing = () => (step * Math.sqrt(3)) / 2;
  const stepText = () => step.toLocaleString('ru-RU', { maximumFractionDigits: 4 }) + '°';
  function hexAt(x, y, point) {
    const row = Math.floor(y / spacing());
    let best = Infinity,
      cx,
      cy,
      id;
    // In each of the two nearest rows only the closest centre can win.
    for (let j = row; j <= row + 1; j++) {
      const offset = (j & 1) / 2;
      const i = Math.round(x / step - offset);
      const u = (i + offset) * step,
        v = j * spacing();
      const d = (u - x) ** 2 + (v - y) ** 2;
      if (d < best) {
        best = d;
        const cols = Math.round(360 / step);
        const col = ((((i + cols / 2) % cols) + cols) % cols) - cols / 2;
        id = col + ',' + j;
        cx = (col + offset) * step;
        cy = v;
      }
    }
    if (!cells.has(id) && point) cells.set(id, { cx, cy, id });
    return cells.get(id);
  }
  function hexLayer(ctx, project, scale, bounds, areas, palette, border, mesh, interactive) {
    const { west, east, north, south } = bounds;
    const size = step * scale;
    const [left, top] = project(-180, 90);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, 360 * scale, 180 * scale);
    ctx.clip();
    ctx.lineJoin = 'round';
    const hex = (x, y, w) => {
      const h = w / Math.sqrt(3);
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + w / 2, y - h / 2);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x - w / 2, y + h / 2);
      ctx.lineTo(x - w / 2, y - h / 2);
      ctx.closePath();
    };
    if ($('#hexMesh').checked && size >= (interactive && ctx.canvas.clientWidth < 700 ? 4.5 : 8)) {
      ctx.beginPath();
      const y0 = Math.floor(Math.max(-90, south) / spacing()) - 1;
      const y1 = Math.ceil(Math.min(90, north) / spacing()) + 1;
      const x0 = Math.floor(Math.max(-180, west) / step) - 1;
      const x1 = Math.ceil(Math.min(180, east) / step) + 1;
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          const [x, y] = project((i + (j & 1) / 2) * step, j * spacing());
          hex(x, y, size);
        }
      }
      ctx.strokeStyle = mesh;
      ctx.lineWidth = interactive ? (size < 8 ? 0.5 : 0.65) : 0.9;
      ctx.stroke();
    }
    const width = Math.max(interactive ? 7 : 11, size);
    for (const [s, visits] of areas) {
      if (s.cy + width / scale < south || s.cy - width / scale > north) continue;
      const n = visits.length;
      const focused = interactive && selected === s;
      for (const lng of s.cx === -180 ? [-180, 180] : [s.cx]) {
        if (lng + width / scale < west || lng - width / scale > east) continue;
        const [x, y] = project(lng, s.cy);
        if (interactive && size < width) dots.push({ s, x, y });
        ctx.beginPath();
        hex(x, y, width);
        ctx.fillStyle = palette[n >= 5 ? 2 : n >= 2 ? 1 : 0];
        ctx.fill();
        ctx.lineWidth = focused ? 2.3 : width >= 18 ? 1.4 : 0.85;
        ctx.strokeStyle = focused ? '#153b59' : border;
        ctx.stroke();
        if (interactive && !focused && width > 29) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '600 ' + Math.min(19, width * 0.42) + 'px Plex,sans-serif';
          ctx.fillStyle = n === 1 ? '#063e51' : '#fff';
          ctx.fillText(String(n), x, y, width * 0.75);
        }
      }
    }
    ctx.restore();
  }
  const current = () => counts[level];
  const title = (s) => s.name || 'Зона у «' + (current().get(s)?.[0].name || 'метки') + '»';
  let manual = '',
    pendingFit = false;
  function reset() {
    manual = '';
    selected = null;
    pendingFit = true;
  }
  function preferred() {
    const pref = db.travelLevel || 'lists';
    if (manual) return manual;
    if (pref === 'lists' && listOf(chosen)?.level) return listOf(chosen).level;
    if (keys.includes(pref)) return pref;
    return world.getZoom() < 2 ? 'countries' : world.getZoom() < 5 ? 'regions' : 'cities';
  }
  $('#levelSettings').onclick = () =>
    dialog(
      'Уровень отображения',
      '<label>Где были<select name="travelLevel">' +
        options(viewLevels, db.travelLevel || 'lists') +
        '</select></label><p>В режиме «По списку и масштабу» приоритет имеет уровень выбранной папки. При увеличении масштаба страны сменяются регионами, затем городами. Кнопки над картой временно меняют уровень.</p>',
      ({ travelLevel }) => {
        save({ ...db, travelLevel });
        manual = '';
        selected = null;
        modal.close();
        render();
      },
    );
  const stops = new WeakMap();
  function nodes(p) {
    if (!p.path) return [p];
    if (!stops.has(p))
      stops.set(
        p,
        p.path.map(([lat, lng]) => ({ ...p, lat, lng })),
      );
    return stops.get(p);
  }
  function groupVisits(points, clip) {
    const groups = Object.fromEntries(keys.map((k) => [k, new Map()]));
    for (const obj of points) {
      const seen = new Set();
      for (const p of nodes(obj)) {
        if (clip && !clip.contains(coords(p))) continue;
        const areas = locate(p);
        for (const k of keys) {
          const s = k === 'hex' ? hexAt(p.lng, p.lat, p) : areas[k];
          if (!s || seen.has(s)) continue;
          seen.add(s);
          if (!groups[k].has(s)) groups[k].set(s, []);
          groups[k].get(s).push(p);
        }
      }
    }
    return groups;
  }
  function drawPaths(ctx, project, points, color) {
    ctx.save();
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    for (const p of points)
      if (p.path) {
        ctx.strokeStyle = color || listOf(p.list).color;
        ctx.beginPath();
        for (const [y, x] of p.path) ctx.lineTo(...project(x, y));
        ctx.stroke();
        for (const [y, x] of [p.path[0], p.path.at(-1)]) {
          ctx.beginPath();
          ctx.arc(...project(x, y), 4, 0, Math.PI * 2);
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fill();
        }
      }
    ctx.restore();
  }
  function regroup() {
    active = shown.filter((p) => p.visit !== 'Нет');
    cells.clear();
    counts = groupVisits(active);
    if (level === 'hex' && selected) selected = cells.get(selected.id) || null;
    const seen = new Set(),
      repeated = new Set();
    for (const [cell, pts] of counts.hex) {
      const places = unique(pts.map((p) => locate(p).cities?.name || p.name));
      cell.name = places.slice(0, 2).join(' · ') + (places.length > 2 ? ' +' + (places.length - 2) : '');
      if (seen.has(cell.name)) repeated.add(cell.name);
      seen.add(cell.name);
    }
    const digits = step >= 1 ? 1 : step >= 0.05 ? 2 : 3;
    for (const cell of counts.hex.keys()) {
      if (repeated.has(cell.name)) {
        const { cx, cy } = cell;
        cell.name +=
          ' · ' +
          Math.min(90, Math.abs(cy)).toFixed(digits) +
          (cy >= 0 ? '° N' : '° S') +
          ' ' +
          Math.abs(cx).toFixed(digits) +
          (cx >= 0 ? '° E' : '° W');
      }
    }
    $('#hexTools').hidden = level !== 'hex';
    if (!current().has(selected)) selected = null;
    rows = [...current().keys()].sort(
      (a, b) => current().get(b).length - current().get(a).length || title(a).localeCompare(title(b), 'ru'),
    );
    for (const k of keys) {
      const b = $('[data-level="' + k + '"]');
      b.classList.toggle('active', k === level);
      b.setAttribute('aria-pressed', String(k === level));
      b.querySelector('b').textContent = counts[k].size;
    }
    $('#tripSummary').textContent =
      'Учтено меток — ' +
      active.length +
      ' из ' +
      shown.length +
      (active.some((p) => p.demo) ? ' · Демо' : '');
    $('#tripTitle').textContent = selected ? title(selected) : titles[keys.indexOf(level)];
    $('#tripBack').hidden = !selected;
    $('#loadCities').hidden = level !== 'cities';
    $('#loadCities').textContent = custom ? 'Сбросить границы' : 'Границы GeoJSON';
    $('#tripItems').innerHTML = selected
      ? current()
          .get(selected)
          .map(
            (p) =>
              '<button data-point="' +
              p.id +
              '">' +
              icon('pin') +
              '<span>' +
              esc(p.name) +
              '</span></button>',
          )
          .join('')
      : rows
          .map(
            (s, i) =>
              '<button data-zoom="' +
              i +
              '"><i style="background:' +
              ink(current().get(s).length) +
              '"></i><span>' +
              esc(title(s)) +
              '</span><b>' +
              current().get(s).length +
              '</b></button>',
          )
          .join('');
    const lost = level === 'hex' ? [] : active.filter((p) => nodes(p).some((n) => !locate(n)[level]));
    $('#tripNote').innerHTML =
      (level === 'cities'
        ? custom
          ? 'Местные границы и застройка Natural Earth. '
          : 'Контуры застройки, не границы муниципалитетов. '
        : '') +
      (lost.length
        ? '<button class="plain link" id="unmatched">Вне контуров · ' + lost.length + '</button>'
        : '');
    if (lost.length)
      $('#unmatched').onclick = () =>
        dialog(
          'Метки вне контуров',
          '<p>Для этих координат нет подходящего контура на выбранном уровне.</p>' + lost.map(entry).join(''),
        );
    message(
      !active.length
        ? 'Нет посещённых мест в выборке. Проверь фильтры и отметку «Был здесь».'
        : !rows.length
          ? 'Метки вне доступных контуров.'
          : '',
    );
    draw();
  }
  function message(text) {
    $('#tripMsg').textContent = text;
    $('#tripMsg').hidden = !text;
  }
  function home() {
    selected = null;
    const size = world.getSize();
    const z = Math.log2(Math.max(0.2, Math.min((size.x - 28) / 512, (size.y - 12) / 230)));
    world.setView([7, 0], z, { animate: false });
  }
  function focus(s) {
    if (!current().has(s)) return;
    selected = s;
    const points = current().get(s);
    if (level === 'hex') {
      const x = s.cx === -180 && points[0].lng > 0 ? 180 : s.cx;
      const b = L.latLngBounds([s.cy - step * 0.95, x - step * 0.95], [s.cy + step * 0.95, x + step * 0.95]);
      world.fitBounds(b, { animate: false, padding: [28, 22], maxZoom: 14 });
      regroup();
      return;
    }
    const bounds = L.latLngBounds(points.map(coords));
    // Skip distant islands when framing a country or a far-eastern region at the date line.
    const main = s.parts.reduce((best, p) => (area(p) > area(best) ? p : best));
    function area(p) {
      return (p.maxX - p.minX) * (p.maxY - p.minY);
    }
    for (const part of s.parts) {
      if (
        part !== main &&
        !points.some(
          (p) => p.lng >= part.minX && p.lng <= part.maxX && p.lat >= part.minY && p.lat <= part.maxY,
        )
      )
        continue;
      if (
        Math.abs(part.minX - bounds.getCenter().lng) > 180 &&
        !points.some((p) => p.lng >= part.minX && p.lng <= part.maxX)
      )
        continue;
      bounds.extend([part.minY, part.minX]);
      bounds.extend([part.maxY, part.maxX]);
    }
    world.fitBounds(bounds, { animate: false, padding: [36, 24], maxZoom: 12 });
    regroup();
  }
  function draw() {
    if (!world || !atlas || view !== 'travel' || !counts[level]) return;
    const { x: w, y: h } = world.getSize(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#f1f7fb';
    ctx.fillRect(0, 0, w, h);
    const [lng, lat] = [world.getCenter().lng, world.getCenter().lat],
      k = world.options.crs.scale(world.getZoom()) / 180;
    const X = w / 2 - lng * k,
      Y = h / 2 + lat * k;
    const west = -X / k,
      east = (w - X) / k,
      south = (Y - h) / k,
      north = Y / k;
    ctx.save();
    ctx.translate(X, Y);
    ctx.scale(k, k);
    ctx.lineJoin = 'round';
    function paintShape(s, fill, stroke, width) {
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width / k;
      for (const p of s.parts) {
        if (p.maxX < west || p.minX > east || p.maxY < south || p.minY > north) continue;
        if (fill) ctx.fill(p.path, 'evenodd');
        if (width) ctx.stroke(p.path);
      }
    }
    for (const s of atlas.countries.shapes)
      paintShape(s, level === 'hex' && step * k < 9 ? '#c2d4e2' : '#d4e0ea', '#ffffff', 0.9);
    if (level !== 'countries' && k > 5) {
      for (const s of atlas.regions.shapes) paintShape(s, null, '#ffffff', level === 'regions' ? 0.85 : 0.55);
    }
    if (level !== 'hex')
      for (const s of rows) {
        const v = current().get(s).length;
        paintShape(s, ink(v), selected === s ? '#0c405d' : '#fff', selected === s ? 2 : 0.8);
      }
    ctx.restore();
    dots = [];
    if (level === 'hex')
      hexLayer(
        ctx,
        (x, y) => [X + x * k, Y - y * k],
        k,
        { west, east, north, south },
        current(),
        colors,
        '#fff',
        step * k < 9 ? 'rgba(70,111,135,.085)' : 'rgba(70,111,135,.16)',
        true,
      );
    else
      for (const s of rows) {
        const p = current().get(s)[0];
        if (s.parts.some((q) => (q.maxX - q.minX) * k > 14 && (q.maxY - q.minY) * k > 10)) continue;
        const x = X + k * p.lng,
          y = Y - k * p.lat;
        if (x < 0 || x > w || y < 0 || y > h) continue;
        dots.push({ x, y, s });
        ctx.beginPath();
        ctx.arc(x, y, 4.7, 0, Math.PI * 2);
        ctx.fillStyle = ink(current().get(s).length);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    drawPaths(ctx, (x, y) => [X + x * k, Y - y * k], active);
    if (selected) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#174460';
      ctx.lineWidth = 2;
      for (const p of current().get(selected)) {
        ctx.beginPath();
        ctx.arc(X + k * p.lng, Y - k * p.lat, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  function hit(e) {
    const { x, y } = e.containerPoint,
      { lng, lat } = e.latlng;
    const item = dots.find((d) => Math.hypot(d.x - x, d.y - y) < 7);
    if (level === 'hex') {
      if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return;
      const cell = hexAt(lng, lat);
      return current().has(cell) ? cell : item?.s;
    }
    if (item) return item.s;
    return (level === 'cities' && custom && lookup(custom, lng, lat)) || lookup(atlas[level], lng, lat);
  }
  function setup() {
    world = L.map('world', {
      crs: L.CRS.EPSG4326,
      zoomControl: false,
      attributionControl: false,
      minZoom: -2,
      maxZoom: 14,
      maxBounds: [
        [-90, -180],
        [90, 180],
      ],
      maxBoundsViscosity: 1,
      zoomSnap: 0,
      zoomDelta: 0.75,
      zoomAnimation: false,
      fadeAnimation: false,
    });
    canvas = document.createElement('canvas');
    canvas.className = 'tripCanvas';
    world.getContainer().prepend(canvas);
    const tip = L.tooltip({ direction: 'top', offset: [0, -10], opacity: 1 });
    world.on('move resize zoom', () => {
      tip.remove();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    });
    world.on('mousemove', (e) => {
      if (!atlas || !counts[level] || e.originalEvent.buttons) return;
      const s = hit(e);
      if (!s || (!s.name && !current().has(s))) {
        tip.remove();
        return;
      }
      const count = current().get(s)?.length;
      tip
        .setLatLng(e.latlng)
        .setContent(esc(title(s)) + (count ? ' · ' + count : ''))
        .addTo(world);
    });
    world.on('zoomend', () => {
      if (atlas && view === 'travel' && !selected && level !== preferred()) {
        level = preferred();
        regroup();
      }
    });
    world.on('mouseout', () => tip.remove());
    world.on('click', (e) => {
      if (!atlas || !counts[level]) return;
      const s = hit(e);
      if (current().has(s)) {
        focus(s);
        return;
      }
      if (e.latlng.lat < -90 || e.latlng.lat > 90 || Math.abs(e.latlng.lng) > 180) return;
      const b = document.createElement('button');
      b.className = 'plain link';
      b.textContent = 'Добавить место';
      b.onclick = () => {
        world.closePopup();
        editor({
          ...blank(),
          name: s?.name || '',
          lat: e.latlng.lat.toFixed(5),
          lng: e.latlng.lng.toFixed(5),
          visit: 'Да',
        });
      };
      L.popup({ closeButton: false }).setLatLng(e.latlng).setContent(b).openOn(world);
    });
    $('#worldReset').onclick = () => {
      home();
      if (atlas) regroup();
    };
    $('#zoomIn').onclick = () => world.zoomIn();
    $('#zoomOut').onclick = () => world.zoomOut();
    new ResizeObserver(() => {
      if (view === 'travel') {
        world.invalidateSize({ pan: false });
        draw();
      }
    }).observe($('#world'));
    home();
  }
  async function render() {
    if (!world) setup();
    world.invalidateSize({ pan: false });
    if (!atlas) {
      message('Загружаем контуры карты…');
      try {
        await (loading ??= load());
      } catch (e) {
        loading = null;
        message('Не удалось открыть границы. Обнови страницу в современном браузере.');
        console.error(e);
        return;
      }
    }
    if (view === 'travel') {
      if (pendingFit) {
        pendingFit = false;
        if (chosen && shown.length)
          world.fitBounds(L.latLngBounds(shown.flatMap((p) => p.path || [coords(p)])), {
            animate: false,
            padding: [45, 45],
            maxZoom: 6,
          });
        else home();
      }
      if (!selected) level = preferred();
      regroup();
    }
  }
  all('[data-level]').forEach(
    (b) =>
      (b.onclick = () => {
        manual = level = b.dataset.level;
        if (!atlas) {
          for (const tab of all('[data-level]')) tab.classList.toggle('active', tab === b);
          return;
        }
        selected = null;
        world.closePopup();
        regroup();
      }),
  );
  $('#hexStep').onchange = (e) => {
    step = Number(e.target.value);
    selected = null;
    world.closePopup();
    regroup();
  };
  $('#hexMesh').onchange = draw;
  $('#tripItems').onclick = (e) => {
    const b = e.target.closest('[data-zoom]');
    if (b) focus(rows[+b.dataset.zoom]);
  };
  $('#tripBack').onclick = () => {
    home();
    if (atlas) regroup();
  };
  $('#tripDetails').onclick = () =>
    dialog(
      'Как считаем поездки',
      '<p>Каждая закрашенная территория содержит хотя бы одну метку «Был здесь». Названия списков, год, группа и поиск работают так же, как на основной карте.</p><p>Числа наверху — количество разных территорий. Цвет показывает количество меток, включая повторные посещения. Малые территории на общем плане дополнительно отмечены кружками.</p><p>Шестиугольники объединяют метки независимо от границ. Ширина ячейки задаётся в градусах долготы. Сетка закреплена на карте, её площадь на местности уменьшается к полюсам. При отдалении мелкие ячейки показаны увеличенными значками. В подписях указаны названия городов или меток. Когда названия повторяются, добавлены координаты центра ячейки. Шаг и видимость сетки сохраняются в JPG.</p><p>Границы стран и регионов обобщены по Natural Earth. Острова, спорные территории, пограничные и прибрежные точки могут определяться неточно.</p><p>«Города» показывает контуры плотной застройки Natural Earth по спутниковым данным 2002–2003 годов. Несколько городов могут входить в один контур. Через «Границы GeoJSON» можно добавить уточнённые полигоны для текущего сеанса.</p>',
    );
  $('#tripFind').onclick = () => {
    if (!atlas) return toast('Дождись загрузки границ');
    dialog(
      'Найти город',
      '<input type="search" id="cityQuery" placeholder="Например, Рим" autofocus><p class="muted">Выбери город из справочника Natural Earth, чтобы создать метку в его центре. Если города нет, укажи точку на основной карте.</p><div id="cityOptions"></div>',
    );
    const search = () => {
      const q = $('#cityQuery').value.toLowerCase().trim().replace(/ё/g, 'е');
      const found = atlas.places
        .filter(([name]) => name.toLowerCase().replace(/ё/g, 'е').includes(q))
        .sort(([a], [b]) => Number(b.toLowerCase().startsWith(q)) - Number(a.toLowerCase().startsWith(q)))
        .slice(0, 8);
      $('#cityOptions').innerHTML =
        found
          .map(
            ([name, code], i) =>
              '<button type="button" class="plain" data-city="' +
              i +
              '">' +
              icon('pin') +
              esc(name) +
              '<small>' +
              esc(atlas.names.get(code)?.name || code) +
              '</small></button>',
          )
          .join('') || '<p>Совпадений нет.</p>';
      $('#cityOptions').onclick = (e) => {
        const b = e.target.closest('[data-city]');
        if (!b) return;
        const [name, code, lng, lat] = found[b.dataset.city];
        const l = db.lists.find((l) => !hidden.has(l.id) && /путешеств|поездки/i.test(l.name));
        editor({ ...blank(), name, lat, lng, visit: 'Да', list: l?.id || blank().list });
      };
    };
    $('#cityQuery').oninput = search;
    search();
  };
  $('#loadCities').onclick = () => {
    if (custom) {
      custom = null;
      results = new WeakMap();
      selected = null;
      regroup();
      return;
    }
    $('#shapeFile').click();
  };
  $('#shapeFile').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      check(f.size <= 20 * 1024 * 1024, 'Файл больше 20 МБ');
      const data = JSON.parse(await f.text()),
        features = data.type === 'FeatureCollection' ? data.features : [data];
      const shapes = features.map((f, i) => {
        const { type, coordinates } = f.geometry || {},
          p = f.properties || {};
        check(
          ['Polygon', 'MultiPolygon'].includes(type),
          'Нужны полигоны Polygon или MultiPolygon в WGS 84.',
        );
        const polys = (type === 'Polygon' ? [coordinates] : coordinates).map((poly) => {
          check(poly.length, 'Пустой полигон');
          return poly.map((r) => {
            check(r.length >= 4, 'Незамкнутая граница');
            return r.flatMap(([x, y]) => [coord(x, 180), coord(y, 90)]);
          });
        });
        check(polys.length, 'Нет координат');
        return model(
          clean(p['name:ru'] || p.name_ru || p.name || p.NAME || p['Название']) || 'Город ' + (i + 1),
          '',
          polys,
        );
      });
      check(shapes.length, 'Нет полигонов');
      custom = index(shapes);
      results = new WeakMap();
      selected = null;
      regroup();
      toast('Загружено контуров — ' + shapes.length);
    } catch (err) {
      toast(err.message);
    }
  };
  $('#tripImage').onclick = () => {
    if (!atlas || !active.length) return toast('Нет посещённых мест для сохранения');
    const screen = active.filter((p) => nodes(p).some((n) => world.getBounds().contains(coords(n))));
    const datasets = {
      world: { points: active, areas: counts },
      screen: { points: screen, areas: groupVisits(screen, world.getBounds()) },
    };
    function defaults(local) {
      const points = local ? screen : active;
      const years = unique(points.map((p) => p.date.slice(0, 4)).filter(Boolean)).sort();
      return {
        posterName: local && selected ? title(selected) : 'Мои путешествия',
        posterSub: years.length
          ? [years[0], years.at(-1)].filter((y, i) => !i || y !== years[0]).join('–')
          : '',
      };
    }
    const local = !!selected && screen.length > 0;
    let auto = defaults(local);
    function paint(canvas) {
      poster(canvas, datasets[$('#crop').value]);
    }
    dialog(
      'Сохранить карту в JPG',
      '<canvas id="poster" width="1280" height="720"></canvas><label>Заголовок<input id="posterName" maxlength="60" value="' +
        esc(auto.posterName) +
        '"></label>' +
        '<div class="row"><label>Оформление<select id="theme"><option value="night">Ночное</option><option value="paper">Светлое</option></select></label>' +
        '<label>Охват<select id="crop"><option value="world">Весь мир</option><option value="screen" ' +
        (local ? 'selected' : screen.length ? '' : 'disabled') +
        '>Как на экране</option></select></label></div>' +
        '<div class="row"><label>Подпись<input id="posterSub" maxlength="65" value="' +
        esc(auto.posterSub) +
        '"></label><label>Разрешение<select id="outputSize"><option value="3840">3840 × 2160</option><option value="1920">1920 × 1080</option></select></label></div>' +
        '<label class="check" id="showPlaces"><input type="checkbox" id="drawPlaces" ' +
        (selected || !rows.length ? 'checked' : '') +
        '>Показать точки посещений</label>' +
        '<p class="muted">Счётчики и заливка учитывают фильтры и выбранный охват карты.</p>',
      () => {
        const canvas = document.createElement('canvas');
        canvas.width = +$('#outputSize').value;
        canvas.height = (canvas.width * 9) / 16;
        paint(canvas);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              toast('Не удалось создать JPG');
              return;
            }
            download('jpg', [], [], 'UserDataMap-' + level, blob);
            modal.close();
          },
          'image/jpeg',
          0.965,
        );
      },
      'Скачать JPG',
    );
    $('#crop').oninput = () => {
      const next = defaults($('#crop').value === 'screen');
      for (const field of Object.keys(auto)) {
        const el = $('#' + field);
        if (el.value === auto[field]) el.value = next[field];
      }
      auto = next;
    };
    let redraw;
    modal.querySelector('form').oninput = () => {
      cancelAnimationFrame(redraw);
      redraw = requestAnimationFrame(() => {
        if ($('#poster')) paint($('#poster'));
      });
    };
    paint($('#poster'));
  };
  function poster(output, { points, areas }) {
    const ctx = output.getContext('2d'),
      night = $('#theme').value === 'night',
      full = $('#crop').value === 'world';
    ctx.setTransform(output.width / 1920, 0, 0, output.width / 1920, 0, 0);
    const fg = night ? '#f8f6ee' : '#152f46',
      muted = night ? '#abbfd3' : '#506a7b',
      line = night ? '#35516c' : '#ccd9dc',
      country = night ? '#324d68' : '#d7e1e2',
      border = night ? '#162c45' : '#fdfbf4',
      accent = night ? '#ffc571' : '#00796f',
      palette = night ? ['#ffdf95', '#ffad54', '#ff7141'] : ['#63cabc', '#139b90', '#00695f'];
    const grad = ctx.createLinearGradient(0, 0, 1800, 1080);
    grad.addColorStop(0, night ? '#112b46' : '#fbfaf5');
    grad.addColorStop(1, night ? '#07182c' : '#edf5f5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1920, 1080);
    const label = (str, x, y, size, weight, color, max, align = 'left') => {
      ctx.font = weight + ' ' + size + 'px Plex,Arial,sans-serif';
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y, max);
    };
    const rule = (y) => {
      ctx.beginPath();
      ctx.moveTo(76, y);
      ctx.lineTo(1844, y);
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    };
    const name = clean($('#posterName').value) || 'Мои путешествия',
      sub = clean($('#posterSub').value);
    label(
      ['СТРАНЫ И ТЕРРИТОРИИ', 'РЕГИОНЫ', 'ГОРОДСКИЕ ТЕРРИТОРИИ', 'ШЕСТИУГОЛЬНИКИ  ·  ' + stepText()][
        keys.indexOf(level)
      ] + (sub ? '    /    ' + sub : ''),
      79,
      58,
      21,
      550,
      accent,
      970,
    );
    label(name, 74, 130, 65, 620, fg, 1020);
    const metrics =
      level === 'hex'
        ? ['countries', 'cities', 'hex', 'points']
        : ['countries', 'regions', 'cities', 'points'];
    const names = {
      countries: 'Страны',
      regions: 'Регионы',
      cities: 'Города',
      hex: 'Ячейки',
      points: 'Метки',
    };
    metrics.forEach((caption, i) => {
      const x = 1180 + 175 * i;
      label(
        i === 3 ? points.length : areas[caption].size,
        x,
        99,
        57,
        600,
        level === caption ? accent : fg,
        160,
      );
      label(names[caption], x, 133, 22, 450, muted, 160);
    });
    rule(170);
    rule(949);
    ctx.save();
    ctx.beginPath();
    ctx.rect(60, 186, 1800, 745);
    ctx.clip();
    const rect = world.getBounds(),
      center = world.getCenter();
    const east = rect.getEast(),
      west = rect.getWest(),
      south = rect.getSouth(),
      north = rect.getNorth();
    const scale = Math.min(1790 / (east - west), 735 / (north - south));
    // A gently curved compromise projection for the full world. Local exports retain the map extent.
    const project =
      full && level === 'hex'
        ? (x, y) => [960 + 4.08 * x, 558 - 4.08 * y]
        : full
          ? (x, y) => [960 + 4.72 * x * Math.cos((y * Math.PI) / 305), 557 - 4.25 * (y - 1)]
          : (x, y) => [960 + (x - center.lng) * scale, 557 - (y - center.lat) * scale];
    if (full && level !== 'hex') {
      ctx.strokeStyle = night ? '#213a52' : '#e0e9e9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -180; x <= 180; x += 30) {
        for (let y = -85; y <= 85; y += 2) ctx[y === -85 ? 'moveTo' : 'lineTo'](...project(x, y));
      }
      for (let y = -75; y <= 75; y += 15) {
        ctx.moveTo(...project(-180, y));
        ctx.lineTo(...project(180, y));
      }
      ctx.stroke();
    }
    function paint(s, fill, stroke, width) {
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      for (const part of s.parts) {
        if (!full && (part.maxX < west || part.minX > east || part.maxY < south || part.minY > north))
          continue;
        ctx.beginPath();
        for (const ring of part.rings) {
          for (let j = 0; j < ring.length; j += 2) {
            const [x, y] = project(ring[j], ring[j + 1]);
            if (!j) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        }
        if (fill) ctx.fill('evenodd');
        if (width) ctx.stroke();
      }
    }
    for (const s of atlas.countries.shapes) paint(s, country, border, 1);
    if (level !== 'countries' && !full) for (const s of atlas.regions.shapes) paint(s, null, border, 0.75);
    if (level === 'hex') {
      const bounds = full ? { west: -180, east: 180, north: 90, south: -90 } : { west, east, north, south };
      hexLayer(
        ctx,
        project,
        full ? 4.08 : scale,
        bounds,
        areas.hex,
        palette,
        border,
        night ? 'rgba(152,188,220,.19)' : 'rgba(57,106,120,.2)',
        false,
      );
    } else {
      for (const s of areas[level].keys()) {
        const n = areas[level].get(s).length;
        paint(s, palette[n >= 5 ? 2 : n >= 2 ? 1 : 0], border, level === 'cities' ? 0.3 : 1);
      }
      for (const s of areas[level].keys()) {
        if (
          s.parts.some(
            (p) =>
              (p.maxX - p.minX) * (full ? 4.7 : scale) > 15 && (p.maxY - p.minY) * (full ? 4.25 : scale) > 12,
          )
        )
          continue;
        const pts = areas[level].get(s),
          p = pts[0],
          [x, y] = project(p.lng, p.lat);
        ctx.fillStyle = palette[pts.length >= 5 ? 2 : pts.length >= 2 ? 1 : 0];
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    drawPaths(ctx, project, points, night ? '#ff8b67' : '#c94938');
    if ($('#drawPlaces').checked) {
      ctx.fillStyle = night ? '#fff9e8' : '#fff';
      ctx.strokeStyle = '#132e49';
      ctx.lineWidth = 2;
      for (const p of points) {
        const [x, y] = project(p.lng, p.lat);
        ctx.beginPath();
        ctx.arc(x, y, full ? 4 : 6, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
    label('Метки', 78, 1019, 23, 550, fg, 145);
    ['1', '2–4', '5 и более'].forEach((v, i) => {
      const x = 192 + i * 123;
      ctx.fillStyle = palette[i];
      ctx.beginPath();
      if (level === 'hex') {
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3;
          ctx.lineTo(x + 12 * Math.sin(a), 1011 - 12 * Math.cos(a));
        }
      } else ctx.arc(x, 1011, 11, 0, Math.PI * 2);
      ctx.fill();
      label(v, x + 22, 1019, 23, 500, fg, 150);
    });
    label(
      (level === 'cities'
        ? custom
          ? 'Границы GeoJSON и городская застройка'
          : 'Контуры городской застройки'
        : 'Границы территорий') + '  ·  Natural Earth',
      1842,
      1019,
      20,
      400,
      muted,
      1120,
      'right',
    );
  }
  return { render, reset };
})();

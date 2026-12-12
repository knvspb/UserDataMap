'use strict';
const colors = ['#2865ed', '#0b9e82', '#ed8924', '#8851de', '#de486b', '#1286ad', '#536782'];
const symbols = ['bridge', 'camera', 'star', 'pin', 'heart', 'flag', 'folder', 'map'];
const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const clean = (x) => String(x ?? '').trim();
const unique = (arr) => [...new Set(arr)];
const demoData = () => ({
  lists: ['Обследованные мосты', 'Путешествия', 'Хочу посетить'].map((name, i) => ({
    id: 's' + i,
    name,
    color: colors[i],
    icon: symbols[i],
    demo: true,
  })),
  points: [
    ['Дворцовый мост', 59.9407, 30.3086, 0, 'Мосты Невы', '2025-08-16'],
    ['Исаакиевский собор', 59.9341, 30.3061, 1, 'Петербург', '2025-08-15'],
    ['Новая Голландия', 59.9295, 30.2894, 2, 'Острова', ''],
    ['Троицкий мост', 59.9498, 30.3277, 0, 'Мосты Невы', '2025-06-10'],
    ['Смольный собор', 59.9488, 30.395, 2, 'Архитектура', ''],
    ['Петропавловская крепость', 59.9501, 30.3164, 1, 'Петербург', '2025-05-12'],
    ['Большеохтинский мост', 59.9426, 30.4016, 0, 'Мосты Невы', '2024'],
    ['Благовещенский мост', 59.9344, 30.2896, 0, 'Мосты Невы', '2024-07-12'],
    ['Летний сад', 59.9455, 30.3356, 1, 'Петербург', '2024-07-10'],
    ['Аничков мост', 59.9338, 30.3433, 0, 'Фонтанка', '2024'],
    ['Севкабель Порт', 59.9244, 30.2412, 2, 'Острова', ''],
    ['Музей железных дорог', 59.9052, 30.2986, 1, 'Музеи', '2023'],
    ['Биржевой мост', 59.9467, 30.3034, 0, 'Малая Нева', '2023-06-19'],
    ['Таврический сад', 59.9469, 30.3728, 1, 'Петербург', '2023-06-18'],
    ['Мариинский театр', 59.9256, 30.296, 1, 'Петербург', '2023'],
    ['Музей Арктики и Антарктики', 59.9275, 30.3532, 2, 'Музеи', ''],
    ['Финляндский вокзал', 59.9558, 30.3566, 1, 'Петербург', '2022'],
    ['Тучков мост', 59.9504, 30.2855, 0, 'Малая Нева', '2022'],
  ].map(([name, lat, lng, i, group, date], n) => ({
    id: 'p' + n,
    name,
    lat,
    lng,
    list: 's' + i,
    group,
    date,
    url: '',
    note: '',
    demo: true,
  })),
});
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function coord(v, max) {
  const s = clean(v).replace(',', '.');
  check(
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) && Math.abs(+s) <= max,
    max === 90 ? 'Широта должна быть от −90 до 90' : 'Долгота должна быть от −180 до 180',
  );
  return +s;
}
function dateValue(v) {
  if (v instanceof Date) v = [v.getFullYear(), v.getMonth() + 1, v.getDate()].join('-');
  let s = clean(v);
  if (!s || /^[1-9]\d{3}$/.test(s)) return s;
  s = s.replace(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/, '$3-$2-$1');
  const [y, m, d] = s.split('-').map(Number);
  if (/^[1-9]\d{3}-\d\d?-\d\d?$/.test(s) && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate())
    return [y, ('0' + m).slice(-2), ('0' + d).slice(-2)].join('-');
  throw Error('Укажи год или дату в формате ДД.ММ.ГГГГ');
}
function validate(o) {
  const name = clean(o.name),
    url = clean(o.url);
  check(name, 'Нужно название');
  if (url) {
    let ok = false;
    try {
      ok = ['https:', 'http:'].includes(new URL(url).protocol);
    } catch {}
    check(ok, 'Ссылка должна начинаться с https:// или http://');
  }
  return {
    name,
    lat: coord(o.lat, 90),
    lng: coord(o.lng, 180),
    date: dateValue(o.date),
    group: clean(o.group),
    url,
    note: clean(o.note),
  };
}
const fields = ['name', 'lat', 'lng', 'list', 'group', 'date', 'url', 'note'];
const labels = ['Название', 'Широта', 'Долгота', 'Список', 'Группа', 'Дата', 'Ссылка', 'Заметка'];
const aliases = [
  ['name', 'title', 'место', 'объект'],
  ['lat', 'latitude'],
  ['lng', 'lon', 'long', 'longitude'],
  ['list', 'category', 'категория'],
  ['group', 'project', 'проект'],
  ['год', 'год или дата', 'year', 'date'],
  ['link', 'url'],
  ['note', 'description', 'заметки', 'описание', 'комментарий'],
];
function csvRows(text) {
  text = text
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/\r\n?/g, '\n');
  const first = text.split('\n')[0];
  const sep = ['\t', ';', '|', ','].find((c) => first.includes(c));
  if (!sep) return text.split('\n').map((l) => l.trim().split(/\s+/));
  const rows = [],
    row = [];
  let v = '',
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n';
    if (c === '"' && (quoted || !v)) {
      if (quoted && text[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === '\n')) {
      row.push(v);
      v = '';
      if (c === '\n') rows.push(row.splice(0));
    } else v += c;
  }
  check(!quoted, 'Незакрытые кавычки');
  return rows;
}
function records(rows) {
  check(rows.length, 'Нет строк');
  let keys = rows[0].map(
    (c) =>
      fields[aliases.findIndex((a, i) => [...a, labels[i].toLowerCase()].includes(clean(c).toLowerCase()))],
  );
  const header = keys.includes('lat') || keys.includes('lng');
  if (header) check(keys.includes('lat') && keys.includes('lng'), 'Нужны столбцы «Широта» и «Долгота»');
  else
    keys = Number.isFinite(+clean(rows[0][0]).replace(',', '.'))
      ? ['lat', 'lng', 'name', ...fields.slice(3)]
      : fields;
  return rows
    .slice(+header)
    .map((cells, i) => {
      const o = { line: i + 1 + Number(header) };
      cells.forEach((v, j) => {
        if (keys[j]) o[keys[j]] = v;
      });
      if (!keys.includes('name') || (!header && cells.length === 2)) o.name = 'Точка ' + (i + 1);
      return cells.some((v) => clean(v)) ? o : null;
    })
    .filter(Boolean);
}
function decodeJSON(s) {
  const obj = JSON.parse(s);
  if (obj.type === 'FeatureCollection')
    return {
      rows: obj.features.map((f, i) => {
        const p = f.properties || {},
          [lng, lat] = f.geometry?.type === 'Point' ? f.geometry.coordinates : [];
        return { ...p, name: p.name ?? p.title ?? 'Точка ' + (i + 1), lat, lng, line: i + 1 };
      }),
    };
  if (Array.isArray(obj)) return { rows: obj };
  check(
    obj.version === 1 && Array.isArray(obj.points) && Array.isArray(obj.lists),
    'Нужен файл UserDataMap или GeoJSON',
  );
  const names = new Map(obj.lists.map((l) => [l.id, l.name]));
  check(
    obj.lists.every((l) => l && clean(l.name)) && obj.points.every((p) => p && names.has(p.list)),
    'Повреждены ссылки на списки',
  );
  return { lists: obj.lists, rows: obj.points.map((p) => ({ ...p, list: names.get(p.list) })) };
}
function stage(input, db, defaultList, opening = false) {
  const lists = [],
    points = [],
    errors = [],
    byName = new Map(db.lists.map((l) => [l.name.toLowerCase(), l]));
  const signature = (p) => JSON.stringify([p.list, ...fields.filter((k) => k !== 'list').map((k) => p[k])]);
  const seen = new Set(db.points.map(signature));
  let duplicates = 0;
  function addList(name, l = {}) {
    const key = name.toLowerCase();
    if (byName.has(key)) return byName.get(key);
    const item = {
      id: uid(),
      name,
      color: colors.includes(l.color) ? l.color : colors[(db.lists.length + lists.length) % colors.length],
      icon: symbols.includes(l.icon) ? l.icon : 'pin',
    };
    lists.push(item);
    byName.set(key, item);
    return item;
  }
  for (const l of input.lists || []) if (clean(l.name)) addList(clean(l.name), l);
  input.rows.forEach((r, i) => {
    try {
      const p = validate(r);
      p.list = addList(clean(r.list) || defaultList).id;
      const key = signature(p);
      if (!opening && seen.has(key)) {
        duplicates++;
        return;
      }
      seen.add(key);
      points.push({ ...p, id: uid() });
    } catch (e) {
      errors.push('Строка ' + (r?.line || i + 1) + ' — ' + e.message);
    }
  });
  return { lists, points, errors, duplicates };
}
function makeExport(kind, points, lists) {
  const names = new Map(lists.map((l) => [l.id, l.name]));
  const data = points.map((p) => fields.map((k) => (k === 'list' ? names.get(p.list) : p[k])));
  if (kind === 'xlsx') {
    const book = XLSX.utils.book_new(),
      sheet = XLSX.utils.aoa_to_sheet([labels, ...data]);
    sheet['!cols'] = [34, 15, 15, 28, 22, 14, 40, 45].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, 'Метки');
    return XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  }
  if (kind === 'json') return JSON.stringify({ version: 1, lists, points }, null, 2);
  if (kind === 'geojson')
    return JSON.stringify(
      {
        type: 'FeatureCollection',
        features: points.map(({ lat, lng, name, group, date, url, note, list }) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: { name, group, date, url, note, list: names.get(list) },
        })),
      },
      null,
      2,
    );
  const sep = kind === 'txt' ? '\t' : ';';
  const cell = (v) =>
    typeof v === 'number' ? v : '"' + v.replace(/^[\s]*[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  return '\uFEFF' + [labels, ...data].map((row) => row.map(cell).join(sep)).join('\r\n');
}

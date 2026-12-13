'use strict';
const colors = ['#2865ed', '#0b9e82', '#ed8924', '#8851de', '#de486b', '#1286ad', '#536782'];
const symbols = ['bridge', 'camera', 'star', 'pin', 'heart', 'flag', 'folder', 'map'];
const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const clean = (x) => String(x ?? '').trim();
const unique = (arr) => [...new Set(arr)];
const plannedList = (name) => /хочу посетить|в планах|планы|wishlist|want to visit/i.test(name || '');
const demoData = () => ({
  lists: ['Обследованные мосты', 'Путешествия', 'Хочу посетить']
    .map((name, i) => ({
      id: 's' + i,
      name,
      color: colors[i],
      icon: symbols[i],
      demo: true,
    }))
    .concat(
      [
        ['it', 's1', 'Италия', 'countries'],
        ['la', 'it', 'Лацио', 'regions'],
        ['rm', 'la', 'Рим', 'cities'],
        ['to', 'it', 'Тоскана', 'regions'],
        ['fi', 'to', 'Флоренция', 'cities'],
      ].map(([id, parent, name, level]) => ({
        id,
        parent,
        name,
        level,
        icon: 'folder',
        color: colors[1],
        demo: true,
      })),
    ),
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
    ['Эйфелева башня', 48.8584, 2.2945, 1, 'Франция', '2023'],
    ['Колизей', 41.8902, 12.4922, 1, 'Италия', '2024'],
    ['Понте Веккьо', 43.768, 11.2531, 1, 'Италия', '2024'],
    ['Вайтань', 31.2397, 121.4901, 1, 'Китай', '2025'],
    ['Храм Неба', 39.8822, 116.4066, 1, 'Китай', '2025'],
    ['Дворец Кёнбоккун', 37.5796, 126.977, 1, 'Корея', '2025'],
    ['Станция Токио', 35.6812, 139.7671, 1, 'Япония', '2026'],
    ['Центральный парк', 40.7812, -73.9665, 1, 'США', '2022'],
    ['Оперный театр Сиднея', -33.8568, 151.2153, 1, 'Австралия', '2022'],
    ['Площадь Мая', -34.6084, -58.3721, 1, 'Аргентина', '2023'],
    ['Площадь Тахрир', 30.0444, 31.2357, 1, 'Египет', '2024'],
    ['Царицыно', 55.6158, 37.6821, 1, 'Москва', '2026'],
  ].map(([name, lat, lng, i, group, date], n) => ({
    id: 'p' + n,
    visit: i === 2 ? 'Нет' : 'Да',
    name,
    lat,
    lng,
    list: name === 'Колизей' ? 'rm' : name === 'Понте Веккьо' ? 'fi' : 's' + i,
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
const geoLevels = [
  ['countries', 'Страны'],
  ['regions', 'Регионы'],
  ['cities', 'Города'],
  ['hex', 'Шестиугольники'],
];
const viewLevels = [['lists', 'По списку и масштабу'], ['auto', 'По масштабу'], ...geoLevels];
const knownLevel = (name, choices = geoLevels) => (choices.some(([v]) => v === name) ? name : '');
const folderSep = ' › ';
function listPaths(lists) {
  const index = new Map(lists.map((l) => [l.id, l])),
    paths = new Map();
  check(index.size === lists.length, 'Повтор идентификатора списка');
  for (const l of lists) {
    const stack = [],
      seen = new Set();
    let node = l;
    while (node && !paths.has(node.id)) {
      check(!seen.has(node.id), 'Вложенность списков зациклена');
      check(clean(node.name) && !clean(node.name).includes('›'), 'В названии списка нельзя использовать «›»');
      stack.push(node);
      seen.add(node.id);
      if (!node.parent) break;
      node = index.get(node.parent);
      check(node, 'Не найден родительский список');
    }
    for (const a of stack.reverse())
      paths.set(a.id, (a.parent ? paths.get(a.parent) + folderSep : '') + clean(a.name));
  }
  check(
    unique([...paths.values()].map((n) => n.toLowerCase())).length === lists.length,
    'Повтор пути списка',
  );
  return paths;
}
const pathText = (path) => path?.map(([lat, lng]) => lat + ', ' + lng).join(' | ') || '';
function parseLine(value, min = 2) {
  if (!Array.isArray(value) && !clean(value)) return;
  const vertices = Array.isArray(value)
    ? value
    : clean(value)
        .split(/[|\n]+/)
        .filter(clean)
        .map((row) => row.trim().split(/\s*[,;]\s*|\s+/));
  const path = vertices.map((v) => {
    check(Array.isArray(v) && v.length === 2, 'Каждый узел задаётся парой широта, долгота');
    return [coord(v[0], 90), coord(v[1], 180)];
  });
  check(
    path.length >= min && (min < 2 || path.some(([x, y]) => x !== path[0][0] || y !== path[0][1])),
    'Нужны хотя бы две разные точки маршрута',
  );
  return path;
}
function validate(o) {
  const path = parseLine(o.path);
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
    lat: path ? path[0][0] : coord(o.lat, 90),
    lng: path ? path[0][1] : coord(o.lng, 180),
    ...(path ? { path } : {}),
    date: dateValue(o.date),
    group: clean(o.group),
    url,
    note: clean(o.note),
    visit:
      /^(нет|0|false|no|план|планы|planned)$/i.test(clean(o.visit)) ||
      (!clean(o.visit) && plannedList(o.list))
        ? 'Нет'
        : 'Да',
  };
}
const fields = ['name', 'lat', 'lng', 'list', 'group', 'date', 'url', 'note', 'visit', 'path'];
const labels = [
  'Название',
  'Широта',
  'Долгота',
  'Список',
  'Группа',
  'Дата',
  'Ссылка',
  'Заметка',
  'Посещено',
  'Маршрут',
];
const aliases = [
  ['name', 'title', 'место', 'объект'],
  ['lat', 'latitude'],
  ['lng', 'lon', 'long', 'longitude'],
  ['list', 'category', 'категория'],
  ['group', 'project', 'проект'],
  ['год', 'год или дата', 'year', 'date'],
  ['link', 'url'],
  ['note', 'description', 'заметки', 'описание', 'комментарий'],
  ['visit', 'visited', 'был'],
  ['path', 'route', 'линия'],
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
  const header = keys.includes('lat') || keys.includes('lng') || keys.includes('path');
  if (header)
    check(
      keys.includes('path') || (keys.includes('lat') && keys.includes('lng')),
      'Нужны столбцы «Широта» и «Долгота»',
    );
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
        return {
          ...p,
          name: p.name ?? p.title ?? 'Точка ' + (i + 1),
          lat,
          lng,
          path:
            f.geometry?.type === 'LineString' ? f.geometry.coordinates.map(([x, y]) => [y, x]) : undefined,
          line: i + 1,
        };
      }),
    };
  if (Array.isArray(obj)) return { rows: obj };
  check(
    [1, 2].includes(obj.version) && Array.isArray(obj.points) && Array.isArray(obj.lists),
    'Нужен файл UserDataMap или GeoJSON',
  );
  const names = listPaths(obj.lists);
  check(
    obj.lists.every((l) => l && clean(l.name)) && obj.points.every((p) => p && names.has(p.list)),
    'Повреждены ссылки на списки',
  );
  return {
    travelLevel: obj.travelLevel,
    lists: obj.lists.map((l) => ({ ...l, name: names.get(l.id) })),
    rows: obj.points.map((p) => ({ ...p, list: names.get(p.list) })),
  };
}
function stage(input, db, defaultList, opening = false) {
  const lists = [],
    points = [],
    errors = [],
    paths = listPaths(db.lists),
    byName = new Map(db.lists.map((l) => [paths.get(l.id).toLowerCase(), l]));
  const signature = (p) => JSON.stringify([p.list, ...fields.filter((k) => k !== 'list').map((k) => p[k])]);
  const seen = new Set(db.points.map(signature));
  let duplicates = 0;
  const styles = new Map((input.lists || []).map((l) => [clean(l.name).toLowerCase(), l]));
  function addList(name) {
    const parts = name.split('›').map(clean);
    check(parts.every(Boolean), 'Пустое название в пути списка');
    let parent = '',
      path = '',
      item;
    for (const part of parts) {
      path += (path ? folderSep : '') + part;
      const key = path.toLowerCase(),
        l = styles.get(key) || {};
      item = byName.get(key);
      if (!item) {
        item = {
          id: uid(),
          name: part,
          parent,
          level: knownLevel(l.level),
          color: colors.includes(l.color)
            ? l.color
            : colors[(db.lists.length + lists.length) % colors.length],
          icon: symbols.includes(l.icon) ? l.icon : 'pin',
        };
        lists.push(item);
        byName.set(key, item);
      }
      parent = item.id;
    }
    return item;
  }
  for (const l of input.lists || []) if (clean(l.name)) addList(clean(l.name));
  input.rows.forEach((r, i) => {
    try {
      const p = validate({ ...r, list: clean(r.list) || defaultList });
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
function tabular(p, name) {
  return fields.map((k) => (k === 'list' ? name : k === 'path' ? pathText(p.path) : (p[k] ?? '')));
}
function projectData({ points, lists, travelLevel }) {
  const version = travelLevel || lists.some((l) => l.parent || l.level) || points.some((p) => p.path) ? 2 : 1;
  return { version, travelLevel, lists, points };
}
function makeExport(kind, points, lists, travelLevel) {
  const names = listPaths(lists);
  const data = points.map((p) => tabular(p, names.get(p.list)));
  if (kind === 'xlsx') {
    const book = XLSX.utils.book_new(),
      sheet = XLSX.utils.aoa_to_sheet([labels, ...data]);
    sheet['!cols'] = [34, 15, 15, 28, 22, 14, 40, 45, 14, 55].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, 'Метки');
    return XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  }
  if (kind === 'json') return JSON.stringify(projectData({ lists, points, travelLevel }), null, 2);
  if (kind === 'geojson')
    return JSON.stringify(
      {
        type: 'FeatureCollection',
        features: points.map(({ lat, lng, name, group, date, url, note, visit, list, path }) => ({
          type: 'Feature',
          geometry: path
            ? { type: 'LineString', coordinates: path.map(([y, x]) => [x, y]) }
            : { type: 'Point', coordinates: [lng, lat] },
          properties: { name, group, date, url, note, visit, list: names.get(list) },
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

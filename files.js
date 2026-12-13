'use strict';
// Active document stays in memory. Selecting a file never grants an automatic write.
let dirty = false,
  documentName = 'Пример карты',
  targetFile = null,
  storedVersion = null,
  defaultFormat = 'csv';
function setDirty(value) {
  dirty = value;
  $('#write').classList.toggle('changed', dirty);
  $('#storage span').textContent = (dirty ? '● ' : '') + documentName;
  $('#storage').title = dirty ? 'Есть несохранённые изменения' : documentName;
  document.title = (dirty ? '* ' : '') + documentName + ' · UserDataMap';
}
function warnOnClose(e) {
  if (!dirty) return;
  e.preventDefault();
  e.returnValue = '';
}
window.addEventListener('beforeunload', warnOnClose);
function replaceMap(next, name, format = 'csv') {
  if (dirty && !confirm('У текущей карты есть несохранённые изменения. Заменить её без сохранения?'))
    return false;
  endPick();
  drawer(false);
  modal.close();
  map.closePopup();
  db = next;
  resetTree();
  travel.reset();
  documentName = name;
  targetFile = null;
  storedVersion = null;
  defaultFormat = format;
  setDirty(false);
  switchView('map');
  refresh(true);
  if (shown.length) fit(shown);
  return true;
}
function asMap(input) {
  const { points, lists, errors } = stage(input, { points: [], lists: [] }, 'Мои места', true);
  check(
    !errors.length,
    'Карта не заменена. Для частичной загрузки используй импорт.\n' + errors.slice(0, 4).join('\n'),
  );
  check(lists.length, 'Нет списков и меток для открытия');
  return { points, lists, travelLevel: knownLevel(input.travelLevel, viewLevels) || undefined };
}
// Additional columns preserve list styles and empty lists. Regular CSV export stays tabular.
const styleColumns = ['Тип записи', 'Цвет', 'Значок', 'Порядок списка'];
function fileCSV({ points, lists, travelLevel }) {
  const paths = listPaths(lists),
    index = new Map(lists.map((l, i) => [l.id, [l, i]])),
    used = new Set();
  function line(l, i, p) {
    return [
      ...tabular(p || {}, paths.get(l.id)),
      p ? (p.path ? 'Маршрут' : 'Метка') : 'Список',
      l.color,
      l.icon,
      i,
      l.level || '',
      travelLevel || '',
    ];
  }
  const data = points.map((p) => {
    const [l, i] = index.get(p.list);
    used.add(l.id);
    return line(l, i, p);
  });
  lists.forEach((l, i) => {
    if (!used.has(l.id)) data.push(line(l, i));
  });
  const cell = (v) =>
    typeof v === 'number' ? v : '"' + v.replace(/^[=+@'-]/, "'$&").replace(/"/g, '""') + '"';
  return (
    '\uFEFF' +
    [[...labels, ...styleColumns, 'Уровень списка', 'Уровень карты'], ...data]
      .map((line) => line.map(cell).join(';'))
      .join('\r\n')
  );
}
function decodeTable(text) {
  const cells = csvRows(text);
  const size = [8, 9, 10].find((n) =>
    [...labels.slice(0, n), ...styleColumns].every((label, i) => cells[0]?.[i] === label),
  );
  if (!size) return { rows: records(cells) };
  const lists = new Map(),
    rows = [];
  for (const [i, row] of cells.entries()) {
    if (!i || !row.some(clean)) continue;
    const values = row.map((v) => v.replace(/^'(?=[=+@'-])/, ''));
    const name = clean(values[3]);
    if (name && !lists.has(name))
      lists.set(name, {
        name,
        color: values[size + 1],
        icon: values[size + 2],
        order: +values[size + 3],
        level: values[size + 4],
      });
    if (values[size] === 'Список' && name && !values[0] && !values[1] && !values[2]) continue;
    rows.push({ ...Object.fromEntries(fields.slice(0, size).map((k, j) => [k, values[j]])), line: i + 1 });
  }
  return {
    rows,
    lists: [...lists.values()].sort((a, b) => a.order - b.order),
    travelLevel: cells[1]?.[size + 5],
  };
}
const menu = $('#fileMenu');
$('#files').onclick = () => {
  menu.hidden = !menu.hidden;
  const box = $('#files').getBoundingClientRect();
  menu.style.right = Math.max(8, innerWidth - box.left - menu.offsetWidth) + 'px';
  menu.style.top = box.bottom + 7 + 'px';
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('#files')) menu.hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu.hidden = true;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !modal.open) {
    e.preventDefault();
    $('#write').click();
  }
});
$('#new').onclick = () =>
  replaceMap(
    { lists: [{ id: uid(), name: 'Мои места', icon: 'pin', color: colors[0] }], points: [] },
    'Новая карта',
  );
$('#open').onclick = () => $('#openFile').click();
$('#openFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const revision = db;
  try {
    const next = asMap(await getFile(file));
    check(revision === db && !modal.open, 'Карта изменилась во время чтения. Открой файл ещё раз.');
    if (replaceMap(next, file.name, /\.json$/i.test(file.name) ? 'json' : 'csv'))
      toast('Открыто меток — ' + next.points.length);
  } catch (err) {
    dialog('Файл не открыт', '<p class="error">' + esc(err.message) + '</p>');
  }
};
$('#storage').onclick = () =>
  dialog(
    'Файл карты',
    '<p><b>' +
      esc(documentName) +
      '</b></p><p>' +
      (dirty ? 'Есть несохранённые изменения. ' : '') +
      'Карта находится в памяти вкладки. Перед закрытием сохрани её на компьютер или на GitHub.</p><p>«Открыть файл» заменяет карту. «Импорт меток» добавляет записи. При следующем запуске открой последнюю сохранённую версию.</p><p>Файлы обрабатываются на устройстве. Сервер OpenStreetMap получает запросы видимых участков карты.</p>',
  );
function saveDialog(asNew) {
  const direct = !!targetFile && !asNew;
  const picker = typeof window.showSaveFilePicker === 'function';
  dialog(
    'Сохранить на компьютер',
    '<p>Будут сохранены все списки и метки, включая скрытые фильтрами.</p>' +
      (direct
        ? '<p>Обновить файл <b>' + esc(targetFile.name) + '</b>?</p>'
        : '<label>Формат файла<select name="format">' +
          options(
            [
              ['csv', 'CSV · таблица со списками'],
              ['json', 'JSON · файл проекта'],
            ],
            defaultFormat,
          ) +
          '</select></label>') +
      '<p class="muted">' +
      (picker
        ? 'После выбора файла запись выполняется только по команде «Сохранить».'
        : 'Браузер скачает копию. При следующем запуске выбери её через «Файл → Открыть файл».') +
      '</p>',
    ({ format }) => writeDocument(format || defaultFormat, direct ? targetFile : null, picker),
    direct ? 'Обновить' : picker ? 'Выбрать файл' : 'Скачать',
    picker ? '<button type="button" class="plain link" id="copyFile">Скачать копию</button>' : '',
  );
  if (picker)
    $('#copyFile').onclick = () => writeDocument($('[name=format]')?.value || defaultFormat, null, false);
}
async function writeDocument(kind, handle, picker) {
  const data = kind === 'csv' ? fileCSV(db) : makeExport('json', db.points, db.lists, db.travelLevel);
  const stem = documentName.includes('.')
    ? documentName.replace(/\.[^./]+$/, '').replace(/[\\/:*?"<>|]/g, '-')
    : 'UserDataMap';
  const revision = db,
    submit = $('#submit');
  submit.disabled = true;
  try {
    check(new Blob([data]).size <= 20 * 1024 * 1024, 'Файл больше 20 МБ. Экспортируй списки по отдельности.');
    if (picker) {
      const type = kind === 'csv' ? 'text/csv' : 'application/json';
      const target =
        handle ||
        (await window.showSaveFilePicker({
          suggestedName: stem + '.' + kind,
          types: [{ description: 'UserDataMap', accept: { [type]: ['.' + kind] } }],
        }));
      check(target.name.toLowerCase().endsWith('.' + kind), 'Проверь расширение файла. Ожидается .' + kind);
      if (handle) {
        const f = await target.getFile();
        check(
          f.lastModified === storedVersion.time && f.size === storedVersion.size,
          'Файл изменён другой программой. Выбери «Сохранить как…».',
        );
      }
      check(submit.isConnected && modal.open && revision === db, 'Сохранение отменено');
      const stream = await target.createWritable();
      try {
        await stream.write(data);
        await stream.close();
      } catch (e) {
        try {
          await stream.abort();
        } catch {}
        throw e;
      }
      const f = await target.getFile();
      if (db !== revision || !submit.isConnected) return;
      targetFile = target;
      storedVersion = { time: f.lastModified, size: f.size };
      documentName = target.name;
    } else {
      download(kind, db.points, db.lists, stem, data);
      targetFile = null;
      storedVersion = null;
      documentName = stem + '.' + kind;
    }
    defaultFormat = kind;
    setDirty(false);
    modal.close();
    toast(picker ? 'Карта сохранена' : 'Копия передана в загрузки');
  } catch (err) {
    if (submit.isConnected && err.name !== 'AbortError') $('#error').textContent = err.message;
  } finally {
    submit.disabled = false;
  }
}
$('#write').onclick = () => saveDialog(false);
$('#saveAs').onclick = () => saveDialog(true);
setDirty(false);

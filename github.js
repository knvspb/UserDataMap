'use strict';
// Credentials are kept inside this closure for the current page only.
(() => {
  let session = null;
  const folder = 'UserDataMap/sets/',
    suffix = '.udmap.json';
  const gitButton = $('#git');
  const openSettings = () => {
    dialog(
      'Наборы на GitHub',
      '<p>Подключи отдельный приватный репозиторий с начальным README. Наборы будут лежать в папке <b>' +
        folder +
        '</b> основной ветки.</p>' +
        '<label>Владелец и репозиторий<input name="repo" placeholder="username/MyMaps" required autocomplete="off"></label>' +
        '<label>Fine-grained personal access token<input type="password" id="pat" autocomplete="off" required placeholder="github_pat_…"></label>' +
        '<p class="muted"><a target="_blank" rel="noopener noreferrer" href="https://github.com/settings/personal-access-tokens/new">Создать токен</a> с ограниченным сроком действия. Выбери только этот репозиторий и разрешение Contents → Read and write.</p>' +
        '<p class="muted">Токен передаётся только api.github.com. Он остаётся в памяти вкладки до отключения или перезагрузки. Наборы видны всем, у кого есть доступ к репозиторию.</p>',
      ({ repo }) => {
        const token = $('#pat').value.trim();
        $('#pat').value = '';
        repo = repo
          .trim()
          .replace(/^https:\/\/github\.com\//i, '')
          .replace(/\/$/, '');
        check(
          /^[A-Za-z0-9-]+\/[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(repo),
          'Укажи владельца и имя репозитория через /',
        );
        check(
          /^github_pat_[A-Za-z0-9_]+$/.test(token),
          'Нужен fine-grained token с доступом только к репозиторию данных.',
        );
        const candidate = { repo, token };
        run(async () => {
          const info = await privateRepo(candidate);
          check(info.default_branch, 'Сначала добавь README в репозиторий данных.');
          candidate.id = info.id;
          candidate.branch = info.default_branch;
          const rows = await list(candidate);
          if (!modal.open || !$('#pat')) return;
          session = candidate;
          dashboard(rows);
        });
      },
      'Подключить',
    );
    modal.addEventListener(
      'close',
      () => {
        if ($('#pat')) $('#pat').value = '';
      },
      { once: true },
    );
  };
  async function run(work) {
    const form = modal.querySelector('form');
    const error = form.querySelector('#error');
    error.textContent = '';
    const buttons = [...form.querySelectorAll('button,input')].filter((el) => !el.disabled);
    buttons.forEach((el) => (el.disabled = true));
    const cancel = (e) => e.preventDefault();
    modal.addEventListener('cancel', cancel);
    try {
      await work();
    } catch (e) {
      error.textContent =
        e.name === 'AbortError' ? 'Время ожидания истекло. Обнови список наборов.' : e.message;
    } finally {
      buttons.forEach((el) => (el.disabled = false));
      modal.removeEventListener('cancel', cancel);
    }
  }
  async function api(s, path = '', method = 'GET', payload, raw = false, missing = false) {
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const r = await fetch('https://api.github.com/repos/' + s.repo + path, {
        method,
        headers: {
          Authorization: 'Bearer ' + s.token,
          Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          ...(payload ? { 'Content-Type': 'application/json' } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      });
      if (missing && r.status === 404) return null;
      const messages = {
        401: 'Токен недействителен или истёк.',
        403: 'Нет разрешения на действие или исчерпан лимит GitHub.',
        404: 'Репозиторий или набор недоступен. Проверь имя, доступ и папку.',
        409: 'Конфликт версий. Обнови список и открой актуальную копию.',
        422: 'GitHub отклонил изменение. Проверь версию файла и правила ветки.',
      };
      check(r.ok, messages[r.status] || 'GitHub вернул ошибку ' + r.status);
      return raw ? await r.text() : await r.json();
    } finally {
      clearTimeout(timeout);
    }
  }
  async function privateRepo(s) {
    const info = await api(s);
    check(
      info.private === true,
      'Этот репозиторий публичный. Выбери приватный репозиторий для личных наборов.',
    );
    check(!s.id || s.id === info.id, 'Репозиторий изменился. Подключись заново.');
    check(!s.branch || s.branch === info.default_branch, 'Основная ветка изменилась. Подключись заново.');
    return info;
  }
  const filePath = (name) => '/contents/' + folder + encodeURIComponent(name + suffix);
  const ref = (s) => '?ref=' + encodeURIComponent(s.branch);
  async function list(s) {
    const files = await api(s, '/contents/' + folder.slice(0, -1) + ref(s), 'GET', null, false, true);
    if (files === null) return [];
    check(Array.isArray(files), 'Вместо папки наборов найден файл.');
    return files
      .filter((f) => f.type === 'file' && f.name.endsWith(suffix) && f.size <= 20 * 1024 * 1024)
      .map((f) => ({ name: f.name.slice(0, -suffix.length), sha: f.sha }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }
  function toBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let raw = '';
    check(bytes.length <= 20 * 1024 * 1024, 'Набор превышает 20 МБ. Используй экспорт по спискам.');
    for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(raw);
  }
  let originSet = null;
  async function readSet(s, row) {
    const file = await api(s, filePath(row.name) + ref(s), 'GET', null, true);
    const object = JSON.parse(file);
    check(
      object.application === 'UserDataMap' && object.version === 1,
      'Файл не является набором приложения.',
    );
    return asMap(decodeJSON(file));
  }
  function dashboard(rows) {
    const s = session;
    dialog(
      'Наборы на GitHub',
      '<div class="line"><small>' +
        esc(s.repo) +
        ' · ' +
        esc(s.branch) +
        '</small><button type="button" class="plain link" id="logout">Отключить</button></div>' +
        '<label>Сохранить текущую карту как новый набор<input id="setName" maxlength="80" placeholder="Например, Мосты 2026"></label>' +
        '<div class="controls"><button type="button" id="createSet" class="primary">Сохранить новый набор</button></div>' +
        '<div class="line"><h3>Мои наборы</h3><button type="button" id="reloadSets" class="plain link">Обновить список</button></div>' +
        '<div id="remoteRows">' +
        (rows
          .map(
            (r, i) =>
              '<div class="gitrow"><b>' +
              esc(r.name) +
              '</b><button type="button" data-load="' +
              i +
              '">Открыть</button><button type="button" data-replace="' +
              i +
              '">Заменить</button><button type="button" class="danger" data-remove="' +
              i +
              '">Удалить</button></div>',
          )
          .join('') || '<p class="muted">Здесь пока нет наборов.</p>') +
        '</div><p class="muted">Сохраняется вся карта. Удаление убирает файл из текущей версии ветки. Предыдущие версии остаются в истории Git.</p>',
    );
    $('#logout').onclick = () => {
      session = null;
      originSet = null;
      modal.replaceChildren();
      modal.close();
      toast('GitHub отключён');
    };
    $('#reloadSets').onclick = () =>
      run(async () => {
        await privateRepo(s);
        dashboard(await list(s));
      });
    $('#createSet').onclick = () =>
      run(async () => {
        const name = $('#setName').value.trim();
        check(
          /^[\p{L}\p{N} _().-]{1,80}$/u.test(name) && !/^[.]/.test(name),
          'Используй буквы, цифры, пробелы, скобки, дефис или подчёркивание.',
        );
        check(
          !rows.some((r) => r.name.toLowerCase() === name.toLowerCase()),
          'Такое имя уже есть. Выбери другое или нажми «Заменить».',
        );
        await publish({ name });
      });
    async function publish({ name, sha }) {
      if (sha) {
        check(
          !(originSet?.repo === s.repo && originSet.name === name && originSet.sha !== sha),
          'На GitHub более новая версия. Сохрани как новый набор или открой актуальный.',
        );
        if (!confirm('Заменить набор «' + name + '» текущей картой в ' + s.repo + '?')) return;
      }
      const revision = db;
      const content = toBase64(
        JSON.stringify({ application: 'UserDataMap', version: 1, lists: db.lists, points: db.points }),
      );
      await privateRepo(s);
      if (sha) await readSet(s, { name, sha });
      const result = await api(s, filePath(name), 'PUT', {
        message: 'UserDataMap: ' + (sha ? 'update' : 'create') + ' dataset',
        content,
        branch: s.branch,
        sha,
      });
      const next = { name, sha: result.content.sha };
      originSet = { repo: s.repo, ...next };
      if (revision === db) setDirty(false);
      modal.close();
      toast('Сохранено в ' + s.repo + ' · ' + name);
    }
    $('#remoteRows').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const { load, replace, remove } = b.dataset,
        row = rows[Number(load ?? replace ?? remove)];
      run(async () => {
        if (replace !== undefined) return publish(row);
        if (load !== undefined) {
          const loaded = await readSet(s, row);
          if (replaceMap(loaded, row.name + '.json', 'json')) originSet = { repo: s.repo, ...row };
          return;
        }
        if (
          remove === undefined ||
          !confirm('Удалить набор «' + row.name + '» из ' + s.repo + '? История Git сохранится.')
        )
          return;
        await privateRepo(s);
        await readSet(s, row);
        await api(s, filePath(row.name), 'DELETE', {
          message: 'UserDataMap: delete dataset',
          sha: row.sha,
          branch: s.branch,
        });
        if (originSet?.name === row.name) {
          originSet = null;
          setDirty(true);
        }
        dashboard(rows.filter((r) => r !== row));
        $('#error').textContent = 'Набор удалён.';
      });
    };
  }
  gitButton.onclick = () => {
    if (!session) return openSettings();
    dashboard([]);
    $('#reloadSets').click();
  };
})();

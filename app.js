'use strict';

const chapters = [
  { title: 'Кардио', icon: 'Activity', accent: 'rose', tasks: [
    '1-я тренировка', '2-я тренировка', '3-я тренировка'
  ] },
  { title: 'Алгоритмы', icon: 'CodeXml', accent: 'lilac', tasks: [
    '1-е занятие', '2-е занятие'
  ] },
  { title: 'Интервью и собесы', icon: 'MessagesSquare', accent: 'mint', tasks: [
    '1-е занятие', '2-е занятие'
  ] },
  { title: 'Учёба', icon: 'BookOpen', accent: 'blue', tasks: [
    '1,5 часа на повторение', '1,5 часа учёбы: блок 1', '1,5 часа учёбы: блок 2',
    '1,5 часа учёбы: блок 3', '1,5 часа учёбы: блок 4'
  ] },
  { title: 'День английского', icon: 'Languages', accent: 'lilac', tasks: [
    'Урок изучения грамматики', '25 слов за неделю'
  ] }
];
const $ = id => document.getElementById(id);
const create = (tag, name, text) => {
  const node = document.createElement(tag);
  if (name) node.className = name;
  if (text) node.textContent = text;
  return node;
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

// Weeks are local calendar dates, independent of daylight saving changes.
const day = 86400000;
const iso = date => date.toISOString().slice(0, 10);
const asDate = key => new Date(key + 'T00:00:00Z');
const monday = date => iso(new Date(+date - (date.getUTCDay() + 6) % 7 * day));
const after = (key, days) => iso(new Date(+asDate(key) + days * day));
function currentWeek() {
  const now = new Date();
  return monday(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}
function weekNumber(key) {
  const year = asDate(after(key, 3)).getUTCFullYear();
  const first = monday(new Date(Date.UTC(year, 0, 4)));
  return 1 + Math.round((asDate(key) - asDate(first)) / (7 * day));
}
const calendar = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
});
function range(key) {
  return calendar.formatRange(asDate(key), asDate(after(key, 6))).replace(/\s*г\./g, '');
}

const storageKey = 'week-checkpoint.v1';
const tasks = chapters.flatMap(c => c.tasks);
const ids = tasks.map((_, i) => i);
const blank = () => ids.map(() => false);
const minTaskCount = 12;
let today = currentWeek();
let week = today;
let weeks = {};
let canSave = true;
let undoTimer;
let offline = false;
function valid(data) {
  return data && data.version === 1 && data.weeks && typeof data.weeks === 'object'
    && !Array.isArray(data.weeks) && Object.entries(data.weeks).every(([date, values]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+asDate(date))
      && monday(asDate(date)) === date && Array.isArray(values)
      && values.length >= minTaskCount && values.length <= ids.length
      && values.every(item => typeof item === 'boolean'));
}
function valuesFor(date) {
  const values = weeks[date] || blank();
  // Keep the original totals of saved past weeks.
  if (date === today && values.length < ids.length) return ids.map(i => values[i] ?? false);
  return values;
}
function warn(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}
function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) return;
    const data = JSON.parse(raw);
    if (!valid(data)) throw new Error();
    weeks = data.weeks;
  } catch {
    canSave = false;
    warn('Не удалось прочитать данные. Новые отметки пока хранятся только в этом окне.');
  }
}
const snapshot = () => JSON.stringify({ version: 1, weeks });
function save() {
  if (!canSave) return;
  try {
    localStorage.setItem(storageKey, snapshot());
    warn('');
  } catch {
    warn('Не удалось сохранить отметки на устройстве. Сохрани копию перед закрытием.');
  }
}

const controls = [];
function checkbox(title, indexes, symbol, context) {
  const group = context === undefined;
  const button = create('button', 'tick ' + (group ? 'group' : 'task'));
  button.setAttribute('role', 'checkbox');
  const box = create('span', 'box');
  const mark = icon('Check');
  box.append(mark);
  button.append(box, create('span', 'label', title));
  const count = group ? create('span', 'count') : null;
  if (symbol) button.append(icon(symbol));
  if (group) button.append(count);
  if (context) button.setAttribute('aria-label', context + ': ' + title);
  button.onclick = () => toggle(indexes, title, group);
  controls.push({ button, indexes, title, mark, count });
  return button;
}
function buildList(activeIds) {
  controls.length = 0;
  $('chapters').replaceChildren();
  $('progress').replaceChildren();
  $('master').replaceChildren(checkbox('Вся неделя', activeIds));
  let start = 0;
  for (const chapter of chapters) {
    if (start === activeIds.length) break;
    const section = create('section', 'chapter');
    section.style.setProperty('--accent', 'var(--' + chapter.accent + ')');
    const heading = create('h2');
    const indexes = activeIds.slice(start, start + chapter.tasks.length);
    heading.append(checkbox(chapter.title, indexes, chapter.icon));
    section.append(heading);
    for (const i of indexes) {
      section.append(checkbox(tasks[i], [i], null, chapter.title));
      $('progress').append(create('span'));
    }
    start += indexes.length;
    $('chapters').append(section);
  }
}
function render() {
  const values = valuesFor(week);
  if ($('progress').childElementCount !== values.length) buildList(ids.slice(0, values.length));
  const done = values.filter(Boolean).length;
  $('dates').textContent = range(week);
  $('today').hidden = week === today;
  $('next').disabled = week >= today;
  $('weekNumber').textContent = 'НЕДЕЛЯ ' + String(weekNumber(week)).padStart(2, '0');
  $('total').textContent = 'Выполнено: ' + Math.round(done / values.length * 100) + '%';
  $('progress').classList.toggle('full', done === values.length);
  for (const i of values.keys()) $('progress').children[i].classList.toggle('lit', i < done);
  for (const { button, indexes, title, mark, count } of controls) {
    const n = indexes.filter(i => values[i]).length;
    const state = !n ? 'false' : n === indexes.length ? 'true' : 'mixed';
    button.setAttribute('aria-checked', state);
    mark.firstElementChild.setAttribute('href', state === 'mixed' ? '#i-Minus' : '#i-Check');
    if (count) {
      count.textContent = n + ' / ' + indexes.length;
      button.setAttribute('aria-label', title + ': ' + n + ' из ' + indexes.length);
    }
  }
}
function hideNotice() {
  clearTimeout(undoTimer);
  $('notice').hidden = true;
  $('undo').onclick = null;
}
function notify(message, undo) {
  hideNotice();
  $('feedback').textContent = message;
  $('undo').hidden = !undo;
  $('undo').onclick = undo || null;
  $('notice').hidden = false;
  undoTimer = setTimeout(hideNotice, undo ? 6000 : 3200);
}
function toggle(indexes, title, group) {
  if (refreshDate()) return;
  if (!(week in weeks)) navigator.storage?.persist?.().catch(() => {});
  hideNotice();
  const before = valuesFor(week);
  const next = before.slice();
  const check = indexes.some(i => !before[i]);
  for (const i of indexes) next[i] = check;
  weeks[week] = next;
  save();
  render();
  if (group) {
    const target = week;
    notify(title + ': ' + (check ? 'готово' : 'сброшено'), () => {
      weeks[target] = before;
      hideNotice();
      save();
      render();
    });
  }
}

const sheet = $('sheet');
function openPanel(title) {
  $('sheetTitle').textContent = title;
  $('panel').replaceChildren();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function action(label, symbol, onClick) {
  const button = create('button');
  if (symbol) button.append(icon(symbol));
  button.append(create('span', '', label));
  button.onclick = onClick;
  $('panel').append(button);
  return button;
}
function selectWeek(key) {
  week = key;
  hideNotice();
  sheet.close();
  render();
}
function historyPanel() {
  openPanel('История недель');
  const dates = new Set([today, week, ...Object.keys(weeks)]);
  for (let i = 1; i < 5; i++) dates.add(after(today, -i * 7));
  for (const date of [...dates].sort().reverse()) {
    const row = action(date === today ? 'Текущая неделя' : range(date), null, () => selectWeek(date));
    const values = valuesFor(date);
    const done = values.filter(Boolean).length;
    row.append(create('span', 'count', done + ' / ' + values.length));
    if (date === week) row.setAttribute('aria-current', 'date');
  }
}
function refreshDate() {
  const updated = currentWeek();
  if (updated === today) return false;
  const follow = week === today;
  today = updated;
  if (follow) selectWeek(today);
  else render();
  return follow;
}

async function exportData() {
  const file = new File([snapshot()], 'checkpoint-' + today + '.json', { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      sheet.close();
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const link = create('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  sheet.close();
}
async function importData(file) {
  if (!file) return;
  $('file').value = '';
  let data;
  try {
    if (file.size > 2000000) throw new Error();
    data = JSON.parse(await file.text());
    if (!valid(data)) throw new Error();
  } catch {
    openPanel('Копия не открылась');
    $('panel').append(create('p', '', 'Выбери JSON-файл, сохранённый в Чекпоинте. Отметки не изменены.'));
    return;
  }
  openPanel('Восстановить отметки?');
  const keys = Object.keys(data.weeks);
  const matches = keys.filter(k => weeks[k]).length;
  $('panel').append(create('p', '', 'Недель в копии: ' + keys.length +
    '. Будут заменены совпадающие недели (' + matches + '). Остальные останутся как есть.'));
  action('Восстановить', 'Upload', () => {
    const before = weeks;
    weeks = { ...before, ...data.weeks };
    canSave = true;
    save();
    sheet.close();
    render();
    notify('Копия загружена', () => {
      weeks = before;
      hideNotice();
      save();
      render();
    });
  }).className = 'primary';
  action('Отмена', 'X', () => sheet.close());
}
function actionsPanel() {
  openPanel('Чекпоинт');
  action('История недель', 'History', historyPanel);
  action('Сохранить копию', 'Download', exportData);
  action('Восстановить из файла', 'Upload', () => $('file').click());
  const status = create('p', '', offline ? 'Доступно офлайн' : 'Офлайн-копия не готова');
  status.id = 'offline';
  $('panel').append(status);
}

$('file').onchange = event => importData(event.target.files[0]);
$('more').onclick = actionsPanel;
$('close').onclick = () => sheet.close();
$('range').onclick = $('history').onclick = historyPanel;
$('prev').onclick = () => selectWeek(after(week, -7));
$('next').onclick = () => selectWeek(after(week, 7));
$('today').onclick = () => selectWeek(today);
sheet.onclick = event => {
  if (event.target !== sheet) return;
  const rect = sheet.getBoundingClientRect();
  if (event.clientY < rect.top || event.clientY > rect.bottom ||
      event.clientX < rect.left || event.clientX > rect.right) sheet.close();
};
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return;
  weeks = {};
  hideNotice();
  load();
  render();
});
load();
render();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshDate();
});
window.addEventListener('pageshow', refreshDate);
setInterval(refreshDate, 30000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    offline = true;
    if ($('offline')) $('offline').textContent = 'Доступно офлайн';
  }).catch(() => { offline = false; });
}

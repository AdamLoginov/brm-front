<template>
  <section ref="pageRoot" class="plan" :style="{ height: height + 'px' }" :aria-busy="loading">
    <header class="toolbar">
      <h2><i class="bi bi-bar-chart-steps"></i> План работ</h2>
      <div class="plan-tabs" aria-label="Представление плана" role="group">
        <button v-for="tab in [{key:'diagram',name:'Диаграмма'},{key:'cards',name:'Доска'}]" :key="tab.key"
          :aria-pressed="view === tab.key" :disabled="movingCard" @click="view = tab.key; panel = ''">{{ tab.name }}</button>
      </div>
      <template v-if="view === 'diagram'">
      <button
        @click="toggleTree"
        :disabled="!stages.length"
        :title="allOpen ? 'Свернуть все этапы' : 'Развернуть все этапы'"
      >
        <i class="bi bi-chevron-expand"></i> {{ allOpen ? 'Свернуть всё' : 'Развернуть всё' }}
      </button>
      <button
        v-for="name in ['Поля', 'Фильтр', 'Вид']"
        :key="name" :aria-label="name"
        :class="{ active: panel === name || (name === 'Фильтр' && filtering) }"
        @click="openPanel(name, $event)"
      >
        <i :class="['bi', icons[name]]"></i> {{ name }}
      </button>
      <button v-if="marked.size" @click="openPanel('Изменить выбранные', $event)">
        Изменить ({{ marked.size }})
      </button>

      <button @click="goToday">Сегодня</button>
      <label class="zoom"
        ><span>{{ scale }}</span
        ><input
          aria-label="Масштаб"
          type="range"
          min="0"
          max="3"
          step="1"
          :value="modes.indexOf(scale)"
          @input="zoom(modes[+$event.target.value])"
      /></label>
      </template>
      <span class="save-state" role="status">{{ status }}</span>
    </header>
    <div v-if="error" class="alert alert-danger" role="alert">
      {{ error }} <button @click="reload">Загрузить сохранённую версию</button>
    </div>
    <div v-if="conflicts.length" class="warning">Конфликт сроков: {{ conflicts.join(', ') }}</div>
    <WorkPlanBoard v-if="!loading && view === 'cards'" :rows="rows" :statuses="statuses" :disabled="movingCard || !!error" @move="moveCards" @edit="openCard" />
    <p v-if="loading">Загрузка…</p>
    <div
      v-else
      v-show="view === 'diagram'" ref="board"
      class="board"
      :style="{
        '--left': width + 'px',
        '--fields': columns.map((c) => c.width + 'px').join(' '),
        '--grid-width': 260 + columns.reduce((n, c) => n + c.width, 0) + 'px',
      }"
    >
      <div ref="grid" class="grid-pane" @scroll="syncY($event, calendar)">
        <div class="grid-content">
          <div class="cells grid-head">
            <div class="number">№</div>
            <div class="name">Название работы</div>
            <div v-for="c in columns" :key="c.key">{{ c.label }}</div>
          </div>
          <template v-for="r in visible" :key="r.key || r.id">
            <div v-if="r.action" class="line add-line" @dragover.prevent @drop.prevent="dropRow(r.owner,'')" :style="{ 'padding-left': 10 + r.depth * 14 + 'px' }">
              <form v-if="draftAt === r.owner" @submit.prevent="add">
                <span
                  >{{ draftType === 'stage' ? 'Этап' : draftType === 'milestone' ? 'Веха' : 'Работа' }} ·
                  {{ r.number || 'Корень' }}</span
                ><input
                  class="draft"
                  v-focus
                  v-model="draft"
                  aria-label="Новая строка"
                  placeholder="Название · Enter"
                  @keydown.esc="draftAt = null"
                />
              </form>
              <template v-else
                ><small class="level-label">{{r.owner ? "↳ " + r.number : "Корень"}}</small><button @click="begin(r.owner, 'task')" :title="addTitle(r)">＋ Добавить задачу</button
                ><button @click="begin(r.owner, 'milestone')" :title="addTitle(r)">◇ Добавить веху</button
                ><button @click="begin(r.owner, 'stage')" :title="addTitle(r)">＋ Этап</button></template
              >
            </div>
            <div
              v-else
              class="cells line" @dragover.prevent @drop.prevent="dropRow(r.parent,r.id)"
              :class="{ selected: selected === r.id, stage: r.stage, marked: marked.has(r.id) }"
              @click="selected = r.id"
            >
              <div class="number">
                <input
                  type="checkbox"
                  :aria-label="'Выбрать ' + r.name"
                  :checked="marked.has(r.id)" @change="$event.target.checked ? marked.add(r.id) : marked.delete(r.id)" @click.stop
                  :value="r.id"
                /><span draggable="true" class="row-handle" title="Перетащите для перемещения строки" @dragstart="dragRow=r.id;$event.dataTransfer.setData('text/plain',r.id)" @dragend="dragRow=null">{{ meta.get(r.id).number }}</span>
              </div>
              <div
                class="name"
                :style="{ 'padding-left': Math.min(meta.get(r.id).depth * 12 + 4, 100) + 'px' }"
              >
                <button
                  v-if="r.stage"
                  class="fold"
                  :aria-label="'Раскрыть или свернуть ' + r.name"
                  :aria-expanded="!folded.has(r.id)"
                  @click="fold(r.id)"
                >
                  {{ folded.has(r.id) ? '▸' : '▾' }}</button
                ><span v-else-if="r.milestone">◇</span>
                <input
                  v-if="editing(r, 'name')"
                  v-focus
                  :value="r.name"
                  aria-label="Название работы"
                  @change="change(r, 'name', $event)"
                  @blur="edit = null"
                  @keydown.enter.prevent="
                    $event.target.blur();
                    begin(r.parent, 'task');
                  "
                  @keydown.esc="edit = null"
                />
                <button v-else class="text-cell" :title="r.name" @click="editCell(r, 'name')">
                  {{ r.name }}
                </button>
                <button
                  class="more"
                  :aria-label="'Меню строки ' + r.name"
                  @click.stop="
                    rowMenu = r;
                    openPanel('Строка', $event);
                  "
                >
                  ⋮
                </button>
              </div>
              <div v-for="c in columns" :key="c.key" class="field">
                <template v-if="editing(r, c.key)">
                  <input
                    v-if="['start', 'end', 'hours'].includes(c.key)"
                    v-focus
                    :type="c.key === 'hours' ? 'number' : 'date'"
                    :aria-label="c.label"
                    :value="r[c.key]"
                    @change="change(r, c.key, $event)"
                    @blur="edit = null"
                    @keydown.enter="$event.target.blur()"
                    @keydown.esc="edit = null"
                  />
                  <select
                    v-else-if="['status', 'priority'].includes(c.key)"
                    v-focus
                    :value="r[c.key]"
                    @change="
                      change(r, c.key, $event);
                      edit = null;
                    "
                    @blur="edit = null"
                  >
                    <option v-for="v in c.key === 'status' ? statuses : priorities" :key="v">{{ v }}</option>
                  </select>
                </template>
                <button
                  v-else
                  class="text-cell"
                  :class="{ pill: c.key === 'status' }"
                  :title="cellText(r, c.key)"
                  @click="cellClick(r, c.key, $event)"
                >
                  {{ cellText(r, c.key) }}
                </button>
              </div>
            </div></template
          >
        </div>
      </div>
      <div
        class="split"
        role="separator"
        aria-label="Ширина таблицы"
        tabindex="0"
        @pointerdown="splitStart"
        @keydown.left.prevent="resize(width - 20)"
        @keydown.right.prevent="resize(width + 20)"
      ></div>
      <div
        ref="calendar"
        class="calendar"
        @scroll="
          scrollX = $event.target.scrollLeft;
          syncY($event, grid);
        "
      >
        <div class="canvas" :style="{ width: canvasWidth + 'px' }">
          <div class="dates">
            <div v-for="t in bands" :key="'g' + t.d" class="band" :style="tickStyle(t)">{{ t.text }}</div>
            <div v-for="t in ticks" :key="t.d" class="tick" :style="tickStyle(t)">{{ t.text }}</div>
            <span class="today-label" :style="{ left: x(today) + 'px' }">Сегодня</span>
          </div>
          <div class="guides"><i v-for="t in ticks" :key="t.d" :style="{ left: x(t.d) + 'px' }"></i></div>
          <div
            v-for="r in visible"
            :key="r.key || r.id"
            class="lane"
            :class="{ selected: selected === r.id && !r.action }"
            @click="!r.action && (selected = r.id)"
            @dblclick.self="!r.action && schedule(r, $event)"
          >
            <div
              v-if="!r.action && bounds(r)"
              :data-plan-id="r.id"
              class="bar"
              :class="{ group: r.stage, milestone: r.milestone, moving: drag?.id === r.id }"
              :style="geometry(r)"
              tabindex="0"
              :aria-label="r.name + ' ' + period(r)"
              :title="r.name + ' · ' + period(r)"
              @pointerdown="startDrag($event, r, 'move')"
              @keydown.left.prevent="nudge(r, -1)"
              @keydown.right.prevent="nudge(r, 1)"
              @focus="selected = r.id"
            >
              <template v-if="!r.stage"
                ><i
                  v-if="!r.milestone"
                  class="edge left"
                  @pointerdown.stop="startDrag($event, r, 'start')"
                ></i
                ><span class="bar-name">{{ r.name }}</span
                ><button
                  class="connector"
                  :aria-label="'Связать ' + r.name"
                  @pointerdown.stop="startLink($event, r)"
                ></button
                ><i
                  v-if="!r.milestone"
                  class="edge right"
                  @pointerdown.stop="startDrag($event, r, 'end')"
                ></i></template
              ><output>{{ r.name }} · {{ period(r) }}</output>
            </div>
          </div>
          <svg class="arrows" aria-hidden="true">
            <defs>
              <marker
                id="plan-arrow"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M0 0L8 4L0 8" fill="#758698" />
              </marker>
            </defs>
            <path
              v-if="link"
              :d="'M' + link.startX + ' ' + link.startY + ' L' + link.x + ' ' + link.y"
              stroke="#278aca"
              stroke-dasharray="4 2"
            />
            <path
              v-for="a in arrows"
              :key="a.key"
              :d="a.path"
              fill="none"
              stroke="#758698"
              marker-end="url(#plan-arrow)"
            />
          </svg>
          <div class="today" :style="{ left: x(today) + 'px' }"></div>
        </div>
      </div>
    </div>

    <aside v-if="panel" ref="popup" class="popup" :style="popupPos" @keydown.esc.stop="panel = ''">
      <header>
        <strong>{{ panel }}</strong
        ><button aria-label="Закрыть" @click="panel = ''">×</button>
  </header>
      <template v-if="panel === 'Поля'"
        ><label v-for="c in fields" :key="c.key"
          ><input type="checkbox" v-model="enabled" :value="c.key" /> {{ c.label }}</label
        ></template
      >
      <template v-if="panel === 'Фильтр'"
        ><label>Название<input v-model.trim="filter.name" v-focus type="search" /></label
        ><label>Исполнитель<input v-model.trim="filter.person" type="search" /></label
        ><label
          >Статус<select aria-label="Статус" v-model="filter.status">
            <option value="">Все</option>
            <option v-for="v in statuses">{{ v }}</option>
          </select></label
        ><label>С<input type="date" v-model="filter.from" /></label
        ><label>По<input type="date" v-model="filter.to" /></label
        ><button @click="clearFilter">Сбросить фильтр</button></template
      >
      <template v-if="panel === 'Вид'"
        ><label
          >Сортировка внутри этапов<select aria-label="Сортировка внутри этапов" v-model="sort">
            <option value="">Порядок плана</option>
            <option value="name">По названию</option>
            <option value="start">По началу</option>
            <option value="priority">По приоритету</option>
          </select></label
        ></template
      >
      <template v-if="panel === 'Строка'"
        ><button @click="begin(rowMenu.stage ? rowMenu.id : rowMenu.parent, 'task')">
          {{ rowMenu.stage ? 'Добавить вложенную задачу' : 'Добавить задачу на этом уровне' }}</button
        ><button v-for="d in [-1, 1]" :disabled="!canShift(rowMenu, d)" @click="shift(rowMenu, d)">
          {{ d < 0 ? 'Переместить выше' : 'Переместить ниже' }}
        </button>
        <label
          >Родительский этап<select :value="rowMenu.parent" @change="moveTo(rowMenu, $event.target.value)">
            <option value="">Корень плана</option>
            <option v-for="s in stages.filter((s) => !within(s, rowMenu.id))" :key="s.id" :value="s.id">
              {{ meta.get(s.id).number }} · {{ s.name }}
            </option>
          </select></label
        ></template
      >
      <template v-if="panel === 'Предшественники'"
        ><label v-for="p in rows.filter((p) => !p.stage && p.id !== rowMenu.id)" :key="p.id"
          ><input
            type="checkbox"
            :checked="rowMenu.after.includes(p.id)"
            @change="dependency(rowMenu, p, $event)"
          />
          {{ p.name }}</label
        ></template
      >
      <template v-if="panel === 'Исполнитель' || panel === 'Изменить выбранные'">
        <label
          >Исполнитель<MultiSelect
            :model-value="assigneeChoice === null ? [] : [assigneeChoice]"
            :options="peopleOptions"
            :multiple="false"
            plain-selection
            label-key="label"
            placeholder="Выберите сотрудника"
            search-placeholder="Поиск по ФИО"
            @update:model-value="assigneeChoice = $event[0]"
        /></label>
        <template v-if="panel === 'Изменить выбранные'"
          ><label
            >Статус<select aria-label="Статус" v-model="bulk.status">
              <option value="">Без изменения</option>
              <option v-for="v in statuses">{{ v }}</option>
            </select></label
          ><label
            >Приоритет<select aria-label="Приоритет" v-model="bulk.priority">
              <option value="">Без изменения</option>
              <option v-for="v in priorities">{{ v }}</option>
            </select></label
          ><label
            >Цвет<input
              type="color"
              :value="bulk.color || '#64b6e4'"
              @input="bulk.color = $event.target.value" /></label
        ></template>
        <button @click="applyBulk">Применить</button></template
      >
    </aside>
  </section>
</template>
<script setup>
import { computed, onMounted, reactive, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import WorkPlanBoard from './WorkPlanBoard.vue';
import MultiSelect from '../../MultiSelect.vue';
import api from '../../../api';
const route = useRoute(),
  rows = ref([]),
  version = ref(0),
  loading = ref(true),
  error = ref(''),
  status = ref('');
const view = ref('diagram'), movingCard = ref(false);
const board = ref(),
  calendar = ref(),
  entry = ref(),
  draft = ref(''),
  stageDraft = ref(false),
  parent = ref(''),
  selected = ref(''),
  folded = ref(new Set());
const modes = ['Дни', 'Недели', 'Месяцы', 'Кварталы'],
  units = [36, 11, 3.8, 1.4];
const statuses = ['Запланирована', 'В работе', 'Завершена'],
  priorities = ['Обычный', 'Высокий', 'Низкий'];
const fields = [
  ['assignee', 'Исполнитель', 145],
  ['status', 'Статус', 120],
  ['start', 'Начало', 119],
  ['end', 'Окончание', 119],
  ['duration', 'Дни', 55],
  ['hours', 'Чел.-ч', 74],
  ['after', 'Предшественники', 150],
  ['priority', 'Приоритет', 108],
].map(([key, label, width]) => ({ key, label, width }));
const prefKey = 'work-plan-view:' + localStorage.getItem('user-id');
function readPrefs(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}
const prefs = readPrefs(prefKey),
  enabled = ref(Array.isArray(prefs.fields) ? prefs.fields : ['assignee', 'status']),
  sort = ref(prefs.sort || '');
const width = ref(prefs.width || 570),
  scale = ref(modes.includes(prefs.scale) ? prefs.scale : 'Дни'),
  scrollX = ref(0),
  drag = ref(null);
watch(
  [width, scale, enabled, sort],
  () =>
    localStorage.setItem(
      prefKey,
      JSON.stringify({ width: width.value, scale: scale.value, fields: enabled.value, sort: sort.value }),
    ),
  { deep: true },
);
const columns = computed(() => fields.filter((f) => enabled.value.includes(f.key)));
const pageRoot = ref(),
  grid = ref(),
  popup = ref(),
  height = ref(600),
  viewport = ref(1100);
function measure() {
  if (pageRoot.value) {
    height.value = Math.max(250, window.innerHeight - pageRoot.value.getBoundingClientRect().top - 6);
    viewport.value = calendar.value?.clientWidth || 1100;
  }
}
let observer;
onMounted(() => {
  measure();
  window.addEventListener('resize', measure);
  observer = new ResizeObserver(measure);
  observer.observe(pageRoot.value);
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', escape);
});
function syncY(event, other) {
  if (other && Math.abs(other.scrollTop - event.target.scrollTop) > 0.5)
    other.scrollTop = event.target.scrollTop;
}
const icons = { Поля: 'bi-layout-three-columns', Фильтр: 'bi-funnel', Вид: 'bi-sliders' };
const panel = ref(''),
  popupPos = ref({}),
  rowMenu = ref(null),
  marked = ref(new Set()),
  edit = ref(null),
  draftAt = ref(null),
  draftType = ref('task');
const filter = reactive({ name: '', person: '', status: '', from: '', to: '' }),
  filtering = computed(() => Object.values(filter).some(Boolean));
function clearFilter() {
  Object.keys(filter).forEach((k) => (filter[k] = ''));
}
const bulk = reactive({ status: '', priority: '', color: '' }),
  assigneeChoice = ref(null),
  people = ref([]);
const peopleOptions = computed(() => [
  { ID: 0, label: 'Без исполнителя' },
  ...people.value.map((p) => ({
    ID: p.ID,
    label: [p.surname, p.name, p.middle_name].filter(Boolean).join(' '),
  })),
]);
function openPanel(name, e) {
  if (panel.value === name && name !== 'Строка' && name !== 'Предшественники' && name !== 'Исполнитель') {
    panel.value = '';
    return;
  }
  const b = e.currentTarget.getBoundingClientRect();
  panel.value = name;
  popupPos.value = {
    left: Math.max(4, Math.min(innerWidth - 280, b.left)) + 'px',
    top: Math.max(4, Math.min(innerHeight - 320, b.bottom + 4)) + 'px',
  };
  Object.assign(bulk, { status: '', priority: '', color: '' });
  assigneeChoice.value = name === 'Исполнитель' ? (rowMenu.value.assignee_id ?? null) : null;
}
function outside(e) {
  if (popup.value && !popup.value.contains(e.target) && !e.target.closest('.toolbar,.more,.text-cell'))
    panel.value = '';
}
const vFocus = {
  mounted(el) {
    el.focus();
    if (el.type === 'text') el.select();
  },
};
function applyBulk() {
  const targets =
    panel.value === 'Исполнитель' ? [rowMenu.value] : rows.value.filter((r) => marked.value.has(r.id));
  for (const r of targets) {
    if (assigneeChoice.value !== null) {
      r.assignee_id = assigneeChoice.value;
      r.assignee = assigneeChoice.value
        ? peopleOptions.value.find((p) => p.ID === assigneeChoice.value)?.label || ''
        : '';
    }
    for (const [k, v] of Object.entries(bulk)) if (v) r[k] = v;
  }
  panel.value = '';
  save();
}
const day = 86400000,
  ordinal = (s) => Date.parse(s + 'T00:00:00Z') / day,
  iso = (d) => new Date(d * day).toISOString().slice(0, 10);
const displayDate = (value) => value?.split('-').reverse().join('.') || '—';
const today = ordinal(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(new Date()));
const monday = (d) => d - ((new Date(d * day).getUTCDay() + 6) % 7);
const origin = ref(monday(today - 7)),
  last = ref(today + 60),
  unit = ref(units[modes.indexOf(scale.value)]);
const x = (d) => (d - origin.value) * unit.value;
const canvasWidth = computed(() =>
  Math.max(viewport.value + 60, (last.value - origin.value + 1) * unit.value),
);
function interval(d, mode) {
  const dt = new Date(d * day),
    year = dt.getUTCFullYear(),
    m = dt.getUTCMonth();
  if (mode === 'Дни') return [d, d + 1];
  if (mode === 'Недели') {
    const start = monday(d);
    return [start, start + 7];
  }
  const step = mode === 'Месяцы' ? 1 : 3,
    month = Math.floor(m / step) * step;
  return [Date.UTC(year, month, 1) / day, Date.UTC(year, month + step, 1) / day];
}
const monthName = new Intl.DateTimeFormat('ru', { month: 'short', timeZone: 'UTC' });
const ticks = computed(() => {
  const mode = scale.value;
  const result = [];
  let d = interval(Math.floor(origin.value + scrollX.value / unit.value), mode)[0];
  const until =
    Math.min(
      origin.value + canvasWidth.value / unit.value,
      origin.value + (scrollX.value + viewport.value) / unit.value,
    ) + 1;
  while (d < until) {
    const [, end] = interval(d, mode),
      dt = new Date(d * day),
      m = dt.getUTCMonth(),
      y = dt.getUTCFullYear();
    const text =
      mode === 'Дни'
        ? dt.getUTCDate()
        : mode === 'Недели'
          ? displayDate(iso(d)).slice(0, 5)
          : mode === 'Месяцы'
            ? monthName.format(dt)
            : ['I', 'II', 'III', 'IV'][Math.floor(m / 3)];
    result.push({
      d,
      end,
      text,
      group: modes.indexOf(mode) < 2 ? monthName.format(dt) + ' ' + y : String(y),
    });
    d = end;
  }
  return result;
});
const bands = computed(() => {
  const groups = [];
  for (const t of ticks.value) {
    if (groups.at(-1)?.text === t.group) groups.at(-1).end = t.end;
    else groups.push({ d: t.d, end: t.end, text: t.group });
  }
  return groups;
});
function tickStyle(t) {
  return { left: x(t.d) + 'px', width: (t.end - t.d) * unit.value + 'px' };
}
const lookup = computed(() => new Map(rows.value.map((r) => [r.id, r]))),
  stages = computed(() => rows.value.filter((r) => r.stage));
const children = computed(() => {
  const groups = new Map();
  for (const r of rows.value) {
    if (!groups.has(r.parent)) groups.set(r.parent, []);
    groups.get(r.parent).push(r);
  }
  if (sort.value)
    for (const list of groups.values())
      list.sort((a, b) =>
        sort.value === 'priority'
          ? ['Высокий', 'Обычный', 'Низкий'].indexOf(a.priority) -
            ['Высокий', 'Обычный', 'Низкий'].indexOf(b.priority)
          : String(a[sort.value]).localeCompare(String(b[sort.value]), 'ru', { numeric: true }),
      );
  return groups;
});
const meta = computed(() => {
  const map = new Map();
  function visit(parent, number, depth) {
    (children.value.get(parent) || []).forEach((r, i) => {
      const n = number ? number + '.' + (i + 1) : String(i + 1);
      map.set(r.id, { number: n, depth });
      if (r.stage) visit(r.id, n, depth + 1);
    });
  }
  visit('', '', 0);
  return map;
});
function within(r, id) {
  for (let cur = r; cur; cur = lookup.value.get(cur.parent)) if (cur.id === id) return true;
  return false;
}
const duration = (r) => (r?.start && r.end ? ordinal(r.end) - ordinal(r.start) + 1 : 0);
const ranges = computed(() => {
  const result = new Map();
  function visit(r) {
    if (!r.stage) {
      if (duration(r)) result.set(r.id, r);
      return;
    }
    let start = '',
      end = '';
    for (const c of children.value.get(r.id) || []) {
      visit(c);
      const b = result.get(c.id);
      if (b) {
        if (!start || start > b.start) start = b.start;
        if (end < b.end) end = b.end;
      }
    }
    if (start) result.set(r.id, { start, end });
  }
  for (const r of children.value.get('') || []) visit(r);
  return result;
});
const bounds = (r) => ranges.value.get(r.id);
const period = (r) =>
  displayDate(bounds(r)?.start) + (r.milestone ? '' : ' — ' + displayDate(bounds(r)?.end));
function matches(r) {
  const b = bounds(r);
  return (
    r.name.toLocaleLowerCase().includes(filter.name.toLocaleLowerCase()) &&
    r.assignee.toLocaleLowerCase().includes(filter.person.toLocaleLowerCase()) &&
    (!filter.status || r.status === filter.status) &&
    (!filter.from || b?.end >= filter.from) &&
    (!filter.to || b?.start <= filter.to)
  );
}
const allowed = computed(() => {
  const ids = new Set();
  for (const r of rows.value)
    if (matches(r))
      for (let cur = r; cur && !ids.has(cur.id); cur = lookup.value.get(cur.parent)) ids.add(cur.id);
  return ids;
});
watch(filter, () => {
  if (filtering.value) for (const r of stages.value) if (allowed.value.has(r.id)) folded.value.delete(r.id);
});
const treeRows = computed(() => {
  const list = [];
  function visit(owner, depth) {
    for (const r of children.value.get(owner) || []) {
      if (filtering.value && !allowed.value.has(r.id)) continue;
      list.push(r);
      if (r.stage && !folded.value.has(r.id)) visit(r.id, depth + 1);
    }
    if (!filtering.value || draftAt.value === owner)
      list.push({ key: 'add:' + owner, action: true, owner, depth, number: meta.value.get(owner)?.number });
  }
  visit('', 0);
  return list;
});
const gestureRows = ref(null),
  visible = computed(() => gestureRows.value || treeRows.value);
const allOpen = computed(() => stages.value.every((s) => !folded.value.has(s.id)));
function toggleTree() {
  folded.value = allOpen.value ? new Set(stages.value.map((s) => s.id)) : new Set();
}
function addTitle(r) {
  return r.owner ? 'Внутри этапа ' + lookup.value.get(r.owner).name : 'В корне плана';
}
function editing(r, key) {
  return edit.value?.id === r.id && edit.value.key === key;
}
function editCell(r, key) {
  selected.value = r.id;
  edit.value = { id: r.id, key };
}
function cellText(r, k) {
  if (k === 'duration') return r.milestone ? '0' : duration(bounds(r)) || '—';
  if (k === 'start' || k === 'end') return displayDate(r.stage ? bounds(r)?.[k] : r[k]);
  if (k === 'after') return r.after.map((id) => meta.value.get(id)?.number).join(', ') || '—';
  return r[k] || '—';
}
function cellClick(r, k, e) {
  if (k === 'duration' || (r.stage && ['start', 'end', 'after'].includes(k))) return;
  if (k === 'after' || k === 'assignee') {
    rowMenu.value = r;
    openPanel(k === 'after' ? 'Предшественники' : 'Исполнитель', e);
    return;
  }
  editCell(r, k);
}
const dragRow=ref(null);
function dropRow(parent,before){
 const row=lookup.value.get(dragRow.value);dragRow.value=null;
 if(!row || before===row.id || sort.value || (parent && within(lookup.value.get(parent),row.id)))return;
 rows.value.splice(rows.value.indexOf(row),1);row.parent=parent;
 const index=before?rows.value.findIndex(r=>r.id===before):rows.value.length;
 rows.value.splice(index,0,row);folded.value.delete(parent);selected.value=row.id;save()
}
function canShift(r, d) {
  const sib = rows.value.filter((x) => x.parent === r.parent);
  return !sort.value && !!sib[sib.indexOf(r) + d];
}
function shift(r, d) {
  if (!canShift(r, d)) return;
  const sib = rows.value.filter((x) => x.parent === r.parent),
    other = sib[sib.indexOf(r) + d],
    a = rows.value.indexOf(r),
    b = rows.value.indexOf(other);
  [rows.value[a], rows.value[b]] = [rows.value[b], rows.value[a]];
  panel.value = '';
  save();
}
function moveTo(r, parent) {
  if (parent && (!lookup.value.get(parent)?.stage || within(lookup.value.get(parent), r.id))) return;
  r.parent = parent;
  folded.value.delete(parent);
  panel.value = '';
  save();
}
const stageColors = computed(
  () => new Map(stages.value.map((s, i) => [s.id, ['#64b6e4', '#a7d474', '#98a9e3', '#e8af72'][i % 4]])),
);
function geometry(r) {
  const b = bounds(r),
    active = drag.value?.id === r.id ? drag.value : null;
  const residual = active?.residual || 0;
  return {
    backgroundColor: r.color || stageColors.value.get(r.stage ? r.id : r.parent),
    '--bar-color': r.color || '#7463aa',
    left: x(ordinal(b.start)) + (active?.mode === 'end' ? 0 : residual) + 'px',
    width:
      duration(b) * unit.value +
      (active?.mode === 'end' ? residual : active?.mode === 'start' ? -residual : 0) +
      'px',
  };
}
const conflicts = computed(() =>
  rows.value
    .filter((r) => r.start && r.after?.some((id) => lookup.value.get(id)?.end >= r.start))
    .map((r) => r.name),
);
const arrows = computed(() => {
  const paths = [],
    index = new Map(visible.value.map((r, i) => [r.id, i]));
  for (const [i, r] of visible.value.entries())
    for (const id of r.after || []) {
      const pred = lookup.value.get(id);
      if (!index.has(id) || !duration(pred) || !duration(r)) continue;
      const from = geometry(pred),
        to = geometry(r);
      const a = parseFloat(from.left) + parseFloat(from.width),
        b = parseFloat(to.left),
        y = index.get(id) * 36 + 18,
        z = i * 36 + 18;
      const path =
        b - a >= 16
          ? 'M' + a + ' ' + y + ' H' + (b - 8) + ' V' + z + ' H' + b
          : 'M' + a + ' ' + y + ' h6 v' + (z > y ? 16 : -16) + ' H' + (b - 8) + ' V' + z + ' H' + b;
      paths.push({ key: id + r.id, path });
    }
  return paths;
});
function fold(id) {
  if (folded.value.has(id)) folded.value.delete(id);
  else folded.value.add(id);
}
function begin(owner, type) {
  panel.value = '';
  parent.value = owner;
  draftAt.value = owner;
  draftType.value = type;
  draft.value = '';
  folded.value.delete(owner);
  nextTick(() => pageRoot.value?.querySelector('.draft')?.focus());
}
function add() {
  const name = draft.value.trim();
  if (!name) return;
  const r = {
    id: crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2),
    name,
    parent: parent.value,
    stage: draftType.value === 'stage',
    milestone: draftType.value === 'milestone',
    start: '',
    end: '',
    hours: 0,
    assignee: '',
    after: [],
    status: statuses[0],
    priority: priorities[0],
  };
  rows.value.push(r);
  selected.value = r.id;
  draft.value = '';
  draftType.value = 'task';
  save();
  nextTick(() => pageRoot.value?.querySelector('.draft')?.focus());
}
function change(r, k, e) {
  const value = k === 'hours' ? Number(e.target.value) : e.target.value.trim();
  if (
    (k === 'name' && !value) ||
    (k === 'hours' && value < 0) ||
    (!r.milestone && k === 'start' && value && r.end && value > r.end) ||
    (!r.milestone && k === 'end' && value && r.start && value < r.start)
  ) {
    e.target.value = r[k];
    status.value = 'Проверьте значение и порядок дат';
    return;
  }
  r[k] = value;
  if (r.milestone && (k === 'start' || k === 'end')) {
    r.start = value;
    r.end = value;
  }
  expand();
  save();
}
function dependency(r, p, event) {
  if (!setDependency(r, p, event.target.checked)) event.target.checked = false;
}
function setDependency(r, p, checked) {
  if (checked) {
    const seen = new Set(),
      pending = [p.id];
    while (pending.length) {
      const id = pending.pop();
      if (id === r.id) {
        status.value = 'Циклическая связь запрещена';
        return false;
      }
      if (!seen.has(id)) {
        seen.add(id);
        pending.push(...lookup.value.get(id).after);
      }
    }
    r.after.push(p.id);
  } else r.after = r.after.filter((id) => id !== p.id);
  save();
  return true;
}
function expand() {
  const dates = rows.value
    .flatMap((r) => [r.start, r.end])
    .filter(Boolean)
    .map(ordinal);
  const min = monday(Math.min(today, ...dates) - 7);
  if (min < origin.value) {
    const delta = (origin.value - min) * unit.value;
    origin.value = min;
    nextTick(() => {
      if (calendar.value) calendar.value.scrollLeft += delta;
    });
  }
  last.value = Math.max(last.value, Math.max(today, ...dates) + 45);
}
function goToday() {
  if (calendar.value) calendar.value.scrollLeft = Math.max(0, x(today) - 100);
}
let zoomFrame = 0;
function zoom(mode) {
  if (!calendar.value || drag.value) return;
  cancelAnimationFrame(zoomFrame);
  const date = calendar.value.scrollLeft / unit.value,
    from = unit.value,
    to = units[modes.indexOf(mode)],
    start = performance.now();
  scale.value = mode;
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150;
  function frame(now) {
    const progress = duration ? Math.min(1, (now - start) / duration) : 1;
    unit.value = from + (to - from) * (1 - (1 - progress) ** 3);
    nextTick(() => {
      if (calendar.value) calendar.value.scrollLeft = date * unit.value;
    });
    if (progress < 1) zoomFrame = requestAnimationFrame(frame);
  }
  zoomFrame = requestAnimationFrame(frame);
}
function resize(px) {
  width.value = Math.max(110, Math.min(px, (board.value?.clientWidth || 800) - 110));
}
let release = () => {},
  cancelGesture = null;
function escape(e) {
  if (e.key !== 'Escape') return;
  if (cancelGesture) {
    cancelGesture();
    return;
  }
  panel.value = '';
  edit.value = null;
  draftAt.value = null;
}
function track(e, move, finish) {
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  cancelGesture = () => {
    release();
    finish(true);
  };
  const end = (ev) => {
    release();
    finish(ev.type === 'pointercancel');
  };
  release = () => {
    cancelGesture = null;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
const link = ref(null);
function startLink(e, r) {
  if (e.button !== 0) return;
  const svg = board.value.querySelector('.arrows');
  const rect = svg.getBoundingClientRect();
  const px = e.clientX - rect.left,
    py = e.clientY - rect.top;
  link.value = { startX: px, startY: py, x: px, y: py };
  let target;
  track(
    e,
    (ev) => {
      const area = svg.getBoundingClientRect();
      link.value.x = ev.clientX - area.left;
      link.value.y = ev.clientY - area.top;
      target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-plan-id]')?.dataset.planId;
    },
    (cancel) => {
      link.value = null;
      const next = lookup.value.get(target);
      if (!cancel && next && !next.stage && next.id !== r.id && !next.after.includes(r.id))
        setDependency(next, r, true);
    },
  );
}
function splitStart(e) {
  const original = width.value;
  const left = board.value.getBoundingClientRect().left;
  track(
    e,
    (ev) => resize(ev.clientX - left),
    (cancel) => {
      if (cancel) resize(original);
    },
  );
}
function startDrag(e, r, mode) {
  if (r.stage || e.button !== 0) return;
  e.preventDefault();
  selected.value = r.id;
  const start = ordinal(r.start),
    end = ordinal(r.end),
    initial = e.clientX - calendar.value.getBoundingClientRect().left + calendar.value.scrollLeft;
  gestureRows.value = visible.value.slice();
  drag.value = { id: r.id, mode, residual: 0, originalStart: r.start, originalEnd: r.end };
  track(
    e,
    (ev) => {
      let pixels =
        ev.clientX - calendar.value.getBoundingClientRect().left + calendar.value.scrollLeft - initial;
      if (mode === 'start') pixels = Math.min((end - start) * unit.value, pixels);
      if (mode === 'end') pixels = Math.max((start - end) * unit.value, pixels);
      const delta = Math.round(pixels / unit.value);
      drag.value.residual = pixels - delta * unit.value;
      r.start = iso(mode === 'end' ? start : mode === 'start' ? Math.min(end, start + delta) : start + delta);
      r.end = iso(mode === 'start' ? end : mode === 'end' ? Math.max(start, end + delta) : end + delta);
    },
    (cancel) => {
      drag.value = null;
      gestureRows.value = null;
      if (cancel) {
        r.start = iso(start);
        r.end = iso(end);
        return;
      }
      if (r.start !== iso(start) || r.end !== iso(end)) {
        expand();
        save();
      }
    },
  );
}
function schedule(r, event) {
  if (r.stage || duration(r)) return;
  const date = iso(
    origin.value +
      Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left) / unit.value),
  );
  if ((r.start && date < r.start) || (r.end && date > r.end)) {
    status.value = 'Проверьте порядок дат';
    return;
  }
  r.start = r.start || date;
  r.end = r.end || date;
  expand();
  save();
}
function nudge(r, n) {
  if (!r.stage) {
    r.start = iso(ordinal(r.start) + n);
    r.end = iso(ordinal(r.end) + n);
    expand();
    save();
  }
}
let pending,
  dirty = false,
  blocked = false,
  sequence = 0;
function save() {
  dirty = true;
  if (pending || blocked) return pending;
  const url = '/agreements/' + route.params.id + '/work-plan';
  status.value = 'Сохранение…';
  pending = (async () => {
    try {
      while (dirty) {
        dirty = false;
        const { data } = await api.put(url, {
          version: version.value,
          rows: rows.value.map((r) =>
            drag.value?.id === r.id
              ? { ...r, start: drag.value.originalStart, end: drag.value.originalEnd }
              : r,
          ),
        });
        version.value = data.version;
      }
      status.value = 'Сохранено';
    } catch (e) {
      blocked = true;
      dirty = true;
      status.value = 'Правки не сохранены';
      error.value = e.response?.data || 'Не удалось сохранить план';
    } finally {
      pending = null;
    }
  })();
  return pending;
}
async function moveCards(newStatus, ids) {
  if (movingCard.value || blocked) return;
  movingCard.value = true;
  try {
    await pending;
    if (blocked) return;
    const previous = [];
    ids.forEach((id, index) => {
      const row = lookup.value.get(id);
      previous.push({row, status: row.status, order: row.board_order});
      row.status = newStatus;
      row.board_order = index + 1;
    });
    await save();
    if (blocked) {
      for (const old of previous) {
        old.row.status = old.status;
        old.row.board_order = old.order;
      }
      dirty = false;
    }
  } finally {
    movingCard.value = false;
  }
}
async function openCard(row) {
  clearFilter();
  for (let id = row.parent; id; id = lookup.value.get(id)?.parent) folded.value.delete(id);
  view.value = 'diagram';
  editCell(row, 'name');
  await nextTick();
  const input = grid.value?.querySelector('input[aria-label="Название работы"]');
  input?.focus({preventScroll:true});
  input?.scrollIntoView({block:'nearest'});
}
async function reload() {
  if (dirty && !window.confirm('Загрузить сохранённую версию и отменить локальные правки?')) return;
  const seq = ++sequence;
  loading.value = true;
  error.value = '';
  status.value = '';
  dirty = false;
  blocked = false;
  draft.value = '';
  parent.value = '';
  folded.value = new Set(readPrefs(prefKey + ':' + route.params.id).folded || []);
  marked.value = new Set();
  selected.value = '';
  draftAt.value = null;
  panel.value = '';
  edit.value = null;
  clearFilter();
  try {
    const { data } = await api.get('/agreements/' + route.params.id + '/work-plan');
    if (seq !== sequence) return;
    rows.value = (data.rows || []).map((r) => ({
      ...r,
      after: r.after || [],
      status: r.status || statuses[0],
      priority: r.priority || priorities[0],
    }));
    api
      .get('/employee-options')
      .then((response) => {
        if (seq === sequence) people.value = response.data || [];
      })
      .catch(() => {
        if (seq === sequence) status.value = 'Не удалось загрузить список сотрудников';
      });
    version.value = data.version;
    origin.value = monday(today - 7);
    last.value = today + 60;
    expand();
  } catch {
    if (seq === sequence) {
      blocked = true;
      error.value = 'Не удалось открыть план';
    }
  } finally {
    if (seq === sequence) {
      loading.value = false;
      await nextTick();
      if (calendar.value) {
        calendar.value.scrollLeft = 0;
        measure();
      }
    }
  }
}
async function canLeave() {
  await pending;
  if (dirty) {
    if (!window.confirm('Выйти без сохранения правок?')) return false;
    dirty = false;
  }
  return true;
}
watch(
  folded,
  () => {
    if (!loading.value)
      localStorage.setItem(prefKey + ':' + route.params.id, JSON.stringify({ folded: [...folded.value] }));
  },
  { deep: true },
);
onBeforeRouteLeave(canLeave);
onBeforeRouteUpdate(canLeave);
watch(() => route.params.id, reload, { immediate: true });
onBeforeUnmount(() => {
  sequence++;
  observer?.disconnect();
  window.removeEventListener('resize', measure);
  document.removeEventListener('pointerdown', outside, true);
  document.removeEventListener('keydown', escape);
  release();
  cancelAnimationFrame(zoomFrame);
});
</script>

<style scoped>
.plan-tabs{display:inline-flex;padding:2px;background:#eef2f5;border-radius:6px}.toolbar .plan-tabs button{border:0;background:transparent}.toolbar .plan-tabs button[aria-pressed=true]{background:white;box-shadow:0 1px 3px #22334424;font-weight:600}
.plan {
  --rule: #e1e7ec;
  --accent: #237cab;
  --row: 36px;
  --head: 54px;
  --paper: #fff;
  --ink: #24374b;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--paper);
  color: var(--ink);
  font: 13px system-ui;
  border: 1px solid var(--rule);
  border-radius: 8px;
  isolation: isolate;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 7px 10px;
  border-bottom: 1px solid var(--rule);
}
h2 {
  font-size: 16px;
  margin: 0 12px 0 0;
  font-weight: 650;
}
h2 i {
  color: var(--accent);
}
button {
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: white;
  border: 1px solid var(--rule);
  border-radius: 5px;
  padding: 4px 8px;
}
button:hover,
button.active {
  background: #eaf4fb;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.zoom {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}
.zoom span {
  min-width: 56px;
}
.zoom input {
  width: 85px;
}
.save-state {
  margin-right: auto;
  font-size: 11px;
  color: #627587;
}
.warning {
  background: #fff4d8;
  padding: 4px 10px;
}
.board {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, min(var(--left), 74%)) 6px minmax(0, 1fr);
  overflow: hidden;
}
.grid-pane,
.calendar {
  min-width: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  background: repeating-linear-gradient(to bottom, transparent 0 35px, var(--rule) 35px 36px) 0 var(--head) /
    100% 36px;
}
.grid-pane {
  scrollbar-color: #cdd8df transparent;
}
.grid-content {
  width: max(100%, var(--grid-width));
  min-height: 100%;
}
.cells {
  display: grid;
  grid-template-columns: 58px 202px var(--fields);
  align-items: stretch;
}
.grid-head,
.dates {
  height: var(--head);
  position: sticky;
  top: 0;
  z-index: 8;
  background: #f6f8fa;
  border-bottom: 1px solid var(--rule);
  font-weight: 600;
}
.cells > div {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 0 6px;
  border-right: 1px solid var(--rule);
}
.line,
.lane {
  height: var(--row);
  border-bottom: 1px solid var(--rule);
  box-sizing: border-box;
}
.line {
  --fill: #fff;
  background: var(--fill);
}
.line:hover {
  --fill: #f4f9fc;
}
.line.selected,
.line.marked {
  --fill: #ebf5fd;
}
.lane.selected {
  background: #ecf6fb88;
}
.number,
.name {
  position: sticky;
  background: var(--fill, #f6f8fa);
  z-index: 3;
  gap: 4px;
}
.number {
  left: 0;
  font-size: 11px;
  color: #617383;
}
.name {
  left: 58px;
}
.name .more {
  margin-left: auto;
  font-size: 17px;
}
.text-cell,
.fold,
.more,
.add-line button {
  border: 0;
  background: transparent;
  padding: 2px 3px;
}
.text-cell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  text-align: left;
  width: 100%;
}
.stage .name {
  font-weight: 650;
}
.fold {
  font-size: 12px;
}
.pill {
  font-size: 11px;
  border-radius: 20px;
  background: #eaf1f5;
  width: auto;
  padding: 2px 7px;
}
.line input:not([type='checkbox']),
.line select,
.add-line input {
  width: 100%;
  min-width: 0;
  border: 1px solid #94bfdd;
  border-radius: 3px;
  padding: 2px 4px;
  font: inherit;
}
.add-line {
  display: flex;
  align-items: center;
  gap: 4px;
  background: white;
}
.add-line button {
  font-size: 11px;
  color: #387eaa;
}
.add-line form {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 340px;
}
.add-line form span {
  white-space: nowrap;
  color: #526b80;
}
.split {
  background: #e2e8ed;
  cursor: col-resize;
  touch-action: none;
}
.split:hover {
  background: #92bdd9;
}
.canvas {
  position: relative;
  min-width: 100%;
  min-height: 100%;
}
.dates {
  overflow: hidden;
}
.band,
.tick {
  position: absolute;
  height: 25px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border-right: 1px solid var(--rule);
  font-size: 11px;
}
.band {
  top: 0;
  text-align: left;
  padding: 4px 8px;
}
.tick {
  top: 25px;
  height: 29px;
  text-align: center;
  padding: 5px 0;
  border-top: 1px solid var(--rule);
}
.guides {
  position: absolute;
  inset: var(--head) 0 0;
  pointer-events: none;
}
.guides i {
  position: absolute;
  inset-block: 0;
  border-left: 1px solid #e8edf1;
}
.lane {
  position: relative;
}
.bar {
  position: absolute;
  top: 8px;
  height: 20px;
  min-width: 2px;
  background: #64b6e4;
  border-radius: 3px;
  cursor: grab;
  touch-action: none;
  user-select: none;
  z-index: 2;
}
.bar-name {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  padding: 1px 5px;
}
.bar.group {
  top: 14px;
  height: 6px;
  cursor: default;
  border-radius: 1px;
}
.bar.group:before,
.bar.group:after {
  content: '';
  position: absolute;
  top: 2px;
  height: 7px;
  width: 3px;
  background: inherit;
}
.bar.group:after {
  right: 0;
}
.bar.milestone {
  width: 14px !important;
  min-width: 14px;
  height: 14px;
  top: 11px;
  background: transparent !important;
}
.milestone:before {
  content: '';
  position: absolute;
  inset: 1px;
  background: var(--bar-color, #7463aa);
  transform: rotate(45deg);
}
.milestone .bar-name {
  display: none;
}
.edge {
  position: absolute;
  inset-block: 0;
  width: 5px;
  cursor: ew-resize;
}
.left {
  left: 0;
}
.right {
  right: 0;
}
.edge:hover {
  background: #267ca5;
}
.bar:hover,
.bar:focus,
.bar.moving {
  z-index: 5;
  outline: 1px solid #4883a8;
}
.bar.moving {
  cursor: grabbing;
}
.bar output {
  display: none;
  pointer-events: none;
  position: absolute;
  bottom: 100%;
  left: 0;
  white-space: nowrap;
  background: #213a50;
  color: white;
  font-size: 11px;
  padding: 2px 5px;
  border-radius: 3px;
}
.bar:hover output,
.bar:focus-visible output,
.bar.moving output {
  display: block;
}
.lane:first-of-type .bar output {
  bottom: auto;
  top: 100%;
}
.connector {
  position: absolute;
  right: -11px;
  top: 5px;
  width: 10px;
  height: 10px;
  padding: 0;
  border: 2px solid #3585b6;
  background: white;
  border-radius: 50%;
  opacity: 0;
  cursor: crosshair;
  touch-action: none;
}
.bar:hover .connector,
.bar:focus-within .connector {
  opacity: 1;
}
.arrows {
  position: absolute;
  top: var(--head);
  width: 100%;
  height: calc(100% - var(--head));
  pointer-events: none;
  overflow: visible;
}
.today {
  position: absolute;
  inset-block: var(--head) 0;
  border-left: 1px dashed #d26066;
  pointer-events: none;
}
.today-label {
  position: absolute;
  top: 3px;
  z-index: 1;
  background: #fae3e3;
  color: #99404b;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 3px;
}
.popup {
  position: fixed;
  z-index: 10;
  width: 260px;
  max-height: min(65vh, 420px);
  overflow: auto;
  background: white;
  border: 1px solid var(--rule);
  box-shadow: 0 6px 24px #223a502a;
  border-radius: 7px;
  padding: 10px;
}
.popup header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.popup header button {
  border: 0;
}
.popup label {
  display: block;
  margin: 6px 0;
}
.popup label > select,
.popup label > input:not([type='checkbox']) {
  width: 100%;
  display: block;
  border: 1px solid var(--rule);
  border-radius: 4px;
  padding: 4px;
  font: inherit;
}
.popup > button {
  margin: 2px 4px 4px 0;
}
.level-label{color:#75899a;font-variant-numeric:tabular-nums}.row-handle{cursor:grab}.calendar,.grid-pane{overflow-x:scroll}</style>

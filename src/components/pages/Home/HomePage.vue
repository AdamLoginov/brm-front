<template>
  <main class="board" :inert="saving">
    <header class="toolbar">
      <div class="me-auto">
        <h1>Главная</h1>
        <small class="text-secondary">{{ dateText }}</small>
      </div>
      <template v-if="ready">
        <div class="agreements">
          <MultiSelect
            v-model="filters.ids"
            :options="agreements"
            label-key="Name"
            placeholder="Все договоры"
            search-placeholder="Поиск договора"
            aria-label="Договоры"
            portal
            plain-selection
          />
        </div>
        <input
          type="month"
          class="form-control form-control-sm"
          min="1900-01"
          max="2099-12"
          aria-label="Месяц и год"
          v-model="filters.month"
        />
        <template v-if="!editing">
          <button
            class="btn btn-sm btn-outline-secondary"
            title="Обновить данные"
            aria-label="Обновить данные"
            @click="refresh"
          >
            <i class="bi bi-arrow-clockwise"></i>
          </button>
          <button class="btn btn-sm btn-primary" @click="begin">
            <i class="bi bi-gear me-1"></i>Настроить
          </button>
        </template>
        <template v-else>
          <button class="btn btn-sm btn-outline-primary" :disabled="widgets.length >= 60" @click="open(null)">
            ＋ Добавить виджет
          </button>
          <button class="btn btn-sm btn-outline-secondary" @click="reset(0)">Сбросить настройки</button>
          <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="cancel">Отмена</button>
          <button class="btn btn-sm btn-primary" :disabled="saving || !filters.month" @click="save">
            Сохранить
          </button>
        </template>
      </template>
    </header>
    <div v-if="error" class="alert alert-danger" role="alert">
      {{ error }} <button v-if="!editing" class="btn btn-sm btn-light" @click="init">Повторить</button>
    </div>
    <div v-if="!ready && !error" class="placeholder-glow">
      <div class="placeholder col-12 rounded-3 bg-secondary" style="height: 130px"></div>
    </div>
    <template v-if="ready">
      <div v-if="editing" class="d-flex flex-wrap gap-1 align-items-center mb-3">
        <span class="text-secondary me-1">Компоновки</span>
        <button v-for="(p, i) in presets" :key="p" class="btn btn-sm btn-light border" @click="reset(i)">
          {{ p }}
        </button>
      </div>
      <div v-if="!widgets.length" class="p-5 bg-white border rounded-3 text-center">
        Здесь пока нет виджетов.
        <button
          class="btn btn-link btn-sm"
          @click="open(null)"
        >
          Добавить виджет
        </button>
      </div>
      <div ref="grid" class="grid" :class="{ editing }" :style="{ height: height + 'px' }">
        <section
          v-for="w in widgets"
          :key="w.id"
          class="slotbox"
          :style="position(w)"
          :class="{ moving: drag?.id === w.id }"
        >
          <DashboardWidget :w="w" :reg="reg" :rows="data[w.id]" :caption="caption(w)">
            <template v-if="editing" #handle
              ><button
                class="tool move"
                title="Переместить"
                aria-label="Переместить"
                @pointerdown.prevent="start($event, w, false)"
              >
                <i class="bi bi-grip-vertical"></i></button
            ></template>
            <template v-if="editing">
              <div class="controls">
                <button class="tool" aria-label="Настроить виджет" title="Настроить" @click="open(w)">
                  <i class="bi bi-gear"></i>
                </button>
                <button
                  class="tool"
                  aria-label="Дублировать"
                  title="Дублировать"
                  :disabled="widgets.length >= 60"
                  @click="duplicate(w)"
                >
                  <i class="bi bi-copy"></i>
                </button>
                <button
                  class="tool text-danger"
                  aria-label="Удалить виджет"
                  title="Удалить"
                  @click="remove(w)"
                >
                  <i class="bi bi-x-lg"></i>
                </button>
              </div>
            </template>
          </DashboardWidget>
          <button
            v-if="editing"
            aria-label="Размер"
            title="Изменить размер"
            class="resize tool"
            @pointerdown.prevent="start($event, w, true)"
          >
            <i class="bi bi-arrows-angle-expand"></i>
          </button>
        </section>
      </div>
    </template>
    <WidgetSettings
      v-if="dialog"
      :editing="selected"
      :existing="widgets"
      :agreements="agreements"
      :reg="reg"
      :preview="data.preview"
      @preview="preview = $event"
      @apply="apply"
      @close="close"
    />
  </main>
</template>
<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import api from '../../../api'
import { accessRevision } from '../../../utils/agreementAccess'
import MultiSelect from '../../MultiSelect.vue'
import DashboardWidget from './Dashboard/DashboardWidget.vue'
import WidgetSettings from './Dashboard/WidgetSettings.vue'
import { uid, make, presets, registry, layout, pack, requests, periods } from './Dashboard/widgetRegistry'
const reg = ref({}),
  agreements = ref([]),
  today = ref(''),
  ready = ref(false),
  error = ref(''),
  saving = ref(false)
const widgets = ref([]),
  filters = ref({ ids: [], month: '' }),
  editing = ref(false),
  dialog = ref(false),
  selected = ref(null),
  preview = ref(null),
  data = ref({})
const clone = (v) => JSON.parse(JSON.stringify(v))
let backup,
  loadedMonth,
  initID = 0,
  controller,
  timer
const refreshKey = ref(0),
  cache = new Map()
const dateText = computed(() =>
  today.value
    ? new Date(today.value).toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '',
)
function caption(w) {
  const m = reg.value[w.key]
  const period =
    w.period === 'global'
      ? new Date((filters.value.month || loadedMonth) + '-01').toLocaleDateString('ru-RU', {
          year: 'numeric',
          month: 'long',
        })
      : periods[w.period]
  const when =
    /day|month/.test(m.Groups) ||
    ['ends', 'hired', 'left', 'remaining', 'percentDone', 'unmarked'].includes(w.key)
      ? period
      : 'На текущую дату'
  const ids = w.scope === 'all' ? [] : w.scope === 'pick' ? w.ids : filters.value.ids
  return (
    when +
    (ids.length
      ? ' · ' +
        agreements.value
          .filter((a) => ids.includes(a.ID))
          .map((a) => a.Name)
          .join(', ')
      : '')
  )
}
async function init() {
  const id = ++initID
  ready.value = false
  error.value = ''
  close()
  editing.value = false
  cache.clear()
  data.value = {}
  try {
    const [{ data: c }, { data: s }] = await Promise.all([
      api.get('/dashboard/catalog'),
      api.get('/dashboard/layout'),
    ])
    if (id !== initID) return
    reg.value = registry(c.metrics)
    agreements.value = c.agreements || []
    today.value = c.today
    loadedMonth = c.today.slice(0, 7)
    filters.value = { ids: [], month: loadedMonth, ...s?.Filters }
    if (!filters.value.month) filters.value.month = loadedMonth
    widgets.value =
      s?.Version === 1
        ? clone(s.Widgets)
            .filter((w) => reg.value[w.key])
            .map((w) => ({ ...make(reg.value[w.key]), ...w }))
        : layout(0, reg.value)
    ready.value = true
    refreshKey.value++
  } catch {
    if (id === initID) error.value = 'Не удалось открыть главную страницу.'
  }
}
onMounted(init)
watch(accessRevision, init)
function refresh() {
  cache.clear()
  refreshKey.value++
}
const keys = computed(() => {
  if (!ready.value) return ''
  const plan = {}
  for (const w of [...widgets.value, ...(preview.value ? [{ ...preview.value, id: 'preview' }] : [])]) {
    plan[w.id] = requests(w, reg.value, filters.value, today.value)
  }
  return JSON.stringify([refreshKey.value, plan])
})
watch(
  keys,
  (raw) => {
    clearTimeout(timer)
    controller?.abort()
    if (!raw) return
    const [, plan] = JSON.parse(raw),
      missing = new Map()
    const render = (finished = false) => {
      const next = {}
      for (const [id, items] of Object.entries(plan)) {
        const rows = items.map(({ query, k, i }) => {
          const key = JSON.stringify(query),
            result = cache.get(key)
          if (!result || result.until < Date.now()) {
            missing.set(key, query)
            return finished ? { k, i, Error: 'Ошибка загрузки' } : null
          }
          return { ...result.row, k, i }
        })
        if (!rows.includes(null)) next[id] = rows
      }
      data.value = next
    }
    render()
    if (!missing.size) return
    const ctrl = (controller = new AbortController())
    timer = setTimeout(
      async () => {
        try {
          const queries = [...missing]
          for (let i = 0; i < queries.length; i += 160) {
            const chunk = queries.slice(i, i + 160)
            const res = await api.post(
              '/dashboard/data',
              chunk.map((t) => t[1]),
              { signal: ctrl.signal },
            )
            if (ctrl.signal.aborted) return
            chunk.forEach(([key], j) => cache.set(key, { row: res.data[j], until: Date.now() + 30000 }))
          }
        } catch {
        } finally {
          if (!ctrl.signal.aborted) render(true)
        }
      },
      dialog.value ? 320 : 70,
    )
  },
  { immediate: true },
)
function begin() {
  backup = clone({ widgets: widgets.value, filters: filters.value })
  editing.value = true
}
function cancel() {
  widgets.value = backup.widgets
  filters.value = backup.filters
  editing.value = false
  error.value = ''
  close()
}
function reset(n) {
  if (confirm('Заменить текущую компоновку на «' + presets[n] + '»?')) {
    widgets.value = layout(n, reg.value)
    filters.value = { month: loadedMonth, ids: [] }
  }
}
async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const payload = {
      Version: 1,
      Widgets: clone(widgets.value),
      Filters: {
        ids: filters.value.ids,
        month: filters.value.month === loadedMonth ? '' : filters.value.month,
      },
    }
    await api.put('/dashboard/layout', payload)
    editing.value = false
  } catch {
    error.value = 'Не удалось сохранить изменения. Повторите попытку.'
  } finally {
    saving.value = false
  }
}
function open(w) {
  if (!editing.value) begin()
  selected.value = w
  dialog.value = true
}
function close() {
  dialog.value = false
  preview.value = null
  selected.value = null
}
function apply(item) {
  const w = clone(item)
  if (selected.value) {
    w.id = selected.value.id
    w.x = selected.value.x
    w.y = selected.value.y
    Object.assign(selected.value, w)
  } else widgets.value.push(w)
  pack(widgets.value)
  close()
}
function duplicate(w) {
  widgets.value.push({ ...clone(w), id: uid(), title: w.title + ' (копия)', y: 10000 })
  pack(widgets.value)
}
function remove(w) {
  widgets.value = pack(widgets.value.filter((i) => i.id !== w.id))
}
function dirty() {
  return (
    editing.value &&
    (dialog.value ||
      JSON.stringify(backup) !== JSON.stringify({ widgets: widgets.value, filters: filters.value }))
  )
}
function guard(e) {
  if (dirty()) {
    e.preventDefault()
    e.returnValue = ''
  }
}
onBeforeRouteLeave(() => !dirty() || confirm('Уйти без сохранения изменений?'))
const grid = ref(null),
  drag = ref(null)
const height = computed(() => Math.max(0, ...widgets.value.map((w) => (w.y + w.h) * 74 - 13)))
function position(w) {
  return {
    left: 'calc(' + (w.x * 100) / 12 + '% + ' + (w.x * 13) / 12 + 'px)',
    top: w.y * 74 + 'px',
    width: 'calc(' + (w.w * 100) / 12 + '% - ' + (13 - (w.w * 13) / 12) + 'px)',
    height: w.h * 74 - 13 + 'px',
    order: w.y * 12 + w.x,
  }
}
function start(e, w, size) {
  if (!editing.value || e.button !== 0 || grid.value.clientWidth < 760) return
  drag.value = {
    ...w,
    size,
    left: e.clientX,
    top: e.clientY,
    scroll: window.scrollY,
    original: clone(widgets.value),
  }
}
function move(e) {
  const d = drag.value
  if (!d || !grid.value) return
  const dx = Math.round(((e.clientX - d.left) * 12) / (grid.value.clientWidth + 13)),
    dy = Math.round((e.clientY - d.top + window.scrollY - d.scroll) / 74)
  const all = clone(d.original),
    w = all.find((v) => v.id === d.id)
  if (d.size) {
    w.w = Math.min(12 - w.x, d.w + dx)
    w.h = d.h + dy
  } else {
    w.x = d.x + dx
    w.y = Math.min(80, d.y + dy)
  }
  widgets.value = pack(all, w)
}
function stop() {
  if (drag.value) {
    drag.value = null
    pack(widgets.value)
  }
}
const listeners = { pointermove: move, pointerup: stop, pointercancel: stop, beforeunload: guard }
onMounted(() => Object.entries(listeners).forEach(([k, v]) => window.addEventListener(k, v)))
onUnmounted(() => {
  initID++
  controller?.abort()
  clearTimeout(timer)
  Object.entries(listeners).forEach(([k, v]) => window.removeEventListener(k, v))
})
</script>
<style scoped>
.board {
  background: #f5f7fa;
  padding: 14px;
  min-height: calc(100vh - 40px);
  font-size: 13px;
  border-radius: 12px;
  container: board / inline-size;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
h1 {
  font-size: 22px;
  font-weight: 600;
  margin: 0 0 2px;
}
.toolbar small {
  font-size: 12px;
}
.toolbar input {
  width: 154px;
}
.agreements {
  width: 236px;
  max-width: 100%;
}
.agreements :deep(.form-select) {
  font-size: 13px;
}
.grid {
  position: relative;
}
.slotbox {
  position: absolute;
  transition:
    top 0.17s,
    left 0.17s,
    width 0.17s,
    height 0.17s;
  min-width: 0;
}
.moving {
  z-index: 3;
  transition: none;
  outline: 2px solid #82b5ff;
  border-radius: 12px;
}
.tool {
  background: white;
  border: 0;
  color: #51647b;
  padding: 2px 4px;
  border-radius: 5px;
}
.tool:hover {
  background: #eef5ff;
  color: #0d6efd;
}
.controls {
  display: flex;
  gap: 2px;
}
.move,
.resize {
  touch-action: none;
  cursor: grab;
}
.resize {
  position: absolute;
  right: 4px;
  bottom: 3px;
  cursor: nwse-resize;
  color: #0d6efd;
}
.editing .slotbox {
  outline: 1px dashed #9fb6cf;
  border-radius: 12px;
}
@container board (max-width:759px) {
  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 13px;
    height: auto !important;
  }
  .slotbox {
    position: relative;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
  }
  .slotbox:has(table),
  .slotbox:has(svg) {
    grid-column: 1/-1;
  }
  .move,
  .resize {
    display: none;
  }
}
@container board (max-width:520px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .agreements {
    width: 100%;
    order: 2;
  }
  .toolbar input {
    order: 3;
  }
  .toolbar .me-auto {
    width: 100%;
  }
}
</style>


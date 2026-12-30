<template>
  <div class="tile" :style="{ '--accent': accent }">
    <header class="d-flex align-items-center gap-2">
      <slot name="handle"><i class="bi symbol" :class="'bi-' + w.icon"></i></slot>
      <h2 class="text-truncate flex-grow-1" :title="w.title">{{ w.title }}</h2>
      <slot />
    </header>
    <div v-if="!rows" class="placeholder-glow mt-3">
      <span class="placeholder col-8"></span><span class="placeholder col-5 d-block mt-2"></span>
    </div>
    <div v-else-if="!series.length || series.every((s) => s.Error)" class="empty">
      {{ series[0]?.Error || 'Проверьте фильтры' }}
    </div>
    <div v-else-if="w.key === 'results'" class="scroll">
      <table class="table table-sm align-middle">
        <thead>
          <tr>
            <th>Договор</th>
            <th v-for="s in series" :key="s.k">{{ short[s.k] }}</th>
            <th v-if="diff">Разница</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!names.length">
            <td colspan="8" class="text-secondary">Нет данных за период</td>
          </tr>
          <tr v-for="name in names" :key="name">
            <td>{{ name }}</td>
            <td v-for="s in series" :key="s.k">{{ fmt(point(s, name), s.k) }}</td>
            <td v-if="diff">{{ difference(name) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else-if="w.type === 'number'" class="metric">
      <strong :title="fmt(value)">{{ fmt(value) }}</strong>
      <svg
        v-if="points.length > 1 && ['day', 'week', 'month'].includes(w.group)"
        viewBox="0 0 120 30"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polyline
          :points="line(points, 120, 26)"
          fill="none"
          stroke="var(--accent)"
          stroke-width="1.6"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <small v-if="w.compare && delta != null"
        >{{ delta > 0 ? '↑' : delta < 0 ? '↓' : '=' }} {{ fmt(Math.abs(delta)) }} к прошлому периоду</small
      >
      <small v-else>{{ caption }}</small>
    </div>
    <div v-else-if="!names.length && !compound" class="empty">Нет данных</div>
    <template v-else-if="w.type === 'line'">
      <div class="legend">
        <button v-for="(s, i) in rows" :key="i" :class="{ muted: hidden.includes(i) }" @click="toggle(i)">
          <b :style="{ background: color(i) }"></b>{{ s.i ? 'Прошлый период' : reg[s.k]?.Title }} ·
          {{ fmt(s.Value, s.k) }}
        </button>
      </div>
      <div class="plot" @pointermove="hover" @click="hover" @pointerleave="focus = null">
        <svg viewBox="0 0 500 124" preserveAspectRatio="none">
          <template v-for="(s, i) in rows" :key="i">
            <g v-if="!hidden.includes(i)">
              <polyline
                :points="line(coords(s), 500, 115)"
                fill="none"
                stroke-width="2"
                :stroke-dasharray="s.i ? '4 3' : null"
                :stroke="color(i)"
                vector-effect="non-scaling-stroke"
              />
              <template v-for="(p, j) in coords(s)" :key="j">
                <circle
                  v-if="p && (p.Value < 0 || focus === j || axis.length === 1)"
                  :cx="x(j, axis.length, 500)"
                  :cy="y(p.Value, 115)"
                  r="3"
                  :fill="p.Value < 0 ? '#dc3545' : color(i)"
                />
              </template>
            </g>
          </template>
        </svg>
        <div
          v-if="focus != null"
          class="tip"
          :style="{
            left: focus > axis.length / 2 ? '3%' : 'auto',
            right: focus > axis.length / 2 ? 'auto' : '3%',
          }"
        >
          {{ axis[focus] }}
          <div v-for="(s, i) in rows" :key="i" v-show="!hidden.includes(i)">
            {{ s.i ? 'Прошлый период' : reg[s.k]?.Title }} · {{ fmt(coords(s)[focus]?.Value, s.k) }}
          </div>
        </div>
      </div>
      <div class="d-flex justify-content-between small text-secondary">
        <span>{{ axis[0] }}</span
        >{{ axis.at(-1) }}
      </div>
    </template>
    <div v-else-if="w.type === 'donut'" class="ringarea">
      <div class="ring" :style="{ background: ring }">
        <span>{{ fmt(first.Value) }}</span>
      </div>
      <div class="scroll flex-grow-1">
        <div v-for="(p, i) in points" :key="i" class="d-flex align-items-center gap-2 py-1">
          <b :style="{ background: color(i) }"></b><span class="text-truncate">{{ p.Label }}</span
          ><span class="ms-auto text-nowrap">{{ fmt(p.Value) }}</span>
        </div>
      </div>
    </div>
    <div v-else-if="w.type === 'bar'" class="bars">
      <div v-for="(p, i) in points" :key="i" :title="p.Label + ' · ' + fmt(p.Value)">
        <small>{{ fmt(p.Value) }}</small
        ><span
          :style="{ height: scale(p.Value) * 0.72 + '%', background: p.Value < 0 ? '#dc3545' : accent }"
        ></span
        ><small class="text-truncate">{{ p.Label }}</small>
      </div>
    </div>
    <div v-else-if="w.type === 'table'" class="scroll">
      <table class="table table-sm">
        <thead>
          <tr>
            <th v-for="c in w.columns" :key="c">{{ columns[c] }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(p, i) in points" :key="i">
            <td v-for="c in w.columns" :key="c">
              {{ c === 'label' ? p.Label : c === 'value' ? fmt(p.Value) : p.Count }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="scroll">
      <div v-for="(p, i) in list" :key="i" class="rowitem">
        <div class="d-flex align-items-center gap-2">
          <b :style="{ background: w.key === 'attention' ? '#dc3545' : color(i) }"></b>
          <RouterLink v-if="p.Link" :to="p.Link" class="text-truncate" :title="p.Label">{{
            p.Label
          }}</RouterLink><span v-else class="text-truncate">{{ p.Label }}</span>
          <strong class="ms-auto text-nowrap">{{ fmt(p.Value, p.k) }}</strong>
        </div>
        <div v-if="w.type === 'progress'" class="progress mt-1">
          <div class="progress-bar" :style="{ width: scale(p.Value) + '%', background: color(i) }"></div>
        </div>
      </div>
      <div v-if="!list.length" class="empty">Нет данных</div>
    </div>
    <small v-if="series.some((s) => s.Error) && series.some((s) => !s.Error)" class="text-secondary"
      >Часть данных недоступна</small
    >
  </div>
</template>
<script setup>
import { computed, ref } from 'vue'
import { colors } from './widgetRegistry'
const props = defineProps(['w', 'rows', 'reg', 'caption'])
const short = { people: 'Люди', hours: 'Часы', acts: 'Выполнение', expense: 'Расходы' }
const columns = { label: 'Группа', value: 'Значение', count: 'Записей' }
const focus = ref(null),
  hidden = ref([])
const series = computed(() => props.rows?.filter((s) => !s.i) || [])
const compound = computed(() => props.reg[props.w.key]?.parts && props.w.key !== 'costs')
const first = computed(() => series.value[0] || {})
const previous = computed(() => props.rows?.find((s) => s.i)?.Value)
const delta = computed(() =>
  previous.value == null || first.value.Value == null ? null : first.value.Value - previous.value,
)
const value = computed(() =>
  props.w.op === 'diff'
    ? delta.value
    : props.w.op === 'percent'
      ? previous.value && delta.value != null
        ? (100 * delta.value) / Math.abs(previous.value)
        : null
      : first.value.Value,
)
const accent = computed(
  () =>
    props.w.rules.find(
      (r) =>
        value.value != null &&
        (r.min === '' || value.value >= r.min) &&
        (r.max === '' || value.value <= r.max),
    )?.color || props.w.color,
)
function fmt(n, k) {
  if (n == null) return '—'
  const w = props.w
  const unit = k && compound.value ? props.reg[k]?.Unit : w.op === 'percent' ? '%' : w.unit
  return n.toLocaleString('ru-RU', { maximumFractionDigits: w.precision }) + (unit ? ' ' + unit : '')
}
const color = (i) => (i ? colors[(colors.indexOf(accent.value) + i) % colors.length] : accent.value)
const names = computed(() =>
  [...new Set(series.value.flatMap((s) => (s.Points || []).map((p) => p.Label)))].sort(),
)
const axis = computed(() => (props.w.compare ? first.value.Points?.map((p) => p.Label) || [] : names.value))
const maps = computed(
  () => new Map((props.rows || []).map((s) => [s, new Map(s.Points?.map((p) => [p.Label, p]))])),
)
const point = (s, label) => maps.value.get(s)?.get(label)?.Value
const diff = computed(() => ['acts', 'expense'].every((k) => series.value.some((s) => s.k === k)))
function difference(label) {
  const [a, e] = ['acts', 'expense'].map((k) =>
    point(
      series.value.find((s) => s.k === k),
      label,
    ),
  )
  return a == null || e == null ? '—' : fmt(a - e, 'acts')
}
const points = computed(() => {
  const a = [...(first.value.Points || [])]
  if (props.w.sort !== 'label') a.sort((x, y) => (x.Value - y.Value) * (props.w.sort === 'asc' ? 1 : -1))
  return ['list', 'table'].includes(props.w.type) ? a.slice(0, props.w.limit) : a
})
const list = computed(() =>
  compound.value
    ? series.value
        .filter((s) => props.w.key !== 'attention' || s.Value)
        .map((s) => ({
          k: s.k,
          Label: props.reg[s.k]?.Title + (s.k === 'gap' && s.Points?.length ? ' · ' + s.Points[0].Label : ''),
          Value: s.Value,
          Link: s.Points?.[0]?.Link,
        }))
    : points.value,
)
const bounds = computed(() => {
  const nums = props.rows?.flatMap((s) => (s.Points || []).map((p) => p.Value)) || []
  return nums.reduce(([a, b], n) => [Math.min(a, n), Math.max(b, n)], [0, 0])
})
const ceiling = computed(() => list.value.reduce((n, p) => Math.max(n, Math.abs(p.Value || 0)), 1))
function scale(v) {
  return (100 * Math.abs(v || 0)) / ceiling.value
}
const ring = computed(() => {
  let pos = 0
  const total = points.value.reduce((n, p) => n + Math.abs(p.Value), 0)
  if (!total) return '#edf2f7'
  return (
    'conic-gradient(' +
    points.value
      .map((p, i) => {
        const a = pos
        pos += (100 * Math.abs(p.Value)) / total
        return color(i) + ' ' + a + '% ' + pos + '%'
      })
      .join(',') +
    ')'
  )
})
const x = (i, n, width) => (n === 1 ? width / 2 : (i * width) / (n - 1))
const y = (v, h) => 4 + (h * (bounds.value[1] - v)) / (bounds.value[1] - bounds.value[0] || 1)
function coords(s) {
  return props.w.compare ? s.Points || [] : axis.value.map((label) => maps.value.get(s)?.get(label))
}
function line(data, width, h) {
  return data.map((p, i) => (p ? x(i, data.length, width) + ',' + y(p.Value, h) : '')).join(' ')
}
function hover(e) {
  const r = e.currentTarget.getBoundingClientRect()
  focus.value = Math.round(((e.clientX - r.left) / r.width) * (axis.value.length - 1))
}
function toggle(i) {
  hidden.value = hidden.value.includes(i) ? hidden.value.filter((v) => v !== i) : [...hidden.value, i]
}
</script>
<style scoped>
.tile {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  font-size: 13px;
  overflow: hidden;
  color: #202b3c;
  container-type: inline-size;
}
.symbol {
  width: 26px;
  height: 26px;
  text-align: center;
  line-height: 26px;
  border-radius: 7px;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, white);
}
h2 {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
}
.scroll {
  overflow: auto;
  scrollbar-width: thin;
  min-height: 0;
}
.empty {
  margin: auto;
  color: #68788d;
  font-size: 12px;
}
.metric {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
  min-height: 0;
}
.metric strong {
  font-size: clamp(17px, 8.5cqw, 26px);
  font-weight: 600;
  color: var(--accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metric small {
  color: #65758a;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metric svg {
  position: absolute;
  width: 26%;
  height: 28px;
  right: 0;
  bottom: 0;
  opacity: 0.55;
}
@container (max-width:250px) {
  .metric svg {
    display: none;
  }
}
table {
  font-size: 12px;
  margin: 0;
}
td,
th {
  text-align: right;
  white-space: nowrap;
  padding: 9px 7px;
  border-color: #edf1f5;
}
td:first-child,
th:first-child {
  text-align: left;
}
th {
  position: sticky;
  top: 0;
  background: #f6f8fb;
  color: #58677a;
  font-weight: 600;
}
.rowitem {
  padding: 7px 0;
  border-bottom: 1px solid #f0f3f7;
}
.rowitem a {
  color: inherit;
  text-decoration: none;
}
.rowitem a:hover {
  color: #0d6efd;
  text-decoration: underline;
}
.progress {
  height: 6px;
}
b {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.legend {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  max-height: 40%;
  overflow: auto;
}
.legend button {
  font-size: 11px;
  background: none;
  border: 0;
  padding: 0 6px 0 0;
  color: #52637a;
}
.legend b {
  margin-right: 5px;
}
.muted {
  opacity: 0.4;
  text-decoration: line-through;
}
.plot {
  flex: 1;
  min-height: 0;
  position: relative;
  background: repeating-linear-gradient(#edf2f7 0 1px, transparent 1px 25%);
  border-bottom: 1px solid #edf2f7;
}
.plot svg {
  width: 100%;
  height: 100%;
  position: absolute;
  overflow: visible;
}
.tip {
  pointer-events: none;
  position: absolute;
  top: 4px;
  padding: 8px;
  background: #1e293bee;
  color: white;
  font-size: 11px;
  border-radius: 7px;
}
.ringarea {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 0;
  flex: 1;
}
.ringarea .scroll {
  max-height: 100%;
  min-width: 0;
  font-size: 12px;
}
.ring {
  width: min(42%, 165px);
  aspect-ratio: 1;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
}
.ring span {
  background: white;
  border-radius: 50%;
  width: 77%;
  aspect-ratio: 1;
  display: grid;
  place-content: center;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
  padding: 8px;
}
.bars {
  display: flex;
  flex: 1;
  overflow: auto;
  gap: 10px;
}
.bars > div {
  flex: 1;
  min-width: 62px;
  display: flex;
  align-items: center;
  justify-content: end;
  flex-direction: column;
}
.bars span {
  width: 70%;
  border-radius: 4px 4px 0 0;
}
.bars small {
  max-width: 100%;
}
</style>

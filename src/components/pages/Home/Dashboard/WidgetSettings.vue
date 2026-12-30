<template>
  <WorkOrderDialog
    wide
    :title="draft ? (editing ? 'Настроить виджет' : 'Создать виджет') : 'Добавить виджет'"
    icon="bi-grid"
    @close="$emit('close')"
  >
    <template v-if="!draft">
      <div class="d-flex gap-2 mb-3 flex-wrap">
        <input
          class="form-control form-control-sm flex-grow-1 w-auto"
          v-model="search"
          placeholder="Поиск виджета"
          aria-label="Поиск виджета"
        />
        <button class="btn btn-primary btn-sm" @click="custom">Создать свой виджет</button>
      </div>
      <div class="catalog">
        <nav class="nav nav-pills flex-column">
          <button
            v-for="c in categories"
            :key="c"
            class="nav-link text-start"
            :class="{ active: c === section }"
            @click="section = c"
          >
            {{ c }}
          </button>
        </nav>
        <div class="cards">
          <article
            class="border rounded-3 p-3 d-flex flex-column gap-2"
            v-for="m in matches"
            :key="m.template?.id || m.Key"
          >
            <strong
              ><i class="bi me-2 text-primary" :class="'bi-' + (m.icon || make(m).icon)"></i
              >{{ m.Title }}</strong
            >
            <small class="text-secondary"
              >{{ m.Source }} ·
              {{ m.parts ? m.parts.map((k) => reg[k].Title).join(', ') : description(m) }}</small
            >
            <div class="sample mt-auto" aria-hidden="true">
              <i v-if="m.view === 'donut'" class="bi bi-pie-chart fs-3"></i>
              <span v-else-if="m.view === 'list' || m.view === 'table'" class="bi bi-list-ul fs-3"></span>
              <svg v-else width="84" height="28">
                <path
                  d="M1 22 L13 16 22 17 36 7 47 12 61 9 70 11 83 3"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                />
              </svg>
              {{ views[m.view || 'number'] }}
            </div>
            <button class="btn btn-sm btn-outline-primary" @click="choose(m)">Добавить</button>
          </article>
          <p v-if="!matches.length" class="text-secondary">Ничего не найдено</p>
        </div>
      </div>
    </template>
    <div v-else class="editor">
      <div class="fields">
        <label class="full">Наименование<input v-model.trim="draft.title" maxlength="90" /></label>
        <template v-if="!metric.parts">
          <label
            >Источник<select
              :value="metric.Source"
              @change="choose(base.find((m) => m.Source === $event.target.value))"
            >
              <option v-for="c in sources" :key="c">{{ c }}</option>
            </select></label
          >
          <label
            >Показатель<select :value="draft.key" @change="choose(reg[$event.target.value])">
              <option v-for="m in base.filter((m) => m.Source === metric.Source)" :key="m.Key" :value="m.Key">
                {{ m.Title }}
              </option>
            </select></label
          >
          <label
            >Вид<select v-model="draft.type">
              <option v-for="(v, k) in views" :key="k" :value="k">{{ v }}</option>
            </select></label
          >
          <label
            >Расчёт<select v-model="draft.op" @change="changeOp">
              <option v-for="k in operations" :key="k" :value="k">{{ ops[k] }}</option>
            </select></label
          >
        </template>
        <label v-if="(!metric.parts || draft.key === 'costs') && draft.type !== 'list'"
          >Группировка<select v-model="draft.group">
            <option v-for="k in metric.Groups.split(' ').filter(Boolean)" :key="k" :value="k">
              {{ groups[k] }}
            </option>
          </select></label
        >
        <label v-if="metric.Section !== 'tasks' && !fixed"
          >Договор<select v-model="draft.scope">
            <option value="global">Общий фильтр</option>
            <option value="all">Все доступные</option>
            <option value="pick">Выбрать договоры</option>
          </select></label
        >
        <div v-if="draft.scope === 'pick'" class="full">
          Договоры<MultiSelect
            v-model="draft.ids"
            :options="agreements"
            label-key="Name"
            placeholder="Выберите договоры"
            portal
          />
        </div>
        <label v-if="timed"
          >Период<select v-model="draft.period">
            <option v-for="(v, k) in periods" :key="k" :value="k">{{ v }}</option>
          </select></label
        >
        <small v-else class="text-secondary align-self-center">Текущее состояние</small>
        <template v-if="draft.period === 'custom'"
          ><label>С<input type="date" v-model="draft.from" /></label
          ><label>По<input type="date" v-model="draft.to" /></label
        ></template>
        <label
          >Ширина<select v-model.number="draft.w">
            <option v-for="n in 12" :key="n" :disabled="n < bounds[0]" :value="n">{{ n }} / 12</option>
          </select></label
        >
        <label
          >Высота<select v-model.number="draft.h">
            <option v-for="n in bounds[3]" :key="n" :disabled="n < bounds[1]" :value="n">{{ n }} ряд.</option>
          </select></label
        >
        <label>Единица<input v-model="draft.unit" maxlength="15" /></label>
        <label
          >Знаков после запятой<select v-model.number="draft.precision">
            <option v-for="n in 5" :key="n" :value="n - 1">{{ n - 1 }}</option>
          </select></label
        >
        <div class="full">
          Цвет
          <div class="d-flex gap-2 pt-1">
            <button
              v-for="c in colors"
              :key="c"
              class="swatch"
              :style="{ background: c }"
              :aria-label="c"
              @click="draft.color = c"
            >
              <i v-if="draft.color === c" class="bi bi-check-lg"></i>
            </button>
          </div>
        </div>
        <div class="full">
          Значок
          <div class="d-flex flex-wrap gap-1">
            <button
              class="btn btn-sm"
              v-for="v in icons"
              :key="v"
              :class="draft.icon === v ? 'btn-primary' : 'btn-light'"
              :aria-label="v"
              @click="draft.icon = v"
            >
              <i class="bi" :class="'bi-' + v"></i>
            </button>
          </div>
        </div>
        <label v-if="timed && !metric.parts && ['number', 'line'].includes(draft.type)" class="full"
          ><input type="checkbox" v-model="draft.compare" /> Сравнить с прошлым периодом</label
        >
        <div v-if="metric.parts && !['cash', 'costs'].includes(draft.key)" class="full">
          Показатели
          <label class="d-block" v-for="k in metric.parts" :key="k"
            ><input type="checkbox" v-model="draft.parts" :value="k" /> {{ reg[k].Title }}</label
          >
        </div>
        <div v-if="!metric.parts && draft.type === 'line'" class="full">
          Дополнительные линии<MultiSelect
            portal
            :options="
              base.filter(
                (m) =>
                  m.Key !== draft.key && m.Unit === metric.Unit && m.Groups.split(' ').includes(draft.group),
              )
            "
            value-key="Key"
            label-key="Title"
            v-model="draft.extra"
          />
        </div>
        <template v-if="!metric.parts && ['table', 'list'].includes(draft.type)">
          <label
            >Сортировка<select v-model="draft.sort">
              <option value="label">По названию</option>
              <option value="asc">По возрастанию</option>
              <option value="desc">По убыванию</option>
            </select></label
          >
          <label>Строк<input type="number" min="1" max="200" v-model.number="draft.limit" /></label>
          <div v-if="draft.type === 'table'" class="full d-flex gap-2">
            <label v-for="(v, k) in { label: 'Группа', value: 'Значение', count: 'Записей' }" :key="k"
              ><input type="checkbox" :value="k" v-model="draft.columns" /> {{ v }}</label
            >
          </div>
        </template>
        <div v-if="draft.type === 'number'" class="full">
          <button
            class="btn btn-sm btn-outline-primary"
            @click="draft.rules.push({ min: '', max: '', color: colors[3] })"
          >
            + Условие подсветки
          </button>
          <div v-for="(r, i) in draft.rules" :key="i" class="d-flex align-items-center gap-2 mt-2">
            <input
              type="number"
              class="form-control form-control-sm"
              placeholder="От"
              aria-label="От"
              v-model.number="r.min"
            /><input
              class="form-control form-control-sm"
              type="number"
              placeholder="До"
              aria-label="До"
              v-model.number="r.max"
            /><input type="color" aria-label="Цвет" v-model="r.color" /><button
              class="btn btn-sm text-danger"
              aria-label="Удалить условие"
              @click="draft.rules.splice(i, 1)"
            >
              ×
            </button>
          </div>
        </div>
      </div>
      <aside>
        <div class="text-secondary mb-2">Предпросмотр</div>
        <div :style="{ height: Math.min(draft.h * 72, 460) + 'px' }">
          <DashboardWidget :w="draft" :rows="preview" :reg="reg" :caption="description(metric)" />
        </div>
        <small class="text-secondary d-block mt-2">{{ description(metric) }}</small>
      </aside>
    </div>
    <template #footer>
      <button v-if="draft && !editing" class="btn btn-sm btn-link me-auto" @click="draft = null">
        К каталогу
      </button>
      <button class="btn btn-sm btn-outline-secondary" @click="$emit('close')">Отмена</button>
      <button v-if="draft" class="btn btn-sm btn-primary" :disabled="!valid" @click="$emit('apply', draft)">
        {{ editing ? 'Применить' : 'Добавить виджет' }}
      </button>
    </template>
  </WorkOrderDialog>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import MultiSelect from '../../../MultiSelect.vue'
import WorkOrderDialog from '../../Agreement/WorkOrderDialog.vue'
import DashboardWidget from './DashboardWidget.vue'
import { make, views, periods, groups, ops, colors, icons, limits } from './widgetRegistry'
const props = defineProps(['editing', 'reg', 'agreements', 'preview', 'existing'])
const emit = defineEmits(['apply', 'close', 'preview'])
const search = ref(''),
  section = ref('Все виджеты'),
  draft = ref(props.editing ? JSON.parse(JSON.stringify(props.editing)) : null)
const base = computed(() => Object.values(props.reg).filter((m) => !m.parts))
const sources = computed(() => [...new Set(base.value.map((m) => m.Source))])
const categories = computed(() => ['Все виджеты', ...sources.value, 'Пользовательские'])
const matches = computed(() =>
  (section.value === 'Пользовательские'
    ? props.existing.map((w) => ({ ...props.reg[w.key], Title: w.title, template: w }))
    : Object.values(props.reg)
  ).filter(
    (m) =>
      (section.value === 'Все виджеты' || m.template || m.Source === section.value) &&
      m.Title.toLowerCase().includes(search.value.toLowerCase()),
  ),
)
const metric = computed(() => props.reg[draft.value?.key])
const bounds = computed(() => limits(draft.value.type))
const fixed = computed(() => ['cash', 'forecast', 'balance', 'gap'].includes(draft.value.key))
const timed = computed(
  () =>
    /day|month/.test(metric.value.Groups) ||
    ['ends', 'hired', 'left', 'percentDone', 'remaining', 'unmarked'].includes(metric.value.Key),
)
const operations = computed(() =>
  Object.keys(ops).filter(
    (k) =>
      k === 'sum' ||
      (!fixed.value &&
        (k === 'unique'
          ? ['people', 'hours', 'days', 'working', 'staff'].includes(metric.value.Key)
          : ['percent', 'diff'].includes(k)
            ? timed.value && draft.value.type === 'number'
            : metric.value.Key !== 'people')),
  ),
)
const valid = computed(
  () =>
    draft.value.rules.every((r) => r.min === '' || r.max === '' || r.min <= r.max) &&
    draft.value.title &&
    (draft.value.scope !== 'pick' || draft.value.ids.length) &&
    (draft.value.period !== 'custom' ||
      (draft.value.from && draft.value.to && draft.value.from <= draft.value.to)) &&
    (!metric.value.parts || draft.value.parts.length) &&
    draft.value.columns.length &&
    draft.value.limit >= 1 &&
    draft.value.limit <= 200,
)
function description(m) {
  return m.Groups.includes('month') && !m.Groups.includes('day')
    ? 'По расчётным месяцам'
    : m.Groups.includes('day')
      ? 'За выбранный период'
      : m.Title + ' · текущее состояние'
}
function choose(m) {
  const w = make(m)
  w.extra = []
  if (draft.value) {
    const prev = draft.value
    if (prev.title !== metric.value.Title) w.title = prev.title
    w.w = prev.w
    w.h = prev.h
    w.color = prev.color
    if (!['balance', 'forecast', 'gap'].includes(m.Key) && m.Section !== 'tasks') {
      w.scope = prev.scope
      w.ids = prev.ids
    }
  }
  draft.value = m.template ? { ...JSON.parse(JSON.stringify(m.template)), id: w.id, y: 10000 } : w
}
function custom() {
  choose(base.value.find((m) => m.Key === 'expense') || base.value[0])
}
function changeOp() {
  const w = draft.value
  w.unit = w.op === 'percent' ? '%' : ['unique', 'count'].includes(w.op) ? '' : metric.value.Unit
}
watch(
  () => draft.value?.type,
  () => {
    const w = draft.value
    if (!w) return
    const [x, y, , h] = limits(w.type)
    w.w = Math.max(w.w, x)
    w.h = Math.min(h, Math.max(w.h, y))
    if (w.type !== 'line') w.extra = []
    if (!operations.value.includes(w.op)) {
      w.op = 'sum'
      changeOp()
    }
    if (!['number', 'line'].includes(w.type)) w.compare = false
  },
)
watch(draft, (v) => emit('preview', v), { deep: true, immediate: true })
</script>
<style scoped>
.catalog,
.editor {
  display: grid;
  grid-template-columns: 190px 1fr;
  gap: 16px;
  font-size: 13px;
}
.catalog nav {
  background: #f5f7fa;
  padding: 6px;
  border-radius: 10px;
  align-self: start;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  max-height: 62vh;
  overflow: auto;
  align-content: start;
}
.sample {
  background: #f5f8fe;
  color: #3672cb;
  padding: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-radius: 8px;
}
.editor {
  grid-template-columns: 1fr 1fr;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.full {
  grid-column: 1/-1;
}
.fields label > input:not([type='checkbox']),
.fields select {
  display: block;
  width: 100%;
  padding: 6px 9px;
  margin-top: 4px;
  border: 1px solid #dce3ec;
  border-radius: 6px;
  background: white;
  height: 34px;
}
.fields input[type='checkbox'] {
  vertical-align: middle;
  accent-color: #0d6efd;
}
.swatch {
  width: 26px;
  height: 26px;
  color: white;
  border: 0;
  border-radius: 50%;
}
aside {
  min-width: 0;
  background: #f5f7fa;
  border-radius: 10px;
  padding: 16px;
  align-self: start;
  position: sticky;
  top: 0;
}
@media (max-width: 780px) {
  .catalog,
  .editor {
    grid-template-columns: minmax(0, 1fr);
  }
  .catalog nav {
    flex-direction: row !important;
  }
  .catalog button {
    padding: 5px 8px;
  }
  aside {
    position: static;
  }
}
</style>

export const colors = ['#0d6efd', '#198754', '#e37813', '#dc3545', '#7953cd', '#334155', '#d6a100']
export const icons = [
  'graph-up',
  'people',
  'wallet2',
  'file-earmark-text',
  'clock',
  'box-seam',
  'cart3',
  'bell',
  'list-check',
  'calendar3',
  'cash-stack',
  'building',
  'bar-chart',
  'pie-chart',
  'tools',
]
export const views = {
  number: 'Число',
  line: 'Линии',
  bar: 'Столбцы',
  donut: 'Кольцо',
  table: 'Таблица',
  list: 'Список',
  progress: 'Прогресс',
}
export const groups = {
  day: 'Дни',
  week: 'Недели',
  month: 'Месяцы',
  agreement: 'Договоры',
  employee: 'Сотрудники',
  category: 'Категории',
  shop: 'Цеха',
  shift: 'Смены',
  account: 'Источник оплаты',
  list: 'Записи',
}
export const ops = {
  sum: 'Сумма',
  count: 'Число записей',
  unique: 'Уникальные сотрудники',
  avg: 'Среднее',
  min: 'Минимум',
  max: 'Максимум',
  percent: 'Изменение, %',
  diff: 'Разница периодов',
}
export const periods = {
  global: 'Месяц главной',
  today: 'Сегодня',
  yesterday: 'Вчера',
  week: 'Текущая неделя',
  month: 'Текущий месяц',
  prev: 'Прошлый месяц',
  quarter: 'Текущий квартал',
  year: 'Текущий год',
  last7: 'Последние 7 дней',
  last30: 'Последние 30 дней',
  last12: 'Последние 12 месяцев',
  custom: 'Свой период',
}
export const presets = [
  'Объекты и сроки',
  'Финансы и платежи',
  'Производство',
  'Кадры',
  'Снабжение',
  'Пустой дашборд',
]
export const special = {
  results: ['Результаты по договорам', 'Договоры', 'table', 'people hours acts expense', 'building'],
  attention: [
    'Требует внимания',
    'Документы',
    'list',
    'gap overdue expired late checks stale staleActs unallocated noRate',
    'bell',
  ],
  production: [
    'Производственные часы',
    'Производство',
    'progress',
    'hours book allocated statement actHours',
    'clock',
  ],
  cash: ['Финансовый прогноз', 'Платёжный календарь', 'line', 'forecast income out', 'calendar3'],
  costs: ['Структура расходов', 'Финансы', 'donut', 'expense', 'pie-chart'],
  trends: ['Динамика финансов', 'Финансы', 'line', 'acts expense', 'graph-up'],
  team: ['Сотрудники', 'Сотрудники', 'list', 'working hired left official engineers', 'people'],
  supply: ['Закупки и МТР', 'Закупки', 'list', 'orders partial late tools ppe', 'box-seam'],
  docs: ['Документы', 'Документы', 'list', 'expired expiring stale noAct noTransfer', 'file-earmark-text'],
}
export function registry(metrics) {
  const all = { ...metrics }
  for (const [Key, [Title, Source, view, keys, icon]] of Object.entries(special)) {
    const parts = keys.split(' ').filter((k) => metrics[k])
    if (parts.length && (Key !== 'cash' || metrics.forecast))
      all[Key] = {
        Key,
        Title,
        Source,
        view,
        parts,
        icon,
        Groups: Key === 'costs' ? 'category agreement account' : Key === 'results' ? 'agreement' : 'month',
        Unit: metrics[parts[0]].Unit,
      }
  }
  return all
}
export const uid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random()
export function make(m, w, h) {
  const type = m.view || 'number'
  const g = m.Groups.split(' ').filter(Boolean)
  const key = m.Key
  return {
    id: uid(),
    key,
    title: m.Title,
    type,
    w: w || (type === 'number' ? 3 : 6),
    h: h || (type === 'number' ? 2 : 4),
    x: 0,
    y: 10000,
    group: g.includes('day') ? 'day' : g.includes('month') ? 'month' : g[0] || 'list',
    op: key === 'people' ? 'unique' : 'sum',
    icon:
      m.icon ||
      {
        Сотрудники: 'people',
        Договоры: 'building',
        Табель: 'clock',
        Финансы: 'wallet2',
        Документы: 'file-earmark-text',
        Закупки: 'cart3',
        МТР: 'tools',
        Задачи: 'list-check',
      }[m.Source] ||
      'graph-up',
    color: colors[{ attention: 2, expense: 2, acts: 1, people: 1, production: 4, docs: 4 }[key] || 0],
    unit: m.Unit,
    precision: m.Unit === '₽' || m.Unit === 'ч' ? 2 : 0,
    scope: ['balance', 'forecast', 'cash', 'gap'].includes(key) ? 'all' : 'global',
    ids: [],
    period: ['people', 'unmarked'].includes(key) ? 'today' : 'global',
    compare: false,
    rules: [],
    extra: [],
    parts: m.parts || [],
    columns: ['label', 'value'],
    sort: 'label',
    limit: 12,
  }
}
export function layout(n, reg) {
  const plans = [
    'active:3 people:3 acts:3 expense:3 results:8 attention:4 cash:8 production:4 trends:8 costs:4 team:4 supply:4 docs:4',
    'balance:3 income:3 out:3 expense:3 cash:8 costs:4 trends:8 attention:4 results:12',
    'hours:3 book:3 allocated:3 excess:3 production:6 docs:6 results:12',
    'staff:3 working:3 hired:3 left:3 team:6 docs:6 sick:4 absent:4 noRate:4',
    'orders:3 cost:3 received:3 partial:3 supply:6 attention:6 tools:4 stock:4 ppe:4',
    '',
  ]
  const plan = plans[n].replace('expense:3 results', reg.outside ? 'outside:3 results' : 'expense:3 results')
  const tiles = plan.split(' ').flatMap((s) => {
    const [key, w] = s.split(':')
    return reg[key] ? [make(reg[key], +w)] : []
  })
  if (n === 0 && !tiles.length && reg.mine) tiles.push(make(reg.mine, 4))
  for (const w of tiles) {
    if (w.key === 'trends') w.period = 'last12'
    if (w.key === 'acts') w.title = 'По актам'
    if (w.key === 'active') w.title = 'Договоры'
  }
  return pack(tiles)
}
export function limits(type) {
  return type === 'number'
    ? [2, 2, 12, 5]
    : ['table', 'line'].includes(type)
      ? [4, 3, 12, 12]
      : [3, 3, 12, 10]
}
export function pack(items, priority) {
  const grid = []
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x)
  if (priority) sorted.unshift(...sorted.splice(sorted.indexOf(priority), 1))
  for (const item of sorted) {
    const [mw, mh, W, H] = limits(item.type)
    item.w = Math.max(mw, Math.min(W, item.w))
    item.h = Math.max(mh, Math.min(H, item.h))
    let x = 0,
      y = 0
    function fits() {
      for (let i = y; i < y + item.h; i++) if ((grid[i] || 0) & (((1 << item.w) - 1) << x)) return false
      return true
    }
    if (item === priority) {
      x = Math.max(0, Math.min(12 - item.w, item.x))
      y = Math.max(0, item.y)
    } else
      while (!fits()) {
        if (++x + item.w > 12) {
          x = 0
          y++
        }
      }
    for (let i = y; i < y + item.h; i++) grid[i] = (grid[i] || 0) | (((1 << item.w) - 1) << x)
    item.x = x
    item.y = y
  }
  return items
}
const iso = (d) => d.toISOString().slice(0, 10)
const shift = (day, n) => iso(new Date(Date.parse(day) + n * 86400000))
function month(day, n) {
  const d = new Date(day)
  d.setUTCMonth(d.getUTCMonth() + n, 1)
  return iso(d)
}
export function range(w, filters, today) {
  const now = today.slice(0, 7) + '-01'
  let a = now,
    n = 1,
    z
  switch (w.period) {
    case 'global':
      a = (filters.month || today.slice(0, 7)) + '-01'
      break
    case 'today':
      a = z = today
      break
    case 'yesterday':
      a = z = shift(today, -1)
      break
    case 'week':
      a = shift(today, -((new Date(today).getUTCDay() + 6) % 7))
      z = shift(a, 6)
      break
    case 'prev':
      a = month(now, -1)
      break
    case 'year':
      a = today.slice(0, 4) + '-01-01'
      n = 12
      break
    case 'quarter':
      a = month(now, -(new Date(now).getUTCMonth() % 3))
      n = 3
      break
    case 'last12':
      a = month(now, -11)
      n = 12
      break
    case 'last7':
    case 'last30':
      a = shift(today, w.period === 'last7' ? -6 : -29)
      z = today
      break
    case 'custom':
      if (!w.from || !w.to || w.from > w.to) return null
      a = w.from
      z = w.to
  }
  const prev = z ? shift(a, -1 - (Date.parse(z) - Date.parse(a)) / 86400000) : month(a, -n)
  return [
    [a, z || shift(month(a, n), -1)],
    [prev, shift(a, -1)],
  ]
}
export function requests(w, reg, filters, today) {
  const m = reg[w.key],
    ranges = range(w, filters, today)
  if (!m || !ranges || (w.scope === 'pick' && !w.ids.length)) return []
  const keys = m.parts
    ? w.parts.filter((k) => m.parts.includes(k))
    : [
        w.key,
        ...(w.type === 'line' ? w.extra || [] : []).filter(
          (k) => reg[k] && !reg[k].parts && reg[k].Groups.split(' ').includes(w.group),
        ),
      ]
  return keys.flatMap((k) => {
    const metric = reg[k],
      g = metric.Groups.split(' ')
    const group =
      w.type === 'list' && !m.parts
        ? 'list'
        : w.key === 'attention'
          ? 'list'
          : w.key === 'cash'
            ? 'day'
            : g.includes(w.group)
              ? w.group
              : g[0] || 'list'
    const ids =
      w.scope === 'all' || k === 'gap' || metric.Section === 'tasks'
        ? []
        : w.scope === 'pick'
          ? w.ids
          : filters.ids
    return ranges
      .slice(0, w.compare || ['percent', 'diff'].includes(w.op) ? 2 : 1)
      .map(([From, To], i) => ({ k, i, query: { Metric: k, IDs: ids, From, To, Group: group, Op: w.op } }))
  })
}

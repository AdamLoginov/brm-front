<template>
  <div ref="canvas" class="kanban" aria-label="Доска плана" @dragover="scrollAtEdge" @dragleave="leaveBoard">
    <section v-for="column in columns" :key="column.status" class="lane"
      :class="{ target: dragging && target === column.status }"
      @dragover.prevent="overColumn($event, column)" @drop.prevent="drop(column)">
      <header><strong>{{ column.status }}</strong><span>{{ column.cards.length }}</span></header>
      <TransitionGroup name="card" tag="div" class="stack">
        <article v-for="row in column.cards" :key="row.id" :data-card="row.id" class="work-card"
          :class="{ lifted: dragging === row.id, insertion: dragging && before === row.id && target === column.status }"
          :draggable="!disabled" @dragstart="start($event, row)" @dragend="reset">
          <button class="open-card" :disabled="disabled" @click="$emit('edit', row)">
            <strong>{{ row.name }}</strong>
            <small v-if="names.get(row.parent)"><i class="bi bi-folder2"></i> {{ names.get(row.parent) }}</small>
            <small v-if="row.assignee"><i class="bi bi-person"></i> {{ row.assignee }}</small>
            <small v-if="row.start || row.end"><i class="bi bi-calendar3"></i> {{ dates(row) }}</small>
          </button>
          <details class="actions" @keydown.esc="$event.currentTarget.open = false">
            <summary :aria-label="'Меню карточки ' + row.name">⋮</summary>
            <label>Переместить в…
              <select :value="row.status" :disabled="disabled" @change="moveFromMenu($event,row)">
                <option v-for="status in statuses" :key="status">{{ status }}</option>
              </select>
            </label>
          </details>
        </article>
      </TransitionGroup>
      <div v-if="dragging && target === column.status && !before" class="end-marker"></div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
const props = defineProps({ rows: Array, statuses: Array, disabled: Boolean });
const emit = defineEmits(['edit', 'move']);
const names = computed(() => new Map(props.rows.map(r => [r.id, r.name])));
const columns = computed(() => props.statuses.map(status => ({
  status, cards: props.rows.filter(r => !r.stage && r.status === status)
    .sort((a,b) => (a.board_order || Infinity) - (b.board_order || Infinity))
})));
const canvas = ref(null), dragging = ref(''), target = ref(''), before = ref('');
let frame = 0, speed = 0;
function dates(row) {
  const format = d => d.split('-').reverse().join('.');
  return [...new Set([row.start,row.end].filter(Boolean))].map(format).join(' — ');
}
function start(event,row) {
  if (props.disabled) { event.preventDefault(); return; }
  dragging.value = row.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', row.id);
}
function overColumn(event,column) {
  if (!dragging.value) return;
  target.value = column.status;
  const cards = [...event.currentTarget.querySelectorAll('[data-card]')];
  before.value = cards.find(el => {
    const rect = el.getBoundingClientRect();
    return el.dataset.card !== dragging.value && event.clientY < rect.top + rect.height / 2;
  })?.dataset.card || '';
}
function tick() {
  frame = 0;
  if (speed && canvas.value) {
    canvas.value.scrollLeft += speed;
    frame = requestAnimationFrame(tick);
  }
}
function scrollAtEdge(event) {
  if (!dragging.value) return;
  const rect = canvas.value.getBoundingClientRect();
  speed = event.clientX < rect.left + 50 ? -10 : event.clientX > rect.right - 50 ? 10 : 0;
  if (speed && !frame) frame = requestAnimationFrame(tick);
}
function leaveBoard(event) {
  if (!canvas.value.contains(event.relatedTarget)) speed = 0;
}
function reset() {
  dragging.value = target.value = before.value = '';
  speed = 0;
  cancelAnimationFrame(frame);
  frame = 0;
}
function move(id,column,anchor) {
  const ids = column.cards.map(r => r.id).filter(key => key !== id);
  ids.splice(anchor ? ids.indexOf(anchor) : ids.length,0,id);
  emit('move',column.status,ids);
}
function drop(column) {
  if (dragging.value && !props.disabled) move(dragging.value,column,before.value);
  reset();
}
function moveFromMenu(event,row) {
  move(row.id,columns.value.find(c => c.status === event.target.value),'');
  event.target.closest('details').open = false;
}
onBeforeUnmount(reset);
</script>

<style scoped>
.kanban{flex:1;min-height:0;display:flex;align-items:stretch;gap:12px;padding:14px;overflow:auto;background:#f7f9fb}
.lane{flex:1 0 245px;min-width:0;background:#eef2f5;border:1px solid #e1e6eb;border-radius:8px;padding:8px;overflow-y:auto}
.lane.target{background:#e8f2ff;border-color:#85b5e7}
header{display:flex;align-items:center;gap:8px;padding:3px 4px 10px}
header span{background:white;color:#43556a;border-radius:12px;padding:1px 7px;font-size:12px}
.stack{display:grid;gap:7px}
.work-card{position:relative;background:white;border:1px solid #dae1e8;border-radius:6px;box-shadow:0 1px 3px #18354810}
.open-card{display:grid;gap:5px;width:100%;padding:10px 28px 10px 10px;border:0;background:transparent;color:inherit;text-align:left;overflow-wrap:anywhere;cursor:grab}
.open-card small{color:#546478}
.actions{position:absolute;right:4px;top:5px}
summary{list-style:none;padding:0 5px;font-weight:bold;cursor:pointer}
.actions label{position:absolute;z-index:3;top:100%;right:0;background:white;box-shadow:0 3px 14px #23374b30;padding:8px;border-radius:5px;white-space:nowrap}
select{display:block;width:100%}
.lifted{opacity:.6;transform:translateY(-2px);box-shadow:0 4px 10px #263e5633}
.insertion:before,.end-marker{content:'';display:block;height:3px;background:#357bc3;border-radius:2px}
.insertion:before{position:absolute;top:-5px;left:0;right:0}
.end-marker{margin-top:5px}
.card-move{transition:transform .16s ease}
</style>

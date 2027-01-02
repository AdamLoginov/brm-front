<!-- --------- новый код chat: глобальная очередь Bootstrap toast без автоматического закрытия -->
<template>
    <Teleport to="body">
        <div class="toast-container position-fixed bottom-0 end-0 p-3 notification-toasts" aria-live="polite" aria-relevant="additions">
            <TransitionGroup name="notice" :key="state.toastOwner" appear @after-leave="fill">
            <div v-for="item in visible" :key="item.ID" class="toast show" role="status" aria-atomic="true">
                <div class="toast-header" @click="open(item)">
                    <i class="bi bi-bell text-primary me-2" aria-hidden="true"></i>
                    <strong class="me-auto">{{ titles[item.kind] || 'Уведомление' }}</strong>
                    <button type="button" class="btn-close ms-2" aria-label="Скрыть уведомление" @click.stop="dismiss(item.ID)"></button>
                </div>
                <button type="button" class="toast-body notification-toast-open" @click="open(item)">
                    <span class="notification-toast-message">{{ item.task_message }}</span>
                    <span class="notification-toast-meta">{{ item.actor_name }} · {{ dateLabel(item.CreatedAt) }}</span>
                </button>
            </div>
            </TransitionGroup>
            <button v-if="visible.length > 2" type="button" class="btn btn-light btn-sm border shadow-sm w-100 pe-auto" @click="dismissAll">
                Скрыть все уведомления
            </button>
        </div>
    </Teleport>
</template>
<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { notificationsState as state } from '../utils/notifications';
const router = useRouter();
const titles = {assigned:'Вам назначена задача', reopened:'Задача возвращена в работу', completed:'Задача выполнена', updated:'Задача изменена'}; // новый код chat: уведомление о правке
const visible = ref([]);
let seen = new Set();
let mounted = false;
const key = () => 'notification-toast-dismissed:' + state.toastOwner;

// Скрытие всплывающих карточек не меняет статус прочтения.
function remember(items) {
    items.forEach(item => seen.add(String(item.ID)));
    try { localStorage.setItem(key(), JSON.stringify([...seen])); } catch { /* Остаётся память вкладки. */ }
}
function dismissAll() {
    remember(state.toastItems);
    visible.value = [];
}
function claim() {
    if (!mounted || document.hidden || !state.toastOwner) return;
    const limit = Math.max(1, Math.min(5, Math.floor((window.innerHeight - 80) / 180)));
    if (visible.value.length >= limit) return;
    try {
        const saved = JSON.parse(localStorage.getItem(key()) || '[]');
        if (Array.isArray(saved)) saved.forEach(id => seen.add(String(id)));
    } catch { /* При запрете хранения используем память вкладки. */ }
    const next = state.toastItems.filter(item => !item.read_at && !seen.has(String(item.ID)))
        .slice(0, limit - visible.value.length);
    if (!next.length) return;
    remember(next);
    visible.value.push(...next);
}
function fill() {
    if (!mounted || document.hidden || !state.toastOwner) return;
    // Вкладки одного браузера по очереди проверяют уже показанные уведомления.
    if (navigator.locks) navigator.locks.request(key(), claim).catch(claim);
    else claim();
}
watch(() => state.toastOwner, () => {
    seen = new Set();
    visible.value = [];
});
watch(() => state.toastItems, items => {
    const unread = new Set(items.filter(item => !item.read_at).map(item => item.ID));
    const retained = visible.value.filter(item => unread.has(item.ID));
    if (retained.length !== visible.value.length) visible.value = retained;
    else fill();
});
onMounted(() => {
    mounted = true;
    document.addEventListener('visibilitychange', fill);
    window.addEventListener('resize', fill);
    fill();
});
onBeforeUnmount(() => {
    mounted = false;
    document.removeEventListener('visibilitychange', fill);
    window.removeEventListener('resize', fill);
});
function dismiss(id) {
    visible.value = visible.value.filter(item => item.ID !== id);
}
// --------- новый код chat: переход скрывает toast, сохраняя уведомление непрочитанным
const open = item => {
    dismiss(item.ID);
    return router.push({name:'notifications', query:{notification:String(item.ID)}});
};
// --------- конец нового кода chat
const dateLabel = value => new Date(value).toLocaleString('ru-RU', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
</script>
<style scoped>
.notification-toasts { z-index: 1080; max-width: 100vw; max-height: 100dvh; overflow: clip; pointer-events: none; }
@media (prefers-reduced-motion: no-preference) {
    .notice-enter-active { transition: transform .28s ease-out, opacity .22s ease-out; }
    .notice-enter-from { transform: translateY(36px); opacity: 0; }
    .notification-toasts .notice-leave-active { transition: transform .24s ease-in; pointer-events: none; }
    .notice-leave-to { transform: translateX(calc(100% + 2rem)); }
    .notice-move { transition: transform .24s ease; }
}
.notification-toasts .toast { width: 360px; max-width: calc(100vw - 32px); background: var(--bs-body-bg); border-radius: 10px; overflow: hidden; pointer-events: auto; }
.toast-header { background: var(--bs-body-bg); padding: 10px 12px; font-size: 13px; }
.notification-toast-open { display: block; width: 100%; border: 0; text-align: left; background: transparent; color: var(--bs-body-color); font-size: 13px; }
.notification-toast-open:hover { background: var(--bs-tertiary-bg); }
.notification-toast-open:focus-visible { outline: 2px solid var(--bs-primary); outline-offset: -2px; }
.notification-toast-message { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; white-space: pre-wrap; }
.notification-toast-meta { display: block; margin-top: 6px; font-size: 11px; color: var(--bs-secondary-color); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
</style>
<!-- --------- конец нового кода chat -->

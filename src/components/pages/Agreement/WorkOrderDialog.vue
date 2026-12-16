<!-- --------- новый код chat: единая Bootstrap-оболочка окон книги и склада -->
<template>
    <Teleport to="body">
        <div ref="element" class="modal work-order-dialog" :class="[$attrs.class, { 'compact-dialog': compact }]" tabindex="-1" role="dialog" aria-modal="true" :aria-labelledby="titleID">
            <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" :class="{ 'modal-lg': !compact, 'wide-dialog':wide }">
                <div class="modal-content rounded-3">
                    <h2 v-if="headerless" :id="titleID" class="visually-hidden">{{ title }}</h2>
                    <div v-else class="modal-header">
                        <div>
                            <!-- новый код chat: индивидуальная иконка заголовка -->
                            <h2 :id="titleID" class="modal-title fs-6" :class="{ 'd-flex align-items-center gap-2': $slots.icon }">
                                <slot name="icon"><i v-if="icon" :class="['bi',icon,'text-primary','me-2']" aria-hidden="true"></i></slot>{{ title }}
                            </h2>
                            <div v-if="subtitle" class="small text-secondary mt-1">{{ subtitle }}</div>
                        </div>
                        <button type="button" class="btn-close" :disabled="busy" aria-label="Закрыть" @click="$emit('close')"></button>
                    </div>
                    <div class="modal-body" :class="{ 'p-0': headerless }"><slot /></div>
                    <div v-if="$slots.footer" class="modal-footer bg-body-tertiary"><slot name="footer" /></div>
                </div>
            </div>
        </div>
    </Teleport>
</template>
<script setup>
import { ref, useId, onMounted, onBeforeUnmount } from 'vue';
import { Modal } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
defineProps({ title: String, busy: Boolean, compact: Boolean, wide: Boolean, headerless: Boolean, icon: String, subtitle: String }); defineEmits(['close']);
const element = ref(null), titleID = useId(); let modal;
onMounted(() => { modal = new Modal(element.value, { backdrop: 'static', keyboard: false }); modal.show(); });
onBeforeUnmount(() => { modal?.hide(); modal?.dispose(); });
</script>
<style scoped>
/* новый код chat: оформление компактной формы по образцу окон договора */
.modal-dialog.wide-dialog { --bs-modal-width: min(1160px, calc(100vw - 40px)); }
.wide-dialog .modal-header { overflow-wrap:anywhere; }
.wide-dialog .modal-title { font-weight:600; }
.wide-dialog .modal-footer { padding:8px 12px; }
.compact-dialog .modal-dialog { --bs-modal-width: 560px; }
.compact-dialog .modal-content { border-color: var(--bs-border-color); box-shadow: 0 16px 50px #18243429; }
.compact-dialog .modal-title { font-weight: 600; }
.compact-dialog .modal-header, .compact-dialog .modal-body { padding: 16px 20px; }
.compact-dialog .modal-footer { padding: 8px 16px; }
</style>
<style scoped>.work-order-dialog { font-size:13px; } :deep(.form-control), :deep(.form-select), :deep(.btn) { font-size:13px; } :deep(label) { font-weight:500; } :deep(.table) { font-size:13px; }</style>
<!-- --------- конец нового кода chat -->

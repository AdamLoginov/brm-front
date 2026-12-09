<!-- новый код chat: BRM-3, независимый выбор разделов договора -->
<template>
    <section class="agreement-form-card">
        <h2><i class="bi bi-grid" aria-hidden="true"></i>Разделы договора</h2>
        <div class="row g-2 mx-0 p-3 pt-2">
            <label v-for="group in groups" :key="group.bit" class="col-12 col-md-6">
                <span class="d-flex gap-2 h-100 border rounded p-2">
                    <input type="checkbox" class="form-check-input flex-shrink-0" :checked="!(modelValue & group.bit)"
                        @change="$emit('update:modelValue', $event.target.checked ? modelValue & ~group.bit : modelValue | group.bit)">
                    <span><strong class="d-block">{{ group.title }}</strong><small class="text-secondary">{{ group.pages }}</small></span>
                </span>
            </label>
        </div>
    </section>
</template>
<script setup>
defineProps({modelValue:{type:Number,default:0}});
defineEmits(['update:modelValue']);
import { agreementSectionGroups as groups } from './agreementSectionGroups';
</script>
<style scoped>
h2{display:flex;align-items:center;gap:9px;margin:0;padding:14px 18px;font-size:15px;font-weight:600;background:#f8f9fa;border-bottom:1px solid var(--bs-border-color)}
h2 i{color:var(--bs-primary)}
</style>

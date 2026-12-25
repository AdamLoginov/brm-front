<template>
    <MultiSelect :options="choices" :multiple="false" :model-value="[modelValue]" @update:model-value="$emit('update:modelValue',$event[0] || 0)" label-key="title" search-key="title" portal plain-selection searchable placeholder="Без категории" search-placeholder="Поиск категории" />
</template>
<script setup>
import MultiSelect from '../../../MultiSelect.vue'
defineProps({choices:Array,modelValue:Number})
defineEmits(['update:modelValue'])
</script>

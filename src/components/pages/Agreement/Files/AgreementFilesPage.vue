<template>
    <Archive :key="route.params.id" :base="'/agreements/'+route.params.id+'/files'" />
</template>
<script setup>
import {useRoute} from 'vue-router'
import Archive from './Archive.vue'
const route=useRoute()
</script>

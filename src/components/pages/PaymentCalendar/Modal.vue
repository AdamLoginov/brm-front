<script setup>
import {onMounted,ref,onBeforeUnmount} from 'vue'
defineProps({title:String,small:Boolean})
const emit=defineEmits(['close'])
const dialog=ref()
onMounted(()=>dialog.value.showModal())
onBeforeUnmount(()=>dialog.value.close())
</script>
<template>
 <dialog ref="dialog" class="border rounded-3 p-0 shadow" :class="{compact:small}" @cancel.prevent="emit('close')">
  <header class="d-flex align-items-center gap-2 p-3 border-bottom"><h2 class="m-0 fw-semibold">{{title}}</h2><slot name="head"/><button class="btn-close ms-auto" aria-label="Закрыть" @click="emit('close')"></button></header>
  <div class="p-3"><slot/></div>
  <footer class="bg-light border-top d-flex gap-2 justify-content-end p-2"><slot name="footer"><button class="btn btn-sm btn-outline-secondary" @click="emit('close')">Закрыть</button></slot></footer>
 </dialog>
</template>
<style scoped>
dialog{width:min(1060px,96vw);max-height:92dvh;overflow:auto;color:inherit}
dialog::backdrop{background:#11182766}.compact{width:min(650px,96vw)}h2{font-size:17px}
</style>

<template>
    <img v-if="url" :src="url" alt="" @error="url=''">
    <canvas v-else-if="pdf" ref="canvas"></canvas>
    <i v-else :class="['bi','fs-3',icon(file.name)]"></i>
</template>
<script setup>
import {ref,onMounted,onBeforeUnmount} from 'vue'
import {icon,ext} from './archive'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
const props=defineProps({file:File})
const type=ext(props.file.name),valid=props.file.size<=64*1024*1024
const src=valid&&['jpg','jpeg','png','webp'].includes(type)?URL.createObjectURL(props.file):''
const url=ref(src),canvas=ref(),pdf=ref(valid&&type==='pdf')
let task
onMounted(async()=>{
    if(!pdf.value)return
    try{
        const lib=await import('pdfjs-dist')
        lib.GlobalWorkerOptions.workerSrc=worker
        const data=await props.file.arrayBuffer()
        if(!canvas.value)return
        task=lib.getDocument({data,isEvalSupported:false})
        const page=await (await task.promise).getPage(1)
        const box=page.getViewport({scale:1})
        const viewport=page.getViewport({scale:90/Math.max(box.width,box.height)})
        canvas.value.width=viewport.width
        canvas.value.height=viewport.height
        await page.render({canvasContext:canvas.value.getContext('2d'),viewport}).promise
    }catch{pdf.value=false}finally{task?.destroy();task=null}
})
onBeforeUnmount(()=>{if(src)URL.revokeObjectURL(src);task?.destroy();task=null})
</script>
<style scoped>img,canvas,i{width:44px;height:52px;object-fit:contain;flex-shrink:0;text-align:center}</style>

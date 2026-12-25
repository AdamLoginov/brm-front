<template>
<Dialog title="Просмотр документа" wide headerless @close="$emit('close')">
    <div class="viewer d-flex flex-column bg-body-tertiary" :class="{expanded:full}">
        <div class="d-flex flex-wrap align-items-center gap-2 p-2 bg-white border-bottom">
            <button class="btn btn-sm btn-light" :disabled="index===0" aria-label="Предыдущий" @click="index--"><i class="bi bi-chevron-left"></i></button>
            <button class="btn btn-sm btn-light" :disabled="index===rows.length-1" aria-label="Следующий" @click="index++"><i class="bi bi-chevron-right"></i></button>
            <strong class="text-truncate me-auto">{{ row.Name }} · v{{row.Version}}</strong>
            <template v-if="image||type==='pdf'">
                <button class="btn btn-sm btn-light" aria-label="Уменьшить" @click="zoom=Math.max(.25,zoom-.25)">−</button>
                <button class="btn btn-sm btn-light" @click="zoom=1">{{Math.round(zoom*100)}}%</button>
                <button class="btn btn-sm btn-light" aria-label="Увеличить" @click="zoom=Math.min(4,zoom+.25)">+</button>
            </template>
            <button :disabled="!blob" class="btn btn-sm btn-outline-primary" @click="save(blob,row.Original)">Скачать</button>
            <button class="btn btn-sm btn-light" aria-label="Изменить размер окна" @click="full=!full"><i :class="full?'bi bi-fullscreen-exit':'bi bi-fullscreen'"></i></button>
            <button class="btn-close" aria-label="Закрыть" @click="$emit('close')"></button>
        </div>
        <div v-if="error" class="alert alert-danger">{{error}}</div>
        <div v-else-if="!blob" class="m-auto">Загрузка…</div>
        <WordPages v-else-if="type==='docx'" :key="row.ID" :source="blob" read-only/>
        <div v-else-if="image" class="overflow-auto flex-grow-1 pan" @pointerdown="start" @pointermove="move" @lostpointercapture="drag=null">
            <img :src="url" :style="{width:zoom*100+'%'}" draggable="false" :alt="row.Name">
        </div>
        <pre v-else-if="type==='txt'" class="p-3 text-wrap text-break overflow-auto">{{ text }}</pre>
        <div v-else-if="type==='pdf'" class="overflow-auto text-center">
            <canvas ref="canvas" class="bg-white" :style="{width:zoom*100+'%'}"></canvas>
        </div>
        <div v-else class="m-auto text-center p-3 text-break">{{row.Original}} · {{size(row.Size)}}<br>Для просмотра скачайте файл.</div>
        <div v-if="pdf" class="d-flex justify-content-center align-items-center gap-2 p-1">
            <button class="btn btn-sm btn-light" :disabled="page===1" @click="page--">Назад</button>
            {{ page }} / {{pdf.numPages}}
            <button class="btn btn-sm btn-light" :disabled="page===pdf.numPages" @click="page++">Далее</button>
        </div>
    </div>
</Dialog>
</template>
<script setup>
import {computed,ref,shallowRef,watch,onBeforeUnmount,defineAsyncComponent} from 'vue'
import Dialog from '../WorkOrderDialog.vue'
import {ext,size,save,original} from './archive'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
const WordPages=defineAsyncComponent(()=>import('../../WordPages.vue'))
const props=defineProps({base:String,rows:Array,initial:Object})
const emit=defineEmits(['close'])
const index=ref(props.rows.findIndex(r=>r.ID===props.initial.ID)),row=computed(()=>props.rows[index.value])
const type=computed(()=>ext(row.value.Original)),image=computed(()=>['png','jpg','jpeg','webp'].includes(type.value))
const full=ref(false),blob=shallowRef(),url=ref(''),text=ref(''),zoom=ref(1),error=ref(''),pdf=shallowRef(),canvas=ref(),page=ref(1)
let drag
function start(e){const t=e.currentTarget;t.setPointerCapture(e.pointerId);drag=[t.scrollLeft+e.clientX,t.scrollTop+e.clientY]}
function move(e){if(drag)e.currentTarget.scrollTo(drag[0]-e.clientX,drag[1]-e.clientY)}
function keys(e){
    if(e.key==='ArrowRight'&&index.value<props.rows.length-1)index.value++
    if(e.key==='ArrowLeft'&&index.value>0)index.value--
    if(e.key==='Escape')emit('close')
}
window.addEventListener('keydown',keys)
onBeforeUnmount(()=>window.removeEventListener('keydown',keys))
watch(row,async (r,_,cleanup)=>{
    const controller=new AbortController()
    let task,src
    cleanup(()=>{controller.abort();task?.destroy();if(src)URL.revokeObjectURL(src)})
    error.value=text.value=url.value=''
    page.value=zoom.value=1
    pdf.value=blob.value=null
    try{
        const file=await original(props.base,r.ID,r.Version,controller.signal)
        if(controller.signal.aborted)return
        blob.value=file
        if(image.value)url.value=src=URL.createObjectURL(file)
        if(type.value==='txt'){const value=await file.text();if(!controller.signal.aborted)text.value=value}
        if(type.value==='pdf'){
            const lib=await import('pdfjs-dist')
            lib.GlobalWorkerOptions.workerSrc=worker
            const data=await file.arrayBuffer()
            if(controller.signal.aborted)return
            task=lib.getDocument({data,isEvalSupported:false})
            const doc=await task.promise
            if(!controller.signal.aborted)pdf.value=doc
        }
    }catch{if(!controller.signal.aborted)error.value='Не удалось открыть файл.'}
},{immediate:true})
watch([pdf,page],async ([doc,n],_,cleanup)=>{
    if(!doc)return
    let cancelled=false,render
    cleanup(()=>{cancelled=true;render?.cancel()})
    try{
        const p=await doc.getPage(n)
        if(cancelled)return
        const box=p.getViewport({scale:1})
        const viewport=p.getViewport({scale:2200/Math.max(box.width,box.height)})
        canvas.value.width=viewport.width
        canvas.value.height=viewport.height
        render=p.render({canvasContext:canvas.value.getContext('2d'),viewport})
        await render.promise
    }catch{if(!cancelled)error.value='Не удалось показать страницу PDF.'}
},{flush:'post'})
</script>
<style scoped>
.viewer{height:80vh;font-size:13px}
.pan{cursor:grab;touch-action:none}
.pan:active{cursor:grabbing}
:global(.modal-dialog:has(.viewer.expanded)){margin:0;max-width:100%;height:100%}
:global(.modal-content:has(.viewer.expanded)),.viewer.expanded{height:100dvh;border:0;border-radius:0}
</style>

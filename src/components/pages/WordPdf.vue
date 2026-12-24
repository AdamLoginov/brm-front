<template>
    <div v-show="ready" ref="root" class="pdf-scroll" @scroll.passive="track">
        <div ref="sheets" class="pdf-pages" :style="{zoom:scale}" @click="choose"></div>
    </div>
    <iframe ref="printer" title="Печать PDF" class="pdf-printer"></iframe>
</template>

<script setup>
import {ref,watch,onBeforeUnmount} from 'vue'
import api from '../../api'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {makeDocument} from './makeWordDocument.js'
import {fieldBoxes} from './wordPdfFields.js'

const props=defineProps({input:Object,scale:Number,selected:String})
const emit=defineEmits(['status','page','select','size'])
const root=ref(),sheets=ref(),printer=ref(),ready=ref(false)
let version=0, active, observer, printUrl, pages=[], timers=new Map()
function track(){
    const view=root.value
    if(!view || !ready.value)return
    const mid=view.getBoundingClientRect().top+view.clientHeight/2
    const i=pages.findIndex(p=>p.el.getBoundingClientRect().bottom>=mid)
    emit('page',i<0?pages.length:i+1)
}
function release(p){
    clearTimeout(timers.get(p))
    timers.delete(p)
    p.task?.cancel()
    p.task=null
    p.canvas?.remove()
    p.canvas=null
}
function draw(p){
    if(!p.visible)return
    const ratio=Math.min(Math.max(1.5,devicePixelRatio)*props.scale,Math.sqrt(10000000/(p.view.width*p.view.height)),4)
    const canvas=document.createElement('canvas')
    canvas.width=Math.ceil(p.view.width*ratio)
    canvas.height=Math.ceil(p.view.height*ratio)
    p.task?.cancel()
    const task=p.task=p.page.render({canvasContext:canvas.getContext('2d'),viewport:p.view,transform:[ratio,0,0,ratio,0,0]})
    task.promise.then(()=>{
        if(task!==p.task)return
        p.canvas?.remove()
        p.el.prepend(canvas)
        p.canvas=canvas
    }).catch(e=>{
        if(e.name!=='RenderingCancelledException' && task===p.task){
            ready.value=false
            clear()
            emit('status','error')
        }
    })
}
function clear(){
    observer?.disconnect()
    pages.forEach(release)
    pages=[]
    active?.destroy()
    active=null
    if(printUrl)URL.revokeObjectURL(printUrl)
    printUrl=null
}
function highlight(){
    for(const button of sheets.value.querySelectorAll('button'))button.classList.toggle('chosen',button.dataset.key===props.selected)
}
watch(()=>props.selected,highlight)
function choose(event){
    const button=event.target.closest('button')
    if(button)emit('select',button.dataset.key,Number(button.dataset.index))
}
function locate(key,index){
    const matches=Array.from(sheets.value.querySelectorAll('button')).filter(b=>b.dataset.key===key)
    const button=matches.find(b=>Number(b.dataset.index)===index) || matches[0]
    if(!button)return
    const a=button.getBoundingClientRect(),b=root.value.getBoundingClientRect()
    root.value.scrollBy({top:a.top-b.top-b.height/2,left:a.left-b.left-b.width/2,behavior:'smooth'})
}
function print(){
    if(!printUrl)return
    const url=printUrl
    const frame=printer.value
    if(frame.src===printUrl)frame.contentWindow.print()
    else {
        frame.onload=()=>{
            frame.onload=null
            if(printUrl===url)frame.contentWindow.print()
        }
        frame.src=printUrl
    }
}
defineExpose({locate,print})
watch(()=>props.scale,(value,old)=>{
    if(!ready.value)return
    root.value.scrollTop*=value/old
    for(const p of pages)if(p.visible){
        clearTimeout(timers.get(p))
        timers.set(p,setTimeout(()=>draw(p),120))
    }
    track()
},{flush:'post'})

watch(()=>props.input,(input,previous,cleanup)=>{
    if(!input)return
    const token=++version
    const controller=new AbortController()
    let loading
    emit('status','busy')
    const timer=setTimeout(async()=>{
        try{
            const {source,values,offsets,photos,tables,fields}=input
            const file=values?await makeDocument(source,values,offsets,photos,tables,true):source
            if(token!==version)return
            const [pdf,response]=await Promise.all([import('pdfjs-dist'),api.post('/word-preview',file,{
                responseType:'blob',signal:controller.signal,headers:{'Content-Type':'application/octet-stream'}
            })])
            if(token!==version)return
            pdf.GlobalWorkerOptions.workerSrc=workerUrl
            const data=await response.data.arrayBuffer()
            if(token!==version)return
            loading=pdf.getDocument({data,isEvalSupported:false})
            const doc=await loading.promise
            const next=[]
            const hits=new Map()
            for(let i=1;i<=doc.numPages;i++){
                const page=await doc.getPage(i)
                const view=page.getViewport({scale:4/3})
                const el=document.createElement('section')
                el.style.width=view.width+'px'
                el.style.height=view.height+'px'
                if(fields.length)await fieldBoxes(pdf,page,view,fields,hits,el)
                if(token!==version)return
                next.push({page,view,el})
            }
            const top=root.value.scrollTop,left=root.value.scrollLeft
            clear()
            active=loading
            loading=null
            printUrl=URL.createObjectURL(new Blob([response.data],{type:'application/pdf'}))
            pages=next
            sheets.value.replaceChildren(...pages.map(p=>p.el))
            highlight()
            ready.value=true
            root.value.scrollTo(left,top)
            const lookup=new Map(pages.map(p=>[p.el,p]))
            observer=new IntersectionObserver(entries=>{
                for(const e of entries){
                    const p=lookup.get(e.target)
                    if(!p || next!==pages)continue
                    p.visible=e.isIntersecting
                    if(p.visible)draw(p)
                    else release(p)
                }
            },{root:root.value,rootMargin:'100% 0px'})
            for(const p of pages)observer.observe(p.el)
            emit('size',pages.length,Math.max(...pages.map(p=>p.view.width)))
            emit('status','ready')
            requestAnimationFrame(track)
        }catch(e){
            if(token===version){
                loading?.destroy()
                loading=null
                ready.value=false
                clear()
                emit('status','error')
            }
        }
    },previous?700:0)
    cleanup(()=>{clearTimeout(timer);controller.abort();loading?.destroy()})
},{immediate:true})
onBeforeUnmount(()=>{version++;clear()})
</script>

<style scoped>
.pdf-scroll{height:clamp(340px,calc(100dvh - 275px),95dvh);overflow:auto;background:#e9edf2;overflow-anchor:none}
.pdf-pages{padding:16px;width:max-content;min-width:100%}
.pdf-pages :deep(section){margin:0 auto 16px;position:relative;background:white;box-shadow:0 2px 9px #26395229}
.pdf-pages :deep(canvas){width:100%;height:100%;display:block}
.pdf-pages :deep(button){position:absolute;border:0;padding:0;background:#0d6efd24;z-index:1}
.pdf-pages :deep(button.chosen),.pdf-pages :deep(button:hover){background:#ffc10755;outline:1px solid #ffc107}
.pdf-printer{position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0}
</style>

<template>
    <div class="border rounded-3 overflow-hidden">
        <div class="d-flex align-items-center justify-content-center gap-2 py-1 border-bottom flex-wrap" role="toolbar" aria-label="Масштаб страниц">
            <button class="btn btn-sm btn-light" aria-label="Уменьшить" :disabled="scale<=0.1" @click="zoom(-0.1)"><i class="bi bi-dash"></i></button>
            <button type="button" class="btn btn-sm btn-light" title="Масштаб 100%" @click="fit=false;scale=1">{{ Math.round(scale*100) }}%</button>
            <button class="btn btn-sm btn-light" aria-label="Увеличить" :disabled="scale>=3" @click="zoom(0.1)"><i class="bi bi-plus"></i></button>
            <button class="btn btn-sm btn-outline-secondary" :aria-pressed="fit" @click="fit=true"><i class="bi bi-arrows"></i> По ширине</button>
            <span v-if="count" class="text-secondary ms-2">Страница {{ pdfActive?pdfPage:current }} из {{ pdfActive?pdfCount:count }}</span>
            <span v-if="pdfState==='busy'" class="small text-secondary" role="status"><i class="spinner-border spinner-border-sm"></i> Обновляем PDF…</span>
            <button v-if="pdfActive" type="button" class="btn btn-sm btn-outline-secondary" :disabled="pdfState!=='ready'" @click="pdf.print()"><i class="bi bi-printer"></i> Печать / PDF</button>
        </div>
        <div v-if="error" class="alert alert-danger m-3" role="alert">{{ error }}</div>
        <div v-if="count && !error && !values && !readOnly" class="fields border-top d-flex align-items-center gap-2 flex-wrap px-3 py-2">
            <span class="fw-semibold">Поля для замены <span class="text-secondary">{{ toolbarFields.length }}</span></span>
            <span v-if="prototypes.length" class="badge text-primary bg-primary-subtle"><i class="bi bi-table"></i> Таблиц со строками: {{ prototypes.length }}</span>
            <span v-if="!fields.length" class="text-secondary">В документе нет заполненных обозначений в двойных фигурных скобках.</span>
            <button v-for="field in toolbarFields" :key="field.name" type="button" class="btn btn-sm btn-outline-primary"
                :class="{active:selected===field.name}" :aria-pressed="selected===field.name"
                :title="field.group?'Показать все части даты':field.hits.length>1?'Одно значение для всех повторов. Нажмите ещё раз для перехода к следующему.':'Показать в документе'"
                @click="showField(field)">
                <span v-if="field.group"><i class="bi bi-calendar3 me-1"></i>{{ field.group.toUpperCase() }} {{ props.fieldNames?.[field.name] }}</span>
                <span v-else v-text="fieldLabel(field.name)" :title="fieldLabel(field.name)"></span>
                <i v-if="assigned(field.name)" class="bi bi-check-circle-fill ms-1" :title="assigned(field.name).name"></i>
                <span v-if="!field.group && field.hits.length>1" class="badge rounded-pill bg-light text-primary">
                    ×{{ field.hits.length }}
                </span>
            </button>
            <div class="ms-auto d-flex align-items-center gap-2 flex-wrap">
                <template v-if="canAssign">
                    <button v-for="kind in detected" :key="kind.id" type="button" class="btn btn-sm btn-outline-primary"
                        @click="editingMark=kind">
                        <i class="bi me-1" :class="kind.icon"></i>{{ kind.name }}
                    </button>
                </template>
                <template v-if="selected">
                <span v-if="assigned(selected)" class="text-secondary">{{ assigned(selected).name }}</span>
                <button v-if="canAssign" type="button" class="btn btn-primary btn-sm" @click="openAction">
                    <i class="bi bi-sliders me-1"></i>{{ selectedDate?'Настроить дату':assigned(selected)?'Изменить действие':'Назначить действие' }}
                </button>
                </template>
            </div>
        </div>
        <template v-if="values">
            <div v-for="field in photoFields" :key="field.name" class="border-top p-2">
                <label v-if="actions?.[field.name]==='system.photo'" class="d-block">
                    {{ savedName(field.name) || 'Системное фото' }} · {{ field.name.slice(6) }}
                    <input type="file" class="form-control form-control-sm mt-1" accept="image/jpeg,image/png,image/webp" @change="uploadPhoto(field.name,$event)">
                </label>
                <span v-else-if="actions?.[field.name]==='employee.photo'">Фото сотрудника · {{ field.name.slice(6) }}</span>
                <span v-else class="text-danger">Назначьте источник фото {{ field.name.slice(6) }} в настройках шаблона.</span>
            </div>
        </template>
        <div v-if="photoError || portraitError" class="text-danger px-2 py-1" role="alert">{{ photoError || portraitError }}</div>
        <template v-if="count">
            <WordMark v-if="editingMark" :title="editingMark.name" :settings="marks[editingMark.id]"
                :save="value=>saveMark(editingMark.id,value)" @close="editingMark=null"/>
            <div v-if="detected.length && (!values || variable)" class="d-flex flex-wrap gap-2 align-items-center border-top px-3 py-2">
                <button v-if="variable" class="btn btn-sm btn-outline-primary" @click="randomize"><i class="bi bi-shuffle me-1"></i>Новый вариант</button>
                <span v-if="variable" class="text-secondary small">Положение сохраняется до выбора нового варианта.</span>
            </div>
        </template>
        <div v-if="hasEmployee && !values" class="border-top px-3 py-2 d-flex align-items-center gap-2 flex-wrap">
            <button v-if="!preview" class="btn btn-sm btn-outline-primary" @click="preview=true">Проверить на сотруднике</button>
            <template v-else>
                <EmployeePreview @values="employee=$event"/>
                <button class="btn btn-sm btn-outline-secondary" @click="preview=false;employee=null">Закрыть проверку</button>
            </template>
        </div>
        <WorkOrderDialog v-if="dialog && selectedDate" compact icon="bi-calendar3" :title="'Дата · '+selectedDate.group.toUpperCase()" :busy="saving" @close="closeAction">
            <fieldset :disabled="saving" class="d-grid gap-3">
                <label>Наименование даты
                    <input v-model="draftName" maxlength="120" class="form-control form-control-sm mt-1" placeholder="Например, Дата приказа">
                </label>
                <WordDateInput v-model="previewDate" v-model:format="dateFormat" label="Дата для проверки"/>
                <div class="small text-secondary">Если перед полем года уже напечатано «20», выберите «ГГ».</div>
            </fieldset>
            <div v-if="saveError" class="alert alert-danger mt-2" role="alert">{{ saveError }}</div>
            <template #footer>
                <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="closeAction">Отмена</button>
                <button class="btn btn-sm btn-primary" :disabled="saving || !validName" @click="applyAction(dateFormat)">Сохранить</button>
            </template>
        </WorkOrderDialog>
        <WorkOrderDialog v-else-if="dialog" compact icon="bi-sliders" :busy="saving"
            :title="assigned(selected)?'Изменить действие':'Назначить действие'" @close="closeAction" @keydown.esc="closeAction">
            <div class="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <span class="fw-semibold">Поле</span>
                <span class="field-label text-primary bg-primary-subtle rounded px-2 py-1" v-text="fieldLabel(selected)"></span>
                <span v-if="occurrences>1" class="text-secondary">Для всех вхождений ({{ occurrences }})</span>
            </div>
            <div v-if="selectedPhoto" class="list-group">
                <label v-for="option in photoOptions" :key="option.id" class="list-group-item list-group-item-action d-flex gap-2 p-3">
                    <input type="radio" class="form-check-input" :disabled="saving" :value="option.id" v-model="draft" @change="source=option.id.split('.')[0]">
                    <span><i class="bi text-primary me-2" :class="option.icon"></i><strong>{{ option.name }}</strong>
                    <small class="d-block text-secondary">{{ option.hint }}</small></span>
                </label>
            </div>
            <div v-else class="row g-2 mb-3">
                <div v-for="group in groups" :key="group.id" class="col-6">
                    <button class="source w-100 h-100 rounded-3 border text-start p-2" :class="source===group.id?'border-primary bg-primary-subtle':'bg-white'"
                        :aria-pressed="source===group.id" :disabled="saving" @click="source=group.id; if(source==='system' && !draft.startsWith('system.'))draft='system.date'">
                        <i class="bi text-primary me-2" :class="group.icon"></i><strong>{{ group.name }}</strong>
                        <span class="d-block text-secondary small mt-1">{{ group.hint }}</span>
                    </button>
                </div>
            </div>
            <fieldset v-if="!selectedPhoto" :disabled="saving">
                <legend class="fs-6 mb-2">Действие</legend>
                <input v-if="source==='employee'" v-model="query" type="search" class="form-control form-control-sm mb-2" placeholder="Поиск по полям карточки" aria-label="Поиск по полям карточки">
                <div class="list-group overflow-auto" style="max-height:36vh">
                    <span v-if="!options.length" class="text-secondary p-2">Поле не найдено</span>
                    <label v-for="option in options" :key="option.id" class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2">
                        <input type="radio" v-model="draft" :value="option.id" class="form-check-input m-0">
                        <span>{{ option.name }}</span><span class="text-secondary ms-auto small">{{ option.sample }}</span>
                    </label>
                </div>
            </fieldset>
            <label v-if="validDraft && isNameField(draft)" class="d-block mt-3">
                <span class="form-label">Падеж</span>
                <select v-model="nameCase" class="form-select form-select-sm" :disabled="saving">
                    <option v-for="[code,title] in nameCases" :key="code" :value="code">{{ title }}</option>
                </select>
                <span class="form-text d-block">{{ nameCases.find(c=>c[0]===nameCase)?.[2] }}</span>
            </label>
            <div v-if="!selectedPhoto && validDraft && source==='system' && draft!=='system.row_number'" class="mt-3">
                <label for="word-field-name" class="form-label fw-semibold mb-1">Наименование поля</label>
                <input id="word-field-name" v-model="draftName" type="text" required maxlength="120" :disabled="saving"
                    class="form-control form-control-sm" :class="{'is-invalid':draftName && !validName}"
                    :placeholder="draft==='system.date'?'Например, Дата выдачи':'Например, Номер удостоверения'"
                    aria-describedby="word-field-hint" @keydown.enter.prevent="applyAction(draft)">
                <div class="invalid-feedback">Введите название без фигурных скобок.</div>
                <div id="word-field-hint" class="form-text">Так поле будет называться при заполнении документа.</div>
            </div>
            <p class="text-secondary mt-2 mb-0"><i class="bi bi-info-circle me-1"></i>{{ hint }}</p>
            <div v-if="saveError" class="alert alert-danger mt-2 mb-0 py-2" role="alert">{{ saveError }}</div>
            <template #footer>
                <button v-if="assigned(selected)" class="btn btn-sm btn-outline-danger me-auto" :disabled="saving" @click="applyAction('')">Снять действие</button>
                <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="closeAction">Отмена</button>
                <button class="btn btn-sm btn-primary" :disabled="saving || !validDraft || !validName" @click="applyAction(draft)">
                    <span v-if="saving" class="spinner-border spinner-border-sm"></span>
                    {{ assigned(selected)?'Сохранить':'Назначить' }}
                </button>
            </template>
        </WorkOrderDialog>
        <div v-if="!error" class="position-relative">
            <div v-if="pdfState==='error'" class="alert alert-warning small m-2">
                PDF недоступен. Показан приблизительный макет Word.
                <button type="button" class="btn btn-sm btn-outline-secondary" @click="retry++">Повторить</button>
                <button type="button" class="btn btn-sm btn-outline-secondary ms-2" @click="frame.contentWindow.print()">Печать макета</button>
            </div>
            <WordPdf ref="pdf" :input="pdfInput" :scale="scale" :selected="selected" @select="selectPdf" @size="pdfSize" @page="pdfPage=$event" @status="pdfStatus"/>
            <iframe ref="frame" :class="{'html-backup':pdfActive}" title="Предпросмотр Word" sandbox="allow-same-origin allow-modals" :srcdoc="shell" @load="render"/>
            <div v-if="!count" class="position-absolute top-50 start-50 translate-middle text-secondary" role="status">
                <span class="spinner-border spinner-border-sm me-2"></span>Открываем Word…
            </div>
        </div>
    </div>
</template>

<script setup>
import {computed,onBeforeUnmount,ref,shallowRef,watch,watchEffect} from 'vue'
import {defineAsyncComponent} from 'vue'
import {employeeFields,isNameField,nameCases} from './wordEmployee.js'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {inspectRows,displayRows} from './wordTableRows.js'
import WordMark from './WordMark.vue'
import WordPdf from './WordPdf.vue'
import {renderTemplate,readPhoto,markTitle} from './wordPhotoFields.js'
import {dateGroups,datePart,datePiece} from './wordDateParts.js'
import WordDateInput from './WordDateInput.vue'
const editingMark=ref(null),detected=shallowRef([]),offsets=shallowRef({})
const variable=computed(()=>detected.value.some(({id})=>{
    const m=props.marks[id]
    return m && ['x','y','angle'].some(key=>m[key+'From']!==m[key+'To'])
}))
function detectedMarks(target){
    const groups=new Map()
    for(const image of target.querySelectorAll('img[data-word-mark]')){
        const id=image.dataset.wordMark
        if(!groups.has(id))groups.set(id,{id,name:markTitle(id),icon:id.startsWith('signature')?'bi-pen':'bi-patch-check',images:[]})
        groups.get(id).images.push(image)
    }
    return [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}))
}
function saveMark(kind,value){
    const marks={...props.marks}
    if(value)marks[kind]=value
    else delete marks[kind]
    return props.saveActions(props.actions,props.fieldNames,marks)
}
function randomize(initial=false){
    const next={}
    for(const {id,images} of detected.value){
        const m=props.marks[id] || {}
        const pick=key=>{
            const from=m[key+'From']??0,to=m[key+'To']??0
            return from+(to-from)*Math.random()
        }
        const delta=(initial===true && props.initialOffsets?.[id]) || {x:pick('x'),y:pick('y'),angle:pick('angle')}
        next[id]=delta
        for(const img of images){
            img.style.translate=delta.x+'mm '+delta.y+'mm'
            img.style.rotate=delta.angle+'deg'
        }
    }
    offsets.value=next
}
const EmployeePreview=defineAsyncComponent(()=>import('./WordEmployeePreview.vue'))
const query=ref(''),preview=ref(false),employee=shallowRef(null)

const props=defineProps({source:{type:Blob,required:true},readOnly:Boolean,values:Object,tableValues:Object,rowPhotos:Map,photoId:Number,initialPhotos:Map,initialOffsets:Object,marks:{type:Object,default:()=>({})},actions:Object,fieldNames:{type:Object,default:()=>({})},canAssign:Boolean,saveActions:Function})
watch(()=>JSON.stringify(props.marks),randomize)
function documentImages(){
    const photos=new Map(props.rowPhotos)
    for(const {name} of photoFields.value){
        const image=photoFor(name)
        if(!image)throw Error('Заполните фото {{'+name.slice(6)+'}}.')
        photos.set(name,image)
    }
    return {offsets:offsets.value,photos}
}
defineExpose({documentImages})
const emit=defineEmits(['ready','photoReady','tables'])
const prototypes=shallowRef([])
const frame=ref(), scale=ref(1), fit=ref(false), count=ref(0), current=ref(1), error=ref('')
// Шрифты и стили Word остаются внутри листа. Запрещены скрипты и загрузка внешних ресурсов.
const shell=`<!doctype html><html lang="ru"><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'">
<style>
html{background:#e9edf2;scrollbar-gutter:stable}
body{margin:0;padding:16px}
#pages .docx-wrapper{background:transparent;padding:0;width:max-content;min-width:100%;margin:auto}
#pages section.docx{background:white;box-shadow:0 2px 9px #26395229;margin-bottom:16px}
#pages a{pointer-events:none}
#pages mark.brm-field{font:inherit;color:inherit;background:#dcecff;padding:0}
#pages mark.brm-field.current{background:#ffdf80}
@media screen{#pages img.brm-field.current{outline:2px solid #0d6efd;outline-offset:2px}}
#pages p.brm-floating-images{white-space:nowrap}
#pages p.brm-floating-images div{vertical-align:top}
@media print{
    @page{margin:0;size:auto}
    html,body{background:white;padding:0;scrollbar-gutter:auto}
    #pages{zoom:1!important}
    #pages section.docx{box-shadow:none;margin:0;break-after:page}
    #pages section.docx:last-child{break-after:auto}
    #pages mark.brm-field,#pages .brm-field.current{background:transparent}
}
</style></head><body><div id="pages"></div></body></html>`
let observer, disposed=false, started=false, widest=0, pages=[]
const fields=shallowRef([]), selected=ref(''), hit=ref(0)
const photoOptions=[
    {id:'employee.photo',name:'Фото сотрудника',hint:'Из категории «Фото» в карточке сотрудника',icon:'bi-person-badge'},
    {id:'system.photo',name:'Системное фото',hint:'Загрузка при создании документа',icon:'bi-upload'}
]
const isPhoto=key=>key.startsWith('photo:')
const rowPhotoKeys=computed(()=>new Set(prototypes.value.flatMap(g=>g.columns.filter(c=>c.photo).map(c=>c.key))))
const photoFields=computed(()=>fields.value.filter(field=>isPhoto(field.name) && !rowPhotoKeys.value.has(field.name)))
const selectedPhoto=computed(()=>isPhoto(selected.value))
const uploads=shallowRef(new Map(props.initialPhotos)),portrait=shallowRef(null),photoError=ref('')
const pendingFiles=new Map()
function photoFor(key){
    return props.actions?.[key]==='employee.photo'&& props.photoId!==undefined?portrait.value:uploads.value.get(key)
}
function release(image){
    if(image)URL.revokeObjectURL(image.src)
}
async function uploadPhoto(key,event){
    const file=event.target.files[0]
    const version=Symbol()
    pendingFiles.set(key,version)
    release(uploads.value.get(key))
    const next=new Map(uploads.value)
    next.delete(key)
    uploads.value=next
    photoError.value=''
    if(!file)return
    try{
        const image=await readPhoto(file)
        if(pendingFiles.get(key)!==version)return release(image)
        uploads.value=new Map(uploads.value).set(key,image)
        emit('photoReady')
    }catch(e){if(pendingFiles.get(key)===version)photoError.value=e.message}
}
onBeforeUnmount(()=>{
    pendingFiles.clear()
    uploads.value.forEach(release)
})
const portraitError=ref('')
watch(()=>photoFields.value.some(f=>props.actions?.[f.name]==='employee.photo')?
    (props.values?props.photoId:employee.value?.photoId):undefined,async(id,old,cleanup)=>{
    portrait.value=null
    portraitError.value=''
    if(!id){
        if(id===0)portraitError.value='В карточке сотрудника нет документа категории «Фото».'
        return
    }
    const controller=new AbortController()
    cleanup(()=>{controller.abort();release(portrait.value)})
    try{
        const {documentFileUrl,ensureFileAccess}=await import('../../utils/fileAccess')
        await ensureFileAccess()
        const res=await fetch(documentFileUrl(id),{signal:controller.signal})
        if(!res.ok)throw Error()
        const image=await readPhoto(await res.blob())
        if(controller.signal.aborted)return release(image)
        portrait.value=image
        emit('photoReady')
    }catch{if(!controller.signal.aborted)portraitError.value='Не удалось загрузить фото сотрудника.'}
},{flush:'sync'})
const hasEmployee=computed(()=>fields.value.some(f=>props.actions?.[f.name]?.startsWith('employee.')))
watch(hasEmployee,visible=>{if(!visible){preview.value=false;employee.value=null}})
// В шаблоне запоминаем действие, а дату и данные автора получаем при создании документа.
const groups=[
    {id:'system',name:'Системные',icon:'bi-gear',hint:'Дата, ручной ввод и нумерация строк'},
    {id:'employee',name:'Сотрудник',icon:'bi-person-badge',hint:'Данные из карточки'}
]
const choices=[
    {id:'system.date',name:'Дата',sample:'ДД.ММ.ГГГГ'},
    {id:'system.input',name:'Ввод от руки',sample:'Текст'},
    {id:'system.row_number',name:'Порядковый номер',sample:'1, 2, 3…'},
    ...employeeFields
]
const selectedDate=computed(()=>datePart(selected.value))
const dateConfig=computed(()=>dateGroups(fields.value.map(f=>f.name),props.actions,props.fieldNames).get(selectedDate.value?.group))
const toolbarFields=computed(()=>{
    const groups=new Map(),result=[]
    for(const field of fields.value){
        const group=datePart(field.name)?.group
        if(!group){result.push(field);continue}
        if(!groups.has(group)){
            const entry={group,name:field.name,hits:[]}
            groups.set(group,entry)
            result.push(entry)
        }
        groups.get(group).hits.push(...field.hits)
    }
    return result
})
const previewDate=ref(''),dateFormat=ref('system.parts_numeric_full'),samples=ref({})
const nameCase=ref('')
const assigned=name=>{
    if(datePart(name))return
    const id=props.actions?.[name]
    const suffix=nameCases.find(([code])=>code && id?.endsWith('.'+code))
    const base=suffix?id.slice(0,-suffix[0].length-1):id
    const option=(isPhoto(name)?photoOptions:choices).find(item=>item.id===base)
    if(option && suffix && isNameField(base))return {id,name:option.name+' · '+suffix[1],base,suffix:suffix[0]}
    return option
}
const savedName=key=>assigned(key)?.id.startsWith('system.') && Object.hasOwn(props.fieldNames,key)?props.fieldNames[key]:''
const fieldLabel=name=>isPhoto(name)?(savedName(name) || assigned(name)?.name || "Фото")+" {{"+name.slice(6)+"}}":'{{'+(savedName(name) || assigned(name)?.name.toLocaleLowerCase('ru-RU') || name)+'}}'
const draftName=ref('')
const validName=computed(()=>selectedPhoto.value || source.value!=='system' || draft.value==='system.row_number' || (!!draftName.value.trim() && !/[{}]/.test(draftName.value)))
// Меняем только подпись в предпросмотре. Ключ поля и оригинальный DOCX сохраняются.
watchEffect(()=>{
    for(const field of fields.value){
        if(isPhoto(field.name)){
            const image=photoFor(field.name)
            for(const [img] of field.hits){
                img.src=image?.src || img.dataset.original
                img.style.objectFit=image?'cover':''
                img.title=fieldLabel(field.name)
            }
            continue
        }
        const info=datePart(field.name)
        const sample=info && samples.value[info.group]
        const label=props.values && Object.hasOwn(props.values,field.name)?props.values[field.name]:
            sample?.date?datePiece(sample.date,info.part,sample.format):
            assigned(field.name)?(employee.value?.[assigned(field.name).id] ?? fieldLabel(field.name)):null
        for(const parts of field.hits){
            parts.forEach((mark,i)=>{
                mark.textContent=label===null?mark.dataset.original:(i===0?label:'')
                mark.title='{{'+field.name+'}}'
            })
        }
    }
    for(const group of prototypes.value){
        const rows=props.tableValues?.[group.id]
        if(rows)displayRows(group,rows,props.rowPhotos)
    }
})
const pdf=ref(),pdfCount=ref(0),pdfPage=ref(1),pdfState=ref(''),retry=ref(0)
const pdfActive=computed(()=>pdfCount.value>0)
let pdfWidth=0
function pdfSize(total,width){
    pdfCount.value=total
    pdfWidth=width
    fitWidth()
}
function pdfStatus(status){
    pdfState.value=status
    if(status==='error'){
        pdfCount.value=0
        fitWidth()
    }
}
function selectPdf(key,index){
    const mark=detected.value.find(m=>m.id===key)
    if(mark && props.canAssign){editingMark.value=mark;return}
    const field=toolbarFields.value.find(f=>f.name===key || (f.group && f.group===datePart(key)?.group))
    if(field){selected.value=field.name;hit.value=index}
}
const pdfInput=computed(()=>{
    if(!count.value)return null
    const photos=new Map(props.rowPhotos),values=Object.create(null),targets=[]
    const setup=!props.values && !props.readOnly
    for(const field of fields.value){
        const key=field.name
        if(!setup && rowPhotoKeys.value.has(key))continue
        if(isPhoto(key)){
            const image=photoFor(key)
            if(image)photos.set(key,image)
        }else if(setup){
            const info=datePart(key)
            const sample=info && samples.value[info.group]
            const value=sample?.date?datePiece(sample.date,info.part,sample.format):employee.value?.[assigned(key)?.id]
            if(value!=null)values[key]=value
        }
        if(setup)targets.push({name:key,title:fieldLabel(key),count:field.hits.length,
            width:isPhoto(key)?field.hits[0][0].offsetWidth:0,height:field.hits[0][0].offsetHeight})
    }
    if(setup)for(const m of detected.value)targets.push({name:m.id,title:m.name,count:m.images.length,width:m.images[0].offsetWidth,height:m.images[0].offsetHeight})
    const changed=Object.keys(values).length || photos.size || Object.values(offsets.value).some(d=>d.x || d.y || d.angle)
    if(changed && setup)for(const f of fields.value)if(!isPhoto(f.name) && !Object.hasOwn(values,f.name))values[f.name]='{{'+f.name+'}}'
    const tables=Object.fromEntries(Object.entries(props.tableValues || {}).map(([id,rows])=>[id,rows.map(row=>({...row}))]))
    return {source:props.source,values:props.values?{...props.values}:(changed?values:null),photos,offsets:offsets.value,tables,fields:targets,retry:retry.value}
})
const dialog=ref(false),saving=ref(false),saveError=ref(''),source=ref('system'),draft=ref('')
const occurrences=computed(()=>fields.value.find(field=>field.name===selected.value)?.hits.length)
const options=computed(()=>choices.filter(option=>option.id.startsWith(source.value+'.') &&
    (option.id!=='system.row_number' || prototypes.value.some(group=>group.columns.some(c=>c.key===selected.value))) &&
    (source.value==='system' || option.name.toLowerCase().includes(query.value.trim().toLowerCase()))))
const validDraft=computed(()=>(selectedPhoto.value?photoOptions:options.value).some(option=>option.id===draft.value))
const hint=computed(()=>selectedPhoto.value?"Размер и расположение фотографии берутся из Word.":validDraft.value && draft.value.endsWith('.input')?'При создании документа пользователь введёт текст.':
    source.value==='system' && draft.value==='system.row_number'?'Строки таблицы нумеруются с 1. При удалении строки номера пересчитываются.':
    source.value==='system'?'При создании документа пользователь выберет дату в календаре.':'Значение берётся из карточки выбранного сотрудника.')
function openAction(){
    query.value=''
    draftName.value=savedName(selected.value)
    const current=assigned(selected.value)
    nameCase.value=current?.suffix || ''
    draft.value=current?.base || current?.id || (selectedPhoto.value?'employee.photo':'system.date')
    source.value=draft.value.split('.')[0]
    if(selectedDate.value){
        const {format,label}=dateConfig.value
        dateFormat.value=format
        previewDate.value=samples.value[selectedDate.value.group]?.date||''
        draftName.value=label||'Дата '+selectedDate.value.group.slice(1)
    }
    saveError.value=''
    dialog.value=true
}
function closeAction(){
    if(!saving.value)dialog.value=false
}
async function applyAction(action){
    if(saving.value || !props.canAssign || (action && (!validDraft.value || !validName.value)))return
    if(isNameField(action) && nameCase.value)action+='.'+nameCase.value
    const next={...props.actions,[selected.value]:action}
    const labels={...props.fieldNames,[selected.value]:draftName.value.trim()}
    if(selectedDate.value){
        for(const key of dateConfig.value.keys){
            next[key]=action
            labels[key]=draftName.value.trim()
        }
    }
    if(!action)delete next[selected.value]
    if(!action.startsWith('system.') || action==='system.row_number' || !labels[selected.value])delete labels[selected.value]
    saving.value=true
    try{
        await props.saveActions(next,labels)
        if(selectedDate.value)samples.value[selectedDate.value.group]={date:previewDate.value,format:dateFormat.value}
        dialog.value=false
    }catch(e){
        saveError.value=e.response?.status===409?'Шаблон уже изменён. Обновите страницу.':'Не удалось сохранить действие. Повторите попытку.'
    }finally{saving.value=false}
}
function showField(field){
    const doc=frame.value.contentDocument
    doc.querySelectorAll('.brm-field.current').forEach(el=>el.classList.remove('current'))
    hit.value=selected.value===field.name?(hit.value+1)%field.hits.length:0
    selected.value=field.name
    if(pdfActive.value){
        if(field.group){
            const part=fields.value.find(f=>f.hits.includes(field.hits[hit.value]))
            pdf.value.locate(part?.name,part?.hits.indexOf(field.hits[hit.value]))
        }else pdf.value.locate(field.name,hit.value)
        return
    }
    // У повторов общее значение, переключаем только место прокрутки.
    field.hits.forEach(parts=>parts.forEach(el=>el.classList.add('current')))
    const rect=field.hits[hit.value][0].getBoundingClientRect()
    doc.defaultView.scrollBy({top:rect.top-doc.documentElement.clientHeight/2,left:rect.left-doc.documentElement.clientWidth/2,behavior:'smooth'})
}

// Word может разбить одно поле на несколько фрагментов с разными шрифтами.
// Ищем в пределах абзаца, подсвечиваем только текст, сохраняя исходные стили.
function detectFields(target){
    const doc=target.ownerDocument
    const index=new Map()
    for(const paragraph of target.querySelectorAll('section.docx p')){
        if(!paragraph.textContent.includes('{{'))continue
        const walker=doc.createTreeWalker(paragraph,NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
        const runs=[]
        let text=''
        for(let node=walker.nextNode();node;node=walker.nextNode()){
            if(node.nodeType===Node.ELEMENT_NODE){
                if(node.matches('br,p,img'))text+='\n'
                continue
            }
            if(node.parentElement.closest('p')!==paragraph)continue
            runs.push({node,start:text.length,end:text.length+node.length})
            text+=node.data
        }
        let cursor=0
        const slices=[]
        for(const match of text.matchAll(/\{\{([^{}\r\n]+)\}\}/g)){
            const name=match[1].trim()
            if(!name)continue
            if(!index.has(name))index.set(name,{name,hits:[]})
            const parts=[]
            index.get(name).hits.push(parts)
            const end=match.index+match[0].length
            while(cursor<runs.length && runs[cursor].end<=match.index)cursor++
            for(let i=cursor;i<runs.length && runs[i].start<end;i++){
                const run=runs[i]
                if(!run.node.length)continue
                const mark=doc.createElement('mark')
                mark.className='brm-field'
                parts.push(mark)
                slices.push({node:run.node,from:Math.max(0,match.index-run.start),to:Math.min(end,run.end)-run.start,mark})
            }
        }
        // С конца, чтобы индексы соседних полей в одном фрагменте оставались верными.
        for(const {node,from,to,mark} of slices.reverse()){
            if(to<node.length)node.splitText(to)
            const part=from?node.splitText(from):node
            mark.dataset.original=part.data
            part.replaceWith(mark)
            mark.append(part)
        }
    }
    fields.value=[...index.values()]
}
function track(){
    const center=frame.value.clientHeight/2
    const index=pages.findIndex(page=>page.getBoundingClientRect().bottom>=center)
    current.value=index<0?pages.length:index+1
}
function fitWidth(){
    if(fit.value && widest && frame.value)scale.value=Math.max(0.05,(frame.value.contentDocument.documentElement.clientWidth-34)/(pdfActive.value?pdfWidth:widest))
}
function zoom(step){
    fit.value=false
    scale.value=Math.min(3,Math.max(0.1,Math.round((scale.value+step)*10)/10))
}
watch(fit,fitWidth)
watch(scale,(value,old)=>{
    const doc=frame.value?.contentDocument
    if(!doc || !pages.length)return
    const top=doc.documentElement.scrollTop
    doc.getElementById('pages').style.zoom=value
    doc.documentElement.scrollTop=top*value/old
    track()
})
async function render(){
    const doc=frame.value?.contentDocument
    const target=doc?.getElementById('pages')
    if(!target || started)return
    started=true
    try{
        const photos=await renderTemplate(props.source,target,{
            renderAltChunks:false, useBase64URL:true, breakPages:true,
            ignoreLastRenderedPageBreak:false, renderHeaders:true, renderFooters:true
        })
        if(disposed)return
        pages=Array.from(target.querySelectorAll('.docx-wrapper > section.docx'))
        if(!pages.length)throw Error()
        // docx-preview выводит плавающие рисунки как inline-block. Перенос
        // между ними смещает второй рисунок на высоту строки относительно абзаца.
        for(const paragraph of target.querySelectorAll('section.docx td p')){
            if(paragraph.textContent.trim() || paragraph.querySelector('br'))continue
            const images=Array.from(paragraph.querySelectorAll('img'))
            if(images.length>1 && images.every(({parentElement:{style}})=>
                style.position==='relative' && style.width==='0px' && style.height==='0px')){
                paragraph.classList.add('brm-floating-images')
            }
        }
        if(!props.readOnly){
            detected.value=detectedMarks(target)
            randomize(true)
            detectFields(target)
            prototypes.value=inspectRows(fields.value,props.actions,props.fieldNames,props.values?photos:[])
            emit('tables',prototypes.value.map(({id,columns})=>({id,columns})))
            fields.value=[...fields.value,...photos]
        }
        target.querySelectorAll('a').forEach(a=>a.removeAttribute('href'))
        await Promise.all([...doc.images].map(image=>image.decode().catch(()=>{})))
        await doc.fonts.ready
        if(disposed)return
        widest=Math.max(...pages.map(page=>page.offsetWidth))
        count.value=pages.length
        fit.value=doc.documentElement.clientWidth<widest+34
        observer=new ResizeObserver(fitWidth)
        observer.observe(frame.value)
        doc.addEventListener('scroll',track,{passive:true})
        emit('ready',fields.value.map(field=>field.name))
    }catch{
        if(!disposed)error.value='Не удалось открыть документ. Проверьте формат DOCX и защиту паролем.'
    }
}
onBeforeUnmount(()=>{
    disposed=true
    observer?.disconnect()
    frame.value?.contentDocument?.removeEventListener('scroll',track)
})
</script>

<style scoped>
.html-backup{position:absolute;visibility:hidden;inset:0;pointer-events:none}
.source{font-size:13px;color:var(--bs-body-color)}
.source:hover{border-color:var(--bs-primary)!important}
.field-label{overflow-wrap:anywhere;max-width:100%}
.list-group-item{cursor:pointer}
.fields{font-size:13px;max-height:9rem;overflow:auto}
.fields button{font-size:13px;padding:.125rem .5rem;overflow-wrap:anywhere;max-width:100%}
iframe{display:block;width:100%;height:clamp(340px,calc(100dvh - 275px),95dvh);border:0;background:#e9edf2}
</style>

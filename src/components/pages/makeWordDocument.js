import {replacePhotos,placeMarks,drawings} from './wordPhotoFields.js'
import JSZip from 'jszip'

const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const elements=(root,tag)=>Array.from(root.getElementsByTagNameNS(word,tag))
function parse(xml){
    const doc=new DOMParser().parseFromString(xml,'application/xml')
    if(doc.querySelector('parsererror'))throw Error('Не удалось прочитать структуру Word.')
    return doc
}
function write(zip,path,doc){
    zip.file(path,new XMLSerializer().serializeToString(doc))
}

function wordRow(node){
    for(let p=node.parentElement;p;p=p.parentElement){
        if(p.localName==='tr' && p.namespaceURI===word)return p
    }
    return null
}

// Clone native Word rows before replacing runs, so borders, cell widths and fonts survive.
function expandRows(doc,tables,expanded){
    const rowValues=new Map()
    if(!Object.keys(tables).length)return rowValues
    const wp='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'
    let drawingId=Array.from(doc.getElementsByTagNameNS(wp,'docPr')).reduce((n,el)=>Math.max(n,Number(el.getAttribute('id'))||0),0)
    for(const tr of elements(doc,'tr')){
        const cells=Array.from(tr.children).filter(el=>el.localName==='tc')
        const text=cells.map(cell=>elements(cell,'t').filter(node=>wordRow(node)===tr).map(node=>node.textContent).join('')).join('\n')
        const id=text.match(/\{\{\s*[тt](\d+)\.\d+\s*\}\}/i)?.[1]
        if(!id || !tables[id])continue
        if(expanded.has(id))throw Error('Для таблицы '+id+' найдено несколько строк-образцов.')
        expanded.add(id)
        for(const [i,values] of tables[id].entries()){
            const copy=tr.cloneNode(true)
            if(i){
                for(const info of copy.getElementsByTagNameNS(wp,'docPr'))info.setAttribute('id',String(++drawingId))
                for(const node of [copy,...elements(copy,'p')]){
                    node.removeAttributeNS('http://schemas.microsoft.com/office/word/2010/wordml','paraId')
                    node.removeAttributeNS('http://schemas.microsoft.com/office/word/2010/wordml','textId')
                }
            }
            for(const {key,info} of drawings(copy)){
                const slot=values[key]
                if(key?.startsWith('photo:') && slot?.startsWith('photo:row:')){
                    info.setAttribute('descr','{{'+slot.slice(6)+'}}')
                }
            }
            rowValues.set(copy,values)
            tr.before(copy)
        }
        tr.remove()
    }
    return rowValues
}

// Внутри w:t перевод строки не задаёт перенос в Word.
function lineBreaks(doc){
    for(const text of elements(doc,'t')){
        if(!/[\r\n]/.test(text.textContent))continue
        const lines=text.textContent.split(/\r\n?|\n/)
        text.textContent=lines.shift()
        let last=text
        for(const line of lines){
            const copy=text.cloneNode(false)
            copy.textContent=line
            last.after(doc.createElementNS(word,'w:br'),copy)
            last=copy
        }
    }
}

function applyPresets(rows){
    for(const [tr,values] of rows){
        const cells=Array.from(tr.children).filter(el=>el.localName==='tc')
        for(const [key,value] of Object.entries(values)){
            if(!key.startsWith('@'))continue
            const nodes=elements(cells[Number(key.slice(1))],'t')
            if(!nodes.length)throw Error('Не найдена ячейка таблицы.')
            if(nodes.map(n=>n.textContent).join('').trim()===value)continue
            nodes.forEach((n,i)=>n.textContent=i?'':value)
        }
    }
}

// Меняем только содержимое w:t. Сохраняем оформление первого фрагмента и текст после поля.
function fill(doc,common,used,rowValues){
    for(const paragraph of elements(doc,'p')){
        const row=rowValues.get(wordRow(paragraph))
        const values=row?{...common,...row}:common
        const runs=[]
        let text=''
        for(const node of paragraph.getElementsByTagNameNS(word,'*')){
            if(node.localName==='br')text+='\n'
            if(node.localName!=='t')continue
            let parent=node.parentNode
            while(parent && parent.localName!=='p')parent=parent.parentNode
            if(parent!==paragraph)continue
            runs.push({node,start:text.length,end:text.length+node.textContent.length})
            text+=node.textContent
        }
        for(const match of Array.from(text.matchAll(/\{\{([^{}\r\n]+)\}\}/g)).reverse()){
            const key=match[1].trim()
            if(!key)continue
            if(!Object.hasOwn(values,key))throw Error('Заполните поле {{'+key+'}} или назначьте ему действие в шаблоне.')
            used.add(key)
            const stop=match.index+match[0].length
            let first=true
            for(const {node,start,end} of runs){
                if(end<=match.index || start>=stop || start===end)continue
                const old=node.textContent
                node.textContent=old.slice(0,Math.max(0,match.index-start))+(first?values[key]:'')+old.slice(stop-start)
                node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')
                first=false
            }
        }
    }
}

export async function makeDocument(source,values,offsets={},photos=new Map(),tables={},preview=false){
    const zip=await JSZip.loadAsync(source)
    const dates=new Map(Object.entries(zip.files).map(([path,file])=>[path,file.date]))
    const used=new Set(),expanded=new Set()
    for(const path of Object.keys(zip.files)){
        if(!/^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(path))continue
        const doc=parse(await zip.file(path).async('string'))
        const rowValues=expandRows(doc,tables,expanded)
        fill(doc,values,used,rowValues)
        applyPresets(rowValues)
        lineBreaks(doc)
        await replacePhotos(zip,path,doc,photos,used,preview)
        placeMarks(doc,offsets)
        write(zip,path,doc)
    }
    if(expanded.size!==Object.keys(tables).length)throw Error('Не найдена строка-образец таблицы в Word.')
    for(const key of [...Object.keys(values),...photos.keys()]){
        if(!used.has(key))throw Error('Не найдено поле {{'+key+'}} в Word. Проверьте шаблон.')
    }
    // JSZip иначе записывает текущее время при каждой подстановке, меняя ключ кеша.
    for(const [path,file] of Object.entries(zip.files))file.date=dates.get(path) || dates.get('word/document.xml')
    return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}

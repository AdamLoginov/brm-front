import {replacePhotos,placeMarks} from './wordPhotoFields.js'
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

// Меняем только содержимое w:t. Сохраняем оформление первого фрагмента и текст после поля.
function fill(doc,values,used){
    for(const paragraph of elements(doc,'p')){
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

export async function makeDocument(source,values,offsets={},photos=new Map()){
    const zip=await JSZip.loadAsync(source)
    const used=new Set()
    for(const path of Object.keys(zip.files)){
        if(!/^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(path))continue
        const doc=parse(await zip.file(path).async('string'))
        fill(doc,values,used)
        await replacePhotos(zip,path,doc,photos,used)
        placeMarks(doc,offsets)
        write(zip,path,doc)
    }
    for(const key of [...Object.keys(values),...photos.keys()]){
        if(!used.has(key))throw Error('Не найдено поле {{'+key+'}} в Word. Проверьте шаблон.')
    }
    return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}

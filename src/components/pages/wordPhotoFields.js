import { layoutFixedTables } from './wordFixedTables'

const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const drawing='http://schemas.openxmlformats.org/drawingml/2006'
const first=(node,uri,name)=>node.getElementsByTagNameNS(uri,name)[0]

export function markTitle(id){
    const match=/^(signature|stamp)(\d*)$/.exec(id)
    if(!match)return ''
    return (match[1]==='signature'?'Подпись':'Печать')+(match[2]?' '+match[2]:'')
}

export function drawings(xml){
    const result=[]
    for(const info of xml.getElementsByTagNameNS(drawing+'/wordprocessingDrawing','docPr')){
        const box=info.parentNode
        const blip=first(box,drawing+'/main','blip')
        const id=blip?.getAttributeNS(ns,'embed')
        if(!id)continue
        const picture=first(box,drawing+'/picture','cNvPr')
        const description=info.getAttribute('descr') || picture?.getAttribute('descr')
        const label=description?.trim().match(/^\{\{([^{}\r\n]+)\}\}$/)?.[1].trim()
        const mark=label?.toLowerCase().match(/^(подпись|печать)\s*(\d*)$/)
        const kind=mark?(mark[1]==='подпись'?'signature':'stamp')+mark[2]:null
        result.push({box,kind,info,picture,blip,id,extent:first(box,drawing+'/wordprocessingDrawing','extent'),key:kind || (label?'photo:'+label:null)})
    }
    return result
}

// Сохраняем исходную привязку Word. Смещение в EMU, угол в 1/60000 градуса.
export function placeMarks(doc,offsets){
    const wp=drawing+'/wordprocessingDrawing'
    for(const {box,kind,info,picture} of drawings(doc)){
        if(!kind)continue
        const title=markTitle(kind)
        const delta=offsets[kind] || {}
        for(const [axis,mm] of [['positionH',delta.x],['positionV',delta.y]]){
            if(!mm)continue
            const position=first(box,wp,axis)
            const offset=position && first(position,wp,'posOffset')
            if(!offset)throw Error(title+': задайте в Word абсолютное положение рисунка для смещения.')
            const value=Number(offset.textContent)+Math.round(mm*36000)
            if(Math.abs(value)>2147483647)throw Error(title+': слишком большое смещение.')
            offset.textContent=String(value)
        }
        if(delta.angle){
            const transform=first(box,drawing+'/main','xfrm')
            if(!transform)throw Error(title+': не удалось определить поворот рисунка.')
            const angle=Number(transform.getAttribute('rot')||0)+Math.round(delta.angle*60000)
            const turn=360*60000
            transform.setAttribute('rot',String((angle%turn+turn)%turn))
        }
        info.setAttribute('descr',title)
        picture?.setAttribute('descr',title)
    }
}

// docx-preview applies tblPrEx to the tr and drops it when trPr follows.
// Resolve the row's grid on its cells, keeping explicit cell borders.
function applyRowBorders(xml,rows){
    const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    const originals=xml.getElementsByTagNameNS(word,'tr')
    if(originals.length!==rows.length)return
    const child=(node,key)=>Array.from(node?.children||[]).find(el=>el.localName===key && el.namespaceURI===word)
    const attr=(node,key)=>node.getAttributeNS(word,key)
    const types={single:'solid',double:'double',dashed:'dashed',dotted:'dotted',thick:'solid',dashSmallGap:'dashed'}
    rows.forEach((row,i)=>{
        const tr=originals[i]
        const borders=child(child(tr,'tblPrEx'),'tblBorders')
        if(!borders)return
        const cells=Array.from(tr.children).filter(el=>el.localName==='tc')
        if(cells.length!==row.children.length)return
        row.children.forEach((cell,j)=>{
            const own=child(child(cells[j],'tcPr'),'tcBorders')
            const style=cell.cssStyle??={}
            style['overflow-wrap']='anywhere'
            for(const side of ['top','bottom','left','right']){
                if(child(own,side))continue
                const inside=(side==='left' && j>0)||(side==='right' && j<cells.length-1)
                const edge=child(borders,inside?'insideV':side)
                if(!edge)continue
                const type=attr(edge,'val')
                const color=attr(edge,'color')
                const ink=/^[a-f0-9]{6}$/i.test(color)?'#'+color:'black'
                if(type==='nil'||type==='none')style['border-'+side]='none'
                else if(types[type])style['border-'+side]=((Number(attr(edge,'sz'))||4)/8)+'pt '+types[type]+' '+ink
            }
        })
    })
}

// Сопоставляем рисунки в пределах части DOCX. Один файл может использоваться
// разными рисунками, поэтому учитываем и порядок повторов одного r:embed.
export async function renderTemplate(source,target,options){
    const {parseAsync,renderDocument}=await import('docx-preview')
    const doc=await parseAsync(source,{...options,keepOrigin:true})
    const slots=[]
    for(const part of doc.parts){
        const root=part.body || part.rootElement
        if(!root || !part._xmlDocument)continue
        const byId=new Map()
        for(const entry of drawings(part._xmlDocument)){
            if(!byId.has(entry.id))byId.set(entry.id,[])
            byId.get(entry.id).push(entry)
        }
        const rows=[]
        function tag(element){
            if(element.type==='row')rows.push(element)
            if(element.type==='image'){
                const entry=byId.get(element.src)?.shift()
                const key=entry?.key
                const floating=entry?.box.localName==='anchor' &&
                    !!first(entry.box,drawing+'/wordprocessingDrawing','wrapNone')
                if(key || floating){
                    const className='brm-photo-'+slots.length
                    const behind=['1','true'].includes(entry.box.getAttribute('behindDoc'))
                    slots.push({key,className,floating,behind})
                    element.className=className
                }
            }
            element.children?.forEach(tag)
        }
        tag(root)
        applyRowBorders(part._xmlDocument,rows)
    }
    target.replaceChildren(...await renderDocument(doc,options))
    const result=new Map()
    for(const {key,className,floating,behind} of slots){
        const images=target.querySelectorAll('img.'+className)
        if(key && !images.length)throw Error('Не удалось найти фото в предпросмотре')
        if(markTitle(key) || floating){
            for(const image of images){
                if(markTitle(key))image.dataset.wordMark=key
                const holder=image.parentElement
                const paragraph=image.closest('p')
                if(!floating || !paragraph || holder.tagName!=='DIV')continue
                // У inline-block даже при нулевой высоте рисунок меняет базовую линию текста.
                // Оставляем смещения Word на контейнере относительно начала абзаца.
                paragraph.style.position='relative'
                const layer=paragraph.closest('td') || paragraph.closest('section')
                if(layer)layer.style.isolation='isolate'
                holder.style.position='absolute'
                holder.style.zIndex=behind?'-1':'1'
                holder.style.pointerEvents='none'
            }
            if(!key || markTitle(key))continue
        }
        if(!result.has(key))result.set(key,{name:key,hits:[]})
        for(const img of images){
            img.dataset.original=img.src
            img.classList.add('brm-field')
            result.get(key).hits.push([img])
        }
    }
    layoutFixedTables(doc.documentPart._xmlDocument,target)
    return [...result.values()]
}

export async function readPhoto(blob){
    if(!blob || blob.size>10*1024*1024)throw Error('Выберите изображение до 10 МБ.')
    const url=URL.createObjectURL(blob)
    try{
        const image=new Image()
        image.src=url
        await image.decode()
        if(!image.naturalWidth || image.naturalWidth*image.naturalHeight>40000000)throw Error()
        return image
    }catch{
        URL.revokeObjectURL(url)
        throw Error('Не удалось открыть фото. Используйте JPG, PNG или WebP.')
    }
}

// Кадрируем по центру без растягивания, сохраняя исходные размеры рамки Word.
function crop(image,extent){
    const ratio=Number(extent?.getAttribute('cx'))/Number(extent?.getAttribute('cy'))
    if(!Number.isFinite(ratio) || ratio<=0)throw Error('Не удалось определить размер фотографии в Word.')
    const w=image.naturalWidth,h=image.naturalHeight
    const width=Math.min(w,h*ratio),height=width/ratio
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,1800/Math.max(width,height))
    canvas.width=Math.max(1,Math.round(width*scale))
    canvas.height=Math.max(1,Math.round(height*scale))
    canvas.getContext('2d').drawImage(image,(w-width)/2,(h-height)/2,width,height,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]
}

export async function replacePhotos(zip,path,doc,photos,used,preview=false){
    const slots=drawings(doc).filter(entry=>entry.key && !entry.kind)
    if(!slots.length)return
    const relPath='word/_rels/'+path.split('/').pop()+'.rels'
    const parser=new DOMParser(),serializer=new XMLSerializer()
    const rels=parser.parseFromString(await zip.file(relPath).async('string'),'application/xml')
    const types=parser.parseFromString(await zip.file('[Content_Types].xml').async('string'),'application/xml')
    const links=Array.from(rels.documentElement.children)
    const old=new Set()
    let n=0
    for(const {key,blip,info,picture,id,extent} of slots){
        const image=photos.get(key)
        if(!image && preview)continue
        if(!image)throw Error('Не заполнено фото {{'+key.slice(6)+'}}.')
        const original=links.find(link=>link.getAttribute('Id')===id)
        if(!original)throw Error('Не найдена связь рисунка в Word.')
        old.add(original)
        do{n++}while(zip.file('word/media/photo'+n+'.png') || links.some(link=>link.getAttribute('Id')==='photo'+n))
        const target='media/photo'+n+'.png'
        zip.file('word/'+target,crop(image,extent),{base64:true})
        const link=original.cloneNode(false)
        link.setAttribute('Id','photo'+n)
        link.setAttribute('Target',target)
        rels.documentElement.append(link)
        blip.setAttributeNS(ns,'r:embed','photo'+n)
        info.setAttribute('descr','Фото')
        picture?.setAttribute('descr','Фото')
        first(blip.parentNode,drawing+'/main','srcRect')?.remove()
        const type=types.createElementNS(types.documentElement.namespaceURI,'Override')
        type.setAttribute('PartName','/word/'+target)
        type.setAttribute('ContentType','image/png')
        types.documentElement.append(type)
        used.add(key)
    }
    for(const link of old){
        const id=link.getAttribute('Id')
        if(!Array.from(doc.getElementsByTagName('*')).some(el=>Array.from(el.attributes).some(a=>a.namespaceURI===ns && a.value===id)))link.remove()
    }
    zip.file(relPath,serializer.serializeToString(rels))
    for(const link of old){
        if(link.parentNode)continue
        const file=link.getAttribute('Target').split('/').pop()
        const refs=Object.keys(zip.files).filter(p=>p.endsWith('.rels'))
        let referenced=false
        for(const ref of refs){
            if((await zip.file(ref).async('string')).includes('/'+file)){referenced=true;break}
        }
        if(!referenced){
            zip.remove('word/media/'+file)
            for(const type of Array.from(types.documentElement.children)){
                if(type.getAttribute('PartName')==='/word/media/'+file)type.remove()
            }
        }
    }
    zip.file('[Content_Types].xml',serializer.serializeToString(types))
}

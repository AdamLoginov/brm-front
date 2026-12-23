const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const children=(node,name)=>Array.from(node?.children || []).filter(el=>el.namespaceURI===word && el.localName===name)
const child=(node,name)=>children(node,name)[0]
const attr=(node,name='val')=>node?.getAttributeNS(word,name)

function layoutParagraph(xml,p){
    const props=child(xml,'pPr')
    const sizes=children(xml,'r').filter(r=>child(r,'t')?.textContent).map(r=>Number(attr(child(child(r,'rPr'),'sz'))) || 0)
    // У фрагментов без w:sz остаётся размер базового стиля документа.
    const size=(sizes.length?(sizes.includes(0)?0:Math.max(...sizes)):Number(attr(child(child(props,'rPr'),'sz'))))/2
    if(size)p.style.fontSize=size+'pt'
    if(!attr(child(props,'spacing'),'line') && !p.style.lineHeight){
        p.style.lineHeight='1.15'
        p.style.minHeight='1lh'
    }
    // Word отсчитывает смещение от края колонки независимо от отступа абзаца.
    for(const holder of p.querySelectorAll('div')){
        if(holder.style.position==='absolute' && holder.style.left){
            holder.style.left='calc('+holder.style.left+' - '+(p.style.marginInlineStart || '0pt')+')'
        }
    }
}

function splitBefore(table){
    const article=table.parentElement
    const section=article.parentElement
    let prev=table.previousElementSibling
    while(prev?.tagName==='P' && !prev.textContent.trim() && !prev.querySelector('img,svg'))prev=prev.previousElementSibling
    if(prev?.tagName!=='TABLE')return
    const page=section.cloneNode(false)
    const body=article.cloneNode(false)
    for(const el of section.children)page.append(el===article?body:el.cloneNode(true))
    while(table.nextSibling)body.append(table.nextSibling)
    body.prepend(table)
    section.after(page)
}

export function layoutFixedTables(xml,target){
    const originals=children(xml?.getElementsByTagNameNS(word,'body')[0],'tbl')
    const tables=target.querySelectorAll('section.docx > article > table')
    if(tables.length!==originals.length)return
    tables.forEach((table,i)=>{
        const source=originals[i]
        const rows=children(source,'tr')
        const heights=rows.map(row=>child(child(row,'trPr'),'trHeight'))
        if(!rows.length || rows.length!==table.rows.length ||
            !heights.every(h=>attr(h,'hRule')==='exact' && Number(attr(h))>0))return
        const firstP=child(child(rows[0],'tc'),'p')
        if(firstP?.getElementsByTagNameNS(word,'lastRenderedPageBreak').length)splitBefore(table)
        let next=source.nextElementSibling
        let filler=table.nextElementSibling
        while(next?.localName==='p' && filler?.tagName==='P' && !filler.textContent.trim() && !filler.children.length){
            layoutParagraph(next,filler)
            next=next.nextElementSibling
            filler=filler.nextElementSibling
        }
        const props=child(source,'tblPr')
        const width=children(child(source,'tblGrid'),'gridCol').reduce((n,col)=>n+Number(attr(col,'w')),0)/20
        if(width && attr(child(props,'jc'))==='center'){
            table.style.width=width+'pt'
            table.style.tableLayout='fixed'
            table.style.marginLeft='calc(50% - '+width/2+'pt)'
        }
        rows.forEach((row,j)=>{
            const cells=children(row,'tc')
            const tr=table.rows[j]
            if(cells.length!==tr.cells.length)return
            const height=Number(attr(heights[j]))/20
            tr.style.height=height+'pt'
            cells.forEach((cell,k)=>{
                const td=tr.cells[k]
                if(td.rowSpan!==1)return
                const paragraphs=children(cell,'p')
                const rendered=td.querySelectorAll(':scope > p')
                if(rendered.length===paragraphs.length)rendered.forEach((p,n)=>layoutParagraph(paragraphs[n],p))
                if(!child(props,'tblCellMar') && !child(child(cell,'tcPr'),'tcMar'))td.style.padding='0 5.4pt'
                td.style.boxSizing='border-box'
                // Для HTML высота tr является минимумом. Ограничиваем содержимое ячейки.
                const box=td.ownerDocument.createElement('div')
                box.style.height=Math.max(0,height-0.75)+'pt'
                box.style.overflow='clip'
                box.style.overflowClipMargin='5.4pt'
                box.style.position='relative'
                box.append(...td.childNodes)
                td.append(box)
            })
        })
    })
}

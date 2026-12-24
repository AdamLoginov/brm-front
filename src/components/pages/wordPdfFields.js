// Координаты в системе PDF.js, до пользовательского масштаба.
export async function fieldBoxes(pdf,page,view,fields,hits,el){
    const norm=s=>s.replace(/\s+/gu,'').toLowerCase()
    const keys=new Map(fields.map(f=>[norm(f.name),f]))
    const next=key=>{
        const i=hits.get(key)||0
        hits.set(key,i+1)
        return i
    }
    function box(field,index,x,y,w,h,angle=0){
        const button=document.createElement('button')
        button.type='button'
        button.dataset.key=field.name
        button.dataset.index=index
        button.title=field.title
        button.setAttribute('aria-label',field.title)
        Object.assign(button.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',transformOrigin:'0 0',transform:'rotate('+angle+'rad)'})
        el.append(button)
    }
    const content=await page.getTextContent()
    let text=''
    const runs=[]
    for(const item of content.items){
        if(!item.str)continue
        const start=text.length
        text+=item.str
        runs.push({item,start,end:text.length})
    }
    const ctx=document.createElement('canvas').getContext('2d')
    for(const match of text.matchAll(/\{\s*\{([^{}]+)\}\s*\}/gu)){
        const field=keys.get(norm(match[1]))
        if(!field)continue
        const index=next(field.name)
        for(const {item,start,end} of runs){
            if(end<=match.index || start>=match.index+match[0].length)continue
            const style=content.styles[item.fontName]
            const [a,b,c,d,x,y]=pdf.Util.transform(view.transform,item.transform)
            const height=Math.hypot(c,d),angle=Math.atan2(b,a)
            ctx.font='100px '+(style?.fontFamily || 'serif')
            const ratio=item.width*view.scale/(ctx.measureText(item.str).width||1)
            const offset=i=>ctx.measureText(item.str.slice(0,Math.max(0,i-start))).width*ratio
            const left=offset(match.index),width=offset(match.index+match[0].length)-left
            const up=height*(style?.ascent || 0.85)
            if(width>0)box(field,index,x+left*Math.cos(angle)+up*Math.sin(angle),y+left*Math.sin(angle)-up*Math.cos(angle),width,height,angle)
        }
    }
    const images=fields.filter(f=>f.width)
    if(!images.length)return
    const ops=await page.getOperatorList()
    const stack=[]
    let matrix=view.transform
    for(let i=0;i<ops.fnArray.length;i++){
        const op=ops.fnArray[i]
        if(op===pdf.OPS.save)stack.push(matrix)
        if(op===pdf.OPS.restore && stack.length)matrix=stack.pop()
        if(op===pdf.OPS.transform)matrix=pdf.Util.transform(matrix,ops.argsArray[i])
        if(op!==pdf.OPS.paintImageXObject && op!==pdf.OPS.paintInlineImageXObject)continue
        const [a,b,c,d,x,y]=matrix
        const w=Math.hypot(a,b),h=Math.hypot(c,d)
        const field=images.find(f=>(hits.get(f.name)||0)<f.count && Math.abs(w-f.width)<2 && Math.abs(h-f.height)<2)
        if(field)box(field,next(field.name),x+c,y+d,w,h,Math.atan2(b,a))
    }
}

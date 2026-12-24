// A row containing {{т1.1}}, {{т1.2}}, ... is the prototype for table 1.
export function tableId(key){
    return /^[тt](\d+)\.\d+$/i.exec(key)?.[1]
}

function column(key,title,index,initial,actions,names){
    const normalized=title.toLowerCase().replace(/[\s.]/g,'')
    const action=actions?.[key]
    const auto=action==='system.row_number'
    const source=action?.startsWith('employee.')?action:!action && normalized.startsWith('фио')?'employee.full_name':
        !action && /^(должность|профессия)/.test(normalized)?'employee.profession':''
    let label=title
    if(normalized.includes('подразделения'))label='Подразделение'
    if(normalized.startsWith('результатпроверки'))label='Результат проверки'
    if(normalized.startsWith('причинапроверки'))label='Причина проверки'
    return {key,index,label:names?.[key]||label||'Столбец '+(index+1),initial,auto,source,date:action==='system.date'}
}

export function inspectRows(fields,actions,names,photos=[]){
    const groups=new Map()
    for(const field of fields){
        const id=tableId(field.name)
        if(!id)continue
        for(const parts of field.hits){
            const tr=parts[0]?.closest('tr')
            if(!tr)continue
            if(!groups.has(id))groups.set(id,{id,tr,columns:[],copies:[]})
            const group=groups.get(id)
            if(group.tr!==tr)throw Error('Разместите поля таблицы '+id+' в одной строке.')
            parts.forEach((mark,i)=>{
                mark.dataset.column=field.name
                if(!i)mark.dataset.first='1'
            })
        }
    }
    for(const field of photos){
        const group=groups.get(tableId(field.name.slice(6)))
        if(!group || actions?.[field.name]!=='employee.photo')continue
        if(!field.hits.every(([img])=>img.closest('tr')===group.tr))continue
        for(const [img] of field.hits){
            img.dataset.rowPhoto=field.name
            img.dataset.placeholder=img.src
        }
        group.columns.push({key:field.name,photo:true,source:'employee.photo',initial:'',label:'Фото сотрудника'})
    }
    const result=[...groups.values()]
    if(new Set(result.map(g=>g.tr)).size!==result.length)throw Error('Укажите один номер таблицы для каждой строки.')
    for(const {tr,columns} of result){
        const header=tr.closest('table').rows[tr.rowIndex-1]
        Array.from(tr.cells).forEach((cell,index)=>{
            const title=header?.cells[index]?.textContent.trim()||''
            const keys=new Set(Array.from(cell.querySelectorAll('mark[data-column]'),m=>m.dataset.column))
            for(const key of keys){
                if(!columns.some(c=>c.key===key))columns.push(column(key,title,index,'',actions,names))
            }
            // Plain preset cells (department, result, etc.) may be overridden per row.
            if(!cell.querySelector('mark,img,table,br') && cell.querySelectorAll('p').length===1 && cell.textContent.trim()){
                columns.push(column('@'+index,title,index,cell.textContent.trim()))
            }
        })
    }
    return result
}

export function displayRows(group,rows,photos){
    const {tr,columns,copies}=group
    while(copies.length>rows.length-1 && copies.length)copies.pop().remove()
    while(copies.length<rows.length-1){
        const copy=tr.cloneNode(true)
        ;(copies.at(-1)||tr).after(copy)
        copies.push(copy)
    }
    rows.forEach((values,i)=>{
        const row=i?copies[i-1]:tr
        for(const img of row.querySelectorAll('img[data-row-photo]')){
            img.src=photos?.get(values[img.dataset.rowPhoto])?.src || img.dataset.placeholder
            img.style.objectFit='cover'
        }
        for(const mark of row.querySelectorAll('mark[data-column]')){
            const key=mark.dataset.column
            mark.textContent=mark.dataset.first?(values[key]||'{{'+key+'}}'):''
        }
        for(const c of columns){
            if(!c.key.startsWith('@'))continue
            const cell=row.cells[c.index]
            const text=cell.querySelector('p span')||cell.querySelector('p')
            if(cell.textContent.trim()!==values[c.key]){
                const paragraph=cell.querySelector('p')
                if(text!==paragraph)paragraph.replaceChildren(text)
                text.textContent=values[c.key]
            }
        }
    })
}

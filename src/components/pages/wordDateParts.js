const monthNames=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']

export function datePart(key){
    const match=/^д(\d+)\.([123])$/i.exec(key)
    if(match)return {group:'д'+match[1],part:Number(match[2])}
}

export function dateGroups(keys,actions,names){
    const groups=new Map()
    for(const key of keys){
        const info=datePart(key)
        if(!info)continue
        if(!groups.has(info.group))groups.set(info.group,{keys:[],format:'system.parts_numeric_full',label:''})
        const group=groups.get(info.group)
        group.keys.push(key)
        if(actions?.[key]?.startsWith('system.parts_'))group.format=actions[key]
        if(names?.[key])group.label=names[key]
    }
    return groups
}

export function datePiece(iso,part,format){
    if(!iso)return ''
    const [year,month,day]=iso.split('-')
    if(part===1)return day
    if(part===2)return format.includes('_words_')?monthNames[Number(month)-1]:month
    return format.endsWith('_short')?year.slice(-2):year
}

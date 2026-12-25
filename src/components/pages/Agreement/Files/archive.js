import api from '../../../../api'
export const ext = name => name.split('.').pop().toLowerCase()
export const date = value => value ? value.slice(0,10).split('-').reverse().join('.') : '—'
export const size = n => n<1024 ? n+' Б' : (n<1048576?n/1024:n/1048576).toLocaleString('ru',{maximumFractionDigits:1})+(n<1048576?' КБ':' МБ')
export const icon = name => {
    const type=ext(name)
    if (['jpg','jpeg','png','webp'].includes(type)) return 'bi-file-image text-info'
    if (['doc','docx','odt','rtf'].includes(type)) return 'bi-file-word text-primary'
    if (['xls','xlsx','xlsm','ods','csv'].includes(type)) return 'bi-file-excel text-success'
    if (['zip','rar','7z'].includes(type)) return 'bi-file-zip text-warning'
    if (type==='pdf') return 'bi-file-pdf text-danger'
    if (['ppt','pptx'].includes(type)) return 'bi-file-ppt text-danger'
    return 'bi-file-earmark-text text-secondary'
}
export const message = e => typeof e.response?.data==='string' ? e.response.data : 'Не удалось выполнить операцию. Повторите попытку.'
export const original = async (base,id,n,signal) => (await api.get(base+'/'+id+'/versions/'+n+'/download',{responseType:'blob',signal})).data
export function save(blob,name){
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download=name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

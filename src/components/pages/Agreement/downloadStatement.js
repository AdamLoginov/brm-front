// новый код chat: скачивание сохранённой версии из документа и списка
import api from '../../../api';
export async function downloadStatement(base,id){
    const {data,headers}=await api.get(base+'/'+id+'/excel',{responseType:'blob'});
    // новый код chat: сервер задаёт то же имя, что и у ведомости в архиве.
    const encoded=headers['content-disposition']?.match(/filename\*=utf-8''([^;]+)/i);
    saveBlob(data,encoded ? decodeURIComponent(encoded[1]) : 'Ведомость объемов работ.xlsx');
}
// новый код chat: загружаем файлы через авторизованный API
export async function downloadStatementExport(base,mode,shop){
    const {data}=await api.get(base+'/export',{params:{mode,shop},responseType:'blob'});
    saveBlob(data,mode==='zip'?'Ведомости по цехам.zip':'Ведомости — '+shop+'.xlsx');
}
function saveBlob(data,name){
    const url=URL.createObjectURL(data), link=document.createElement('a');
    link.href=url;
    link.download=name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

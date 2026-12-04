// новый код chat: единая выгрузка акта из таблицы и страницы документа
import api from '../../../api';
export async function downloadAct(base,act){
    const {data}=await api.get(base+'/'+act.id+'/excel',{responseType:'blob'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(data);
    link.download='Акт № '+act.number+'.xlsx';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

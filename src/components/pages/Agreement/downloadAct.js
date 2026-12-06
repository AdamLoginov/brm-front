// новый код chat: единая выгрузка акта из таблицы и страницы документа
import api from '../../../api';
export async function downloadAct(base,act){
    const {data}=await api.get(base+'/'+act.id+'/excel',{responseType:'blob'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(data);
    // новый код chat: объект приходит в снимке акта или в строке списка.
    const object=act.snapshot?.object ?? act.object;
    const name=['Акт выполненых работ №',act.number,object].filter(Boolean).join(' ');
    link.download=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'')+'.xlsx';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

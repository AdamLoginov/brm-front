// новый код chat: BRM-2, глобальная занятость офиса без раскрытия скрытого договора.
import { ref, onMounted, onBeforeUnmount } from 'vue';
import api from '../api';

export function useAgreementOffice(form, agreementId = null) {
 const canSelectOffice=ref(false);
 let timer,active=true,pending=false;
 async function refreshOffice(){
  if(pending)return;
  pending=true;
  try{
   const {data}=await api.get('/agreement-office-availability',{params:agreementId?{agreement_id:agreementId}:undefined});
   if(active){canSelectOffice.value=data.can_select===true;if(!canSelectOffice.value)form.is_office=false;}
  }catch{if(active)canSelectOffice.value=false;}finally{pending=false;}
 }
 onMounted(()=>{refreshOffice();timer=setInterval(refreshOffice,2000);window.addEventListener('focus',refreshOffice);});
 onBeforeUnmount(()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refreshOffice);});
 return {canSelectOffice,refreshOffice};
}

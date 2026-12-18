// --------- новый код chat: общая лента, счётчик и проверка без перезагрузки страницы
import { reactive } from 'vue';
import api from '../api';
export const notificationsState = reactive({items:[],unread:0,total:0,page:1,pageSize:50,loading:false,busy:false,error:'',toastItems:[],toastOwner:''});
let toastVersion = 0; // новый код chat: защита очереди при смене пользователя
let subscribers = 0, timer = null, version = 0, owner = '';
// Продление сессии обновляет токен, но не меняет владельца ленты.
const notificationOwner = () => {
    const token = localStorage.getItem('user-token');
    return token ? localStorage.getItem('user-id') || token : '';
};
const errorText = error => typeof error.response?.data === 'string' ? error.response.data.trim() : 'Не удалось обновить уведомления.';
const reset = () => { toastVersion++; version++; owner=''; Object.assign(notificationsState,{items:[],unread:0,total:0,page:1,loading:false,busy:false,error:'',toastItems:[],toastOwner:''}); };
export const refreshNotifications = async(page = notificationsState.page, force = false) => {
    const currentOwner = notificationOwner();
    if (!currentOwner) { reset(); return; }
    if (currentOwner !== owner) { reset(); owner = currentOwner; page = 1; }
    if (notificationsState.loading && !force) return;
    const request = ++version;
    notificationsState.loading = true;
    try {
        const {data} = await api.get('/notifications',{params:{page}});
        if (request !== version || notificationOwner() !== currentOwner) return;
        Object.assign(notificationsState,{items:data.items || [],unread:data.unread,total:data.total,page:data.page,pageSize:data.page_size,error:''});
        refreshToastQueue(currentOwner); // новый код chat: очередь независима от открытой страницы
    } catch (error) { if (request === version && notificationOwner() === currentOwner) notificationsState.error = errorText(error); }
    finally { if (request === version) notificationsState.loading = false; }
};
const refreshVisible = () => { if (!document.hidden) refreshNotifications(); };
export const startNotifications = () => {
    subscribers++;
    if (subscribers > 1) return;
    refreshNotifications();
    timer = window.setInterval(refreshVisible,30000);
    document.addEventListener('visibilitychange',refreshVisible);
    window.addEventListener('focus',refreshVisible);
};
export const stopNotifications = () => {
    subscribers = Math.max(0,subscribers-1);
    if (subscribers) return;
    window.clearInterval(timer); timer=null;
    document.removeEventListener('visibilitychange',refreshVisible);
    window.removeEventListener('focus',refreshVisible);
    reset();
};
export const readNotifications = (id = null) => changeNotification(id, false);
export const deleteNotification = id => changeNotification(id, true);
const changeNotification = async(id, remove) => {
    if (notificationsState.busy) return;
    const currentOwner = notificationOwner();
    notificationsState.busy=true; notificationsState.error='';
    try {
        if (remove) await api.delete(`/notifications/${id}`);
        else await api.post(id === null ? '/notifications/read-all' : `/notifications/${id}/read`);
        if (notificationOwner() === currentOwner) {
            toastVersion++;
            if (remove) {
                const item = notificationsState.items.find(row => row.ID === id);
                if (item) {
                    notificationsState.items = notificationsState.items.filter(row => row.ID !== id);
                    notificationsState.total--;
                    if (!item.read_at) notificationsState.unread--;
                }
            }
            notificationsState.toastItems = id === null ? [] : notificationsState.toastItems.filter(item => String(item.ID) !== String(id)); // новый код chat
            await refreshNotifications(notificationsState.page,true);
        }
    } catch (error) { if (notificationOwner() === currentOwner) notificationsState.error=errorText(error); }
    finally { if (notificationOwner() === currentOwner) notificationsState.busy=false; }
};
// --------- конец нового кода chat


// --------- новый код chat: непрочитанные уведомления со всех страниц, свежие первыми
const refreshToastQueue = async currentOwner => {
    const request = ++toastVersion;
    const user = localStorage.getItem('user-id') || '';
    if (!user) return;
    try {
        const items = [];
        let page = 1, pages = 1;
        do {
            const {data} = await api.get('/notifications', {params:{page}});
            if (request !== toastVersion || notificationOwner() !== currentOwner) return;
            items.push(...(data.items || []).filter(item => !item.read_at));
            pages = Math.ceil(data.total / data.page_size);
            page++;
        } while (page <= pages);
        notificationsState.toastOwner = user;
        notificationsState.toastItems = [...new Map(items.map(item => [item.ID, item])).values()].sort((a,b) => b.ID-a.ID);
    } catch {
        // Основная лента сообщает о сетевых ошибках; уже показанные toast сохраняются.
    }
};

// Поиск выполняется по свежей ленте: новые события могли сместить номер страницы.
export const locateNotification = async id => {
    const currentOwner = notificationOwner();
    let page = 1, pages = 1;
    do {
        const {data} = await api.get('/notifications', {params:{page}});
        if (notificationOwner() !== currentOwner) return null;
        if ((data.items || []).some(item => String(item.ID) === String(id))) return data.page;
        pages = Math.ceil(data.total / data.page_size);
        page++;
    } while (page <= pages);
    return null;
};
// --------- конец нового кода chat

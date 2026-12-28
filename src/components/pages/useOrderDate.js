import {ref,onBeforeUnmount} from 'vue'
import {dateKey} from './orderSummary'

export function useOrderDate(){
    const today=ref(dateKey(new Date()))
    let timer
    function refresh(){
        clearTimeout(timer)
        const now=new Date()
        today.value=dateKey(now)
        const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
        timer=setTimeout(refresh,midnight-now+100)
    }
    refresh()
    document.addEventListener('visibilitychange',refresh)
    onBeforeUnmount(()=>{
        clearTimeout(timer)
        document.removeEventListener('visibilitychange',refresh)
    })
    return today
}

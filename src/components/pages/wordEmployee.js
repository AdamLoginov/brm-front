import petrovich from 'petrovich'

export const nameCases=[
    ['', 'Именительный', 'Иванов Иван Иванович'],
    ['genitive', 'Родительный', 'Иванова Ивана Ивановича'],
    ['dative', 'Дательный', 'Иванову Ивану Ивановичу'],
    ['accusative', 'Винительный', 'Иванова Ивана Ивановича'],
    ['instrumental', 'Творительный', 'Ивановым Иваном Ивановичем'],
    ['prepositional', 'Предложный', 'Иванове Иване Ивановиче'],
]
export const isNameField=id=>/^employee\.(full_name|surname|name|middle_name|initials)$/.test(id)

export const employeeFields = [
    ['full_name', 'ФИО полностью'],
    ['surname', 'Фамилия'],
    ['name', 'Имя'],
    ['middle_name', 'Отчество'],
    ['initials', 'Фамилия и инициалы'],
    ['date_of_birth', 'Дата рождения'],
    ['place_of_residence', 'Место проживания'],
    ['marital_status', 'Семейное положение'],
    ['phone', 'Телефон'],
    ['phones', 'Все телефоны'],
    ['email', 'Электронная почта'],
    ['pasport_serial', 'Серия паспорта'],
    ['pasport_number', 'Номер паспорта'],
    ['snils', 'СНИЛС'],
    ['profession', 'Профессия'],
    ['specializations', 'Специализации'],
    ['experience', 'Опыт работы'],
    ['education', 'Образование'],
    ['status', 'Статус сотрудника'],
    ['start_date', 'Дата приёма'],
    ['dismissal_date', 'Дата увольнения'],
    ['officially_employed', 'Официальное трудоустройство'],
    ['employment_order_number', 'Номер приказа'],
    ['employment_order_date', 'Дата приказа'],
    ['is_itr', 'ИТР'],
    ['agreement_name', 'Договор'],
    ['agreement_number', 'Номер договора'],
    ['salary_rate', 'Ставка за смену'],
    ['monthly_salary_kopecks', 'Официальная зарплата за месяц'],
    ['has_alimony', 'Алименты'],
    ['clothing_size', 'Размер одежды'],
    ['shoe_size', 'Размер обуви'],
    ['height_cm', 'Рост, см'],
].map(([key,name])=>({id:'employee.'+key,name}))

export function fullName(card){
    return [card.surname,card.name,card.middle_name].filter(Boolean).join(' ')
}

function nameValues(card){
    return {
        full_name:fullName(card),
        initials:[card.surname,...[card.name,card.middle_name].filter(Boolean).map(s=>s[0]+'.')].filter(Boolean).join(' '),
        surname:card.surname, name:card.name, middle_name:card.middle_name
    }
}

export function employeeValues(card,rate){
    const phones=[...new Set([card.phone,...(card.phones || [])].filter(Boolean))]
    const values={
        ...card,
        ...nameValues(card),
        phone:phones[0],
        phones:phones.join(', '),
        specializations:card.specializations?.map(s=>s.name).join(', '),
        status:card.status?'Уволен':'Работает',
        agreement_name:card.agreement?.name,
        agreement_number:card.agreement?.number,
        salary_rate:rate ?? card.salary_rate,
        monthly_salary_kopecks:card.monthly_salary_kopecks==null?'':(card.monthly_salary_kopecks/100).toLocaleString('ru-RU',{minimumFractionDigits:2})
    }
    const result=Object.fromEntries(employeeFields.map(({id})=>{
        const key=id.slice('employee.'.length)
        const value=values[key]
        let text=typeof value==='boolean'?(value?'Да':'Нет'):String(value??'').trim()
        if(key.endsWith('_date') || key==='date_of_birth'){
            text=text.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/,'$3.$2.$1')
        }
        return [id,text || '—']
    }))
    const person={last:card.surname?.trim() || '',first:card.name?.trim() || '',middle:card.middle_name?.trim() || ''}
    if(petrovich.detect_gender(person.middle)==='androgynous'){
        if(/(ова|ева|ёва|ина|ская|цкая)$/i.test(person.last))person.gender='female'
        else if(/(ов|ев|ёв|ин|ский|цкий)$/i.test(person.last))person.gender='male'
    }
    for(const [suffix] of nameCases.slice(1)){
        const {last,first,middle}=petrovich(person,suffix)
        const forms=nameValues({surname:last,name:first,middle_name:middle})
        for(const [key,value] of Object.entries(forms))result['employee.'+key+'.'+suffix]=value || '—'
    }
    return result
}

// --------- новый код chat: разделы для карточки договора и верхней панели
export const selectedWorkOrderBookKey = Symbol('selectedWorkOrderBook');

export const navigationGroups = [
    {
        title: 'Работы и склад',
        items: [
            {label: 'Книга наряд-заданий', route: 'agreement-work-orders', icon: 'bi-journal-text'},
            {label: 'Работы', route: 'agreement-work-order-positions', icon: 'bi-file-earmark-spreadsheet', monthlyReport: true},
            {label: 'Перечень работ', route: 'agreement-work-list', icon: 'bi-list-check'},
            {label: 'Выполнение', route: 'agreement-documents', icon: 'bi-folder2-open'}, // новый код chat
            {label: 'Склад', route: 'agreement-warehouse', icon: 'bi-box-seam'},
            {label: 'Табель по книге', route: 'agreement-work-order-timesheet', icon: 'bi-calendar3', monthlyReport: true},
            {label: 'План работ', route: 'agreement-work-plan', icon:'bi-bar-chart-steps'},
        ],
    },
    {
        title: 'Контакты и документы',
        items: [
            {label: 'Контакты', route: 'agreement-contacts', icon: 'bi-person-lines-fill'},
            {label: 'Документы', route: 'agreement-files', icon: 'bi-folder2-open'},
        ],
    },
    {
        title: 'Табель и расчёты',
        items: [
            {label: 'Табель', route: 'agreement-timesheet-detail', icon: 'bi-calendar3'},
            {label: 'Суточные', route: 'agreement-daily-allowance', icon: 'bi-calendar-check'},
            {label: 'Начисления', route: 'agreement-salary-accruals', icon: 'bi-calculator'},
            {label: 'Авансы', route: 'agreement-salary-advances', icon: 'bi-wallet2'},
            {label: 'Алименты', route: 'agreement-salary-alimony', icon: 'bi-person-heart'},
            {label: 'Премии', route: 'agreement-salary-bonuses', icon: 'bi-award'},
            {label: 'Штрафы', route: 'agreement-salary-penalties', icon: 'bi-exclamation-circle'},
            {label: 'Долги', route: 'agreement-salary-debts', icon: 'bi-arrow-left-right'},
            {label: 'Расходы', route: 'expenses', icon: 'bi-receipt'},
        ],
    },
    {
        title: 'Заказы и товары',
        items: [
            {label: 'Заказы', route: 'orders', icon: 'bi-cart3'},
            {label: 'Товары', route: 'order-products', icon: 'bi-box-seam'},
        ],
    },
];
// --------- конец нового кода chat

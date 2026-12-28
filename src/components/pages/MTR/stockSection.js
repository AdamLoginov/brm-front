import { useRoute } from 'vue-router'

export function useStockSection() {
    return useRoute().meta.mtrMaterials
        ? { item: 'материал', plural: 'Материалы', categories: 'Категории материалов', path: '/mtr-materials', categoryPath: '/mtr-material-categories' }
        : { item: 'расходник', plural: 'Расходники', categories: 'Категории расходников', path: '/consumables', categoryPath: '/consumable-categories' }
}

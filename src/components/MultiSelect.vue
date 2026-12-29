<template>
    <div ref="selectRef" class="multi-select">

        <!-- Основное поле -->
        <div class="form-select form-select-sm multi-select-control" :class="{ 'is-open': isOpen }" :aria-disabled="disabled" @click="toggleDropdown">
            <!-- Если что-то выбрано -->
            <!-- новый код chat: обычный текст выбранных значений в стиле Bootstrap select -->
            <span v-if="plainSelection && modelValue.length" class="multi-select-plain" :title="modelValue.map(getLabel).join(', ')">{{ modelValue.map(getLabel).join(', ') }}</span>
            <div v-else-if="modelValue.length" class="d-flex flex-wrap gap-1">
                <span v-for="id in modelValue" :key="id" class="badge text-bg-primary fw-normal align-items-center lh-1" style="font-size: 11px;">
                    {{ getLabel(id) }}
                    <span class="ms-1 remove" @click.stop="remove(id)"> × </span>
                </span>
            </div>
            <!-- Если ничего не выбрано -->
            <span v-else class="text-muted">
                {{ placeholder }}
            </span>
        </div>

        <!-- Выпадающий список -->
        <Teleport :to="(portal && selectRef?.closest('.modal')) || 'body'" :disabled="!portal">
        <div v-if="isOpen" ref="menuRef" class="multi-select-dropdown" :class="{'down-menu':openDown,'compact-scroll':compactScroll}" style="font-size: 14px;">
            <!-- Поиск -->
            <div v-if="searchable" class="mb-2">
                <input v-model="search" type="text" class="form-control form-control-sm" :placeholder="searchPlaceholder" @click.stop @keydown.enter.prevent> <!-- новый код chat: поиск не отправляет форму -->
            </div>

            <div v-if="multiple" class="form-check mb-2"> <!-- новый код chat: выбор всех только в множественном режиме -->
                <input :id="`${singleGroup}-all`" class="form-check-input" type="checkbox" :checked="isAllSelected" @change="toggleAll"> <!-- новый код chat: независимые списки на одной странице -->
                <label class="form-check-label" :for="`${singleGroup}-all`"> Выбрать все </label> <!-- новый код chat -->
            </div>

            <slot name="search-action" :query="search" :select="toggle" />
            <!-- Список -->
            <template v-for="(option,index) in filteredOptions" :key="option[valueKey]">
            <div v-if="groupLabel && (!index || groupLabel(option) !== groupLabel(filteredOptions[index-1]))" class="small fw-semibold text-secondary px-2 pt-2">{{ groupLabel(option) }}</div>
            <div class="multi-select-option" @click="toggle(option[valueKey])">
                <input :type="multiple ? 'checkbox' : 'radio'" :name="multiple ? undefined : singleGroup" class="form-check-input me-2" :checked="modelValue.includes(option[valueKey])" @click.stop @change="toggle(option[valueKey])"> <!-- новый код chat: один или несколько вариантов -->
                <span :title="openDown ? getOptionLabel(option) : undefined">
                    {{ getOptionLabel(option) }}
                </span>
            </div>

            </template>

            <!-- Ничего не найдено -->
            <div v-if="filteredOptions.length === 0" class="text-muted text-center py-2">
                Ничего не найдено
            </div>
        </div>
        </Teleport>
    </div>
</template>


<script setup>

import { ref, computed, onMounted, onBeforeUnmount, useId, watch } from 'vue' // новый код chat
import { createPopper } from '@popperjs/core'


const props = defineProps({
    disabled: Boolean,
    groupLabel: Function,
    compactScroll: Boolean,
    portal: Boolean, // вывод поверх ограничивающих контейнеров страницы
    menuMinWidth: { type: Number, default: 0 },
    openDown: Boolean,
    // новый код chat: включается только там, где выбранные значения нужны без тегов
    plainSelection: {
        type: Boolean,
        default: false
    },

    // новый код chat: прежнее поведение сохраняется по умолчанию
    multiple: {
        type: Boolean,
        default: true
    },

    modelValue: {
        type: Array,
        default: () => []
    },

    options: {
        type: Array,
        default: () => []
    },

    valueKey: {
        type: String,
        default: 'ID'
    },

    labelKey: {
        type: [String, Function],
        default: 'name'
    },
    // новый код chat: отдельный полный текст для поиска при сокращённой подписи
    searchKey: {
        type: [String, Function],
        default: null
    },

    placeholder: {
        type: String,
        default: 'Выбрать'
    },

    searchable: {
        type: Boolean,
        default: true
    },

    searchPlaceholder: {
        type: String,
        default: 'Поиск...'
    }

})

const emit = defineEmits([
    'update:modelValue'
])

const isOpen = ref(false)
const search = ref('')
const selectRef = ref(null)
// новый код chat: в финансовом окне список позиционируется относительно экрана
const menuRef = ref(null)
watch(menuRef, (menu, previous, onCleanup) => {
    const anchor = selectRef.value
    if (!menu || !anchor || (!props.portal && !anchor.closest('dialog.entry-window'))) return
    const resize = () => {
        const rect = anchor.getBoundingClientRect()
        menu.style.width = Math.max(rect.width, Math.min(props.menuMinWidth, window.innerWidth - 16)) + 'px'
        if (props.openDown) menu.style.maxHeight = Math.min(350, Math.max(0, window.innerHeight - rect.bottom - 10)) + 'px'
    }
    const body = props.openDown && anchor.closest('.modal-body')
    if (body) {
        // Освобождаем место под поиском и восемью строками в прокручиваемой форме.
        const gap = anchor.getBoundingClientRect().bottom + 296 - window.innerHeight
        if (gap > 0) {
            const shift = Math.min(gap, Math.max(0, anchor.getBoundingClientRect().top - body.getBoundingClientRect().top))
            body.style.setProperty('--picker-scroll-space', (body.scrollTop + body.clientHeight + shift) + 'px')
            body.classList.add('picker-scroll-space')
            body.scrollTop += shift
        }
    }
    resize()
    const popup = createPopper(anchor, menu, {
        strategy: 'fixed',
        placement: 'bottom-start',
        modifiers: [
            { name: 'offset', options: { offset: [0, 3] } },
            { name: 'flip', enabled: !props.openDown, options: { boundary: [], padding: 8, fallbackPlacements: ['top-start'] } },
            { name: 'menuSize', enabled: props.openDown, phase: 'beforeRead', fn: resize },
            { name: 'preventOverflow', options: { boundary: [], padding: 8 } }
        ]
    })
    const observer = new ResizeObserver(() => { resize(); popup.update() })
    observer.observe(anchor)
    onCleanup(() => {
        observer.disconnect()
        popup.destroy()
        if (body) {
            body.classList.remove('picker-scroll-space')
            body.style.removeProperty('--picker-scroll-space')
        }
    })
}, { flush: 'post' })
const singleGroup = useId() // новый код chat: независимые одиночные списки

// Открыть / закрыть
const toggleDropdown = () => {
    if (props.disabled) return
    isOpen.value = !isOpen.value

    if (!isOpen.value) {
        search.value = ''
    }
}

const selectAll = () => {
    const ids = props.options.map(
        option => option[props.valueKey]
    )

    emit('update:modelValue', ids)
}

const clearAll = () => {
    emit('update:modelValue', [])
}

const isAllSelected = computed(() => {
    return (
        props.options.length > 0 &&
        props.modelValue.length === props.options.length
    )
})

const toggleAll = () => {
    if (isAllSelected.value) {
        clearAll()
    } else {
        selectAll()
    }
}

// Выбор элемента
const toggle = (id) => {
    if (props.disabled) return
    // --------- новый код chat: одиночный выбор заменяет сотрудника и закрывает список
    if (!props.multiple) {
        emit('update:modelValue', [id])
        isOpen.value = false
        search.value = ''
        return
    }
    // --------- конец нового кода chat
    const selected = [...props.modelValue]
    const index = selected.indexOf(id)

    if (index !== -1) {
        selected.splice(index, 1)
    } else {
        selected.push(id)
    }
    emit('update:modelValue', selected)
}

// Удалить выбранный элемент
const remove = (id) => {
    emit(
        'update:modelValue',
        props.modelValue.filter(item => item !== id)
    )

}

// Получить название
const getLabel = (id) => {
    const option = props.options.find(
        item => item[props.valueKey] === id
    )
    if (!option) {
        return ''
    }
    return getOptionLabel(option)
}

// Получить отображаемый текст
const getOptionLabel = (option) => {
    if (typeof props.labelKey === 'function') {
        return props.labelKey(option)
    }
    return option[props.labelKey]
}

// Фильтрация
const filteredOptions = computed(() => {
    if (!search.value) {
        return props.options
    }
    const query = search.value.toLowerCase()
    return props.options.filter(option => {
        const searchLabel = typeof props.searchKey === 'function' ? props.searchKey(option) : option[props.searchKey] // новый код chat
        const label = props.searchKey ? `${getOptionLabel(option)} ${searchLabel || ''}` : getOptionLabel(option) // новый код chat
        return String(label)
            .toLowerCase()
            .includes(query)
    })
})

// Закрытие при клике вне
const handleClickOutside = (event) => {
    if (
        selectRef.value &&
        !selectRef.value.contains(event.target) &&
        !menuRef.value?.contains(event.target)
    ) {
        isOpen.value = false
        search.value = ''
    }
}

onMounted(() => {
    document.addEventListener(
        'click',
        handleClickOutside
    )
})

onBeforeUnmount(() => {
    document.removeEventListener(
        'click',
        handleClickOutside
    )
})

</script>


<style scoped>

.multi-select {
    position: relative;
    width: 100%;
}

/* новый код chat: выбранные значения без цветного фона и рамки тега */
.multi-select-plain { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--bs-body-color, #212529); }

.multi-select-control {
    min-height: 31px;
    height: auto;
    cursor: pointer;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    padding: 4px 30px 4px 8px;
    background-color: #fff;
}

.multi-select-control.is-open {
    border-color: #86b7fe;
    box-shadow: 0 0 0 .25rem rgba(13, 110, 253, .25);
}

.remove {
    cursor: pointer;
    font-size: 15px;
}

.remove:hover {
    opacity: .7;
}

.multi-select-dropdown {

    position: absolute;
    top: 100%;
    left: 0;
    z-index: 1000;
    width: 100%;
    margin-top: 2px;
    padding: 8px;
    background: #fff;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    box-shadow: 0 .5rem 1rem rgba(0, 0, 0, .15);
    max-height: 300px;
    overflow-y: auto;
}

.multi-select-option {
    display: flex;
    align-items: center;
    padding: 7px 8px;
    border-radius: 4px;
    cursor: pointer;
}

.compact-scroll { overflow-x:hidden; scrollbar-width:thin; scrollbar-color:#aab4c1 transparent; }
.compact-scroll::-webkit-scrollbar { width:5px; height:0; }
.compact-scroll::-webkit-scrollbar-thumb { background:#aab4c1; border-radius:8px; }
.compact-scroll .multi-select-option span { min-width:0; white-space:normal; overflow-wrap:anywhere; }
.compact-scroll .form-check-input { flex-shrink:0; }

.multi-select-option:hover {
    background-color: #f8f9fa;
}

.multi-select-option .form-check-input {
    cursor: pointer;
}

:global(.modal-body.picker-scroll-space::after) {
    content:'';position:absolute;top:calc(var(--picker-scroll-space) - 1px);height:1px;width:1px;pointer-events:none;
}
.down-menu { margin:0; padding:6px; font-family:var(--bs-font-sans-serif); color:#000 }
.down-menu .multi-select-option {height:28px;padding:0 6px;font-size:13px}
.down-menu .multi-select-option span {white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.down-menu .form-check-input {margin-top:0;flex-shrink:0}
.down-menu .multi-select-option:hover {background:#e7f1ff}
</style>

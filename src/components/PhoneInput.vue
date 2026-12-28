<template>
    <input type="tel" inputmode="tel" autocomplete="tel" placeholder="+7(XXX)-XXX-XX-XX"
        :value="display" @input="update" @keydown="deleteDigit">
</template>

<script setup>
import { computed } from 'vue'

const model = defineModel({ type: String, default: '' })
const digits = text => text.replace(/\D/g, '')

function format(text) {
    const raw = digits(text)
    if (!raw) return ''
    const number = raw.replace(/^[78]/, '').slice(0, 10)
    let result = '+7'
    if (number) result += '(' + number.slice(0, 3)
    if (number.length > 3) result += ')-' + number.slice(3, 6)
    if (number.length > 6) result += '-' + number.slice(6, 8)
    if (number.length > 8) result += '-' + number.slice(8)
    return result
}

// Не обрезаем старые записи с добавочным номером при открытии формы.
const display = computed(() => {
    const text = model.value || ''
    const raw = digits(text)
    if (raw.length === 10 && !text.startsWith('+')) return format('+7' + raw)
    return /^[78]\d{10}$/.test(raw) ? format(text) : text
})

function update(event) {
    const input = event.target
    const before = input.value.slice(0, input.selectionStart)
    const value = format(input.value)
    const caret = format(before).length
    input.value = value
    input.setSelectionRange(caret, caret)
    model.value = value
}

function deleteDigit(event) {
    const input = event.target
    if (input.selectionStart !== input.selectionEnd || event.ctrlKey || event.metaKey) return
    const pos = input.selectionStart
    // Удаляем соседнюю цифру вместе с разделителями.
    if (event.key === 'Backspace' && pos > 0) {
        const tail = input.value.slice(0, pos).match(/\d\D*$/)
        input.setSelectionRange(tail ? tail.index : 0, pos)
    } else if (event.key === 'Delete') {
        const next = input.value.slice(pos).match(/^\D*\d/)
        if (next) input.setSelectionRange(pos, pos + next[0].length)
    }
}
</script>

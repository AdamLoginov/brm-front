<script setup>
import {datePiece} from './wordDateParts.js'

defineProps({label:String,required:Boolean})
const value=defineModel({type:String,default:''})
const format=defineModel('format',{type:String,default:'system.parts_numeric_full'})
const formats=['system.parts_numeric_full','system.parts_words_full','system.parts_numeric_short','system.parts_words_short']
function example(mode){
    return [1,2,3].map(part=>datePiece(value.value||'2026-03-05',part,mode)).join(mode.includes('_words_')?' ':'.')
}
</script>

<template>
    <div class="d-flex flex-wrap gap-2">
        <label class="flex-grow-1 text-break">{{ label }}
            <input v-model="value" type="date" :required="required" class="form-control form-control-sm mt-1">
        </label>
        <label class="flex-grow-1">Формат вывода
            <select v-model="format" class="form-select form-select-sm mt-1">
                <option v-for="mode in formats" :key="mode" :value="mode">{{ example(mode) }}</option>
            </select>
        </label>
    </div>
</template>

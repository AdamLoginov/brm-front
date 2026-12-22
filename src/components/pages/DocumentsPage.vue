<template>
    <div class="container-fluid pt-4">
        <nav class="nav nav-tabs mb-3 small" aria-label="Разделы документов">
            <router-link :to="{ name: 'home' }" class="nav-link" aria-label="На главную" title="На главную">
                <i class="bi bi-arrow-left" aria-hidden="true"></i>
            </router-link>
            <router-link :to="{ name: 'documents' }" class="nav-link" exact-active-class="active">Документы</router-link>
            <router-link :to="{ name: 'document-templates' }" class="nav-link" :class="{active:$route.name!=='documents'}">Шаблоны</router-link>
        </nav>
        <WordTemplates v-if="$route.name!=='documents'" :key="$route.path"/>
        <WordDocuments v-else/>
    </div>
</template>

<script setup>
import WordTemplates from './WordTemplates.vue'
import WordDocuments from './WordDocuments.vue'
</script>

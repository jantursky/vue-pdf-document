<script setup lang="ts">
import { ref } from 'vue'
import { PdfViewer } from 'vue-pdf-document'

import TablesDocument from './TablesDocument.vue'

const showTotal = ref(true)
</script>

<template>
  <label class="check"><input v-model="showTotal" type="checkbox" data-total /> Show the total row</label>
  <PdfViewer class="viewer" :document="TablesDocument" :document-props="{ showTotal }">
    <template #error="{ error }">
      <p class="note">Rendering failed: {{ error }}</p>
    </template>
  </PdfViewer>
</template>

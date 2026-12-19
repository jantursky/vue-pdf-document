<script setup lang="ts">
import { ref } from 'vue'
import { PdfViewer } from 'vue-pdf-document'

import NavigationDocument from './NavigationDocument.vue'

const appendix = ref(false)
</script>

<template>
  <label class="check"><input v-model="appendix" type="checkbox" data-appendix /> Add an appendix</label>
  <PdfViewer class="viewer" :document="NavigationDocument" :document-props="{ appendix }">
    <template #error="{ error }">
      <p class="note">Rendering failed: {{ error }}</p>
    </template>
  </PdfViewer>
</template>

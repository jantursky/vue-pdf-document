<script setup lang="ts">
import { ref } from 'vue'
import { PdfViewer } from 'vue-pdf-document'

import WatermarkQrDocument from './WatermarkQrDocument.vue'

const draft = ref(true)
const value = ref('https://example.com/invoice/2026-001')
</script>

<template>
  <label class="check"><input v-model="draft" type="checkbox" data-draft /> Show the DRAFT watermark</label>
  <label class="field">
    QR value
    <input v-model="value" type="text" data-qr-value />
  </label>
  <PdfViewer class="viewer" :document="WatermarkQrDocument" :document-props="{ draft, value }">
    <template #error="{ error }">
      <p class="note">Rendering failed: {{ error }}</p>
    </template>
  </PdfViewer>
</template>

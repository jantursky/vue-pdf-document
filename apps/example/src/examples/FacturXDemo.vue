<script setup lang="ts">
import { reactive } from 'vue'
import { PdfDownloadLink, PdfViewer } from 'vue-pdf-document'

import FacturXDocument from './FacturXDocument.vue'

const invoice = reactive({ number: 'FX-2026-001', customer: 'Grace Hopper' })
</script>

<template>
  <div class="split">
    <form class="form" @submit.prevent>
      <label class="field">Customer <input v-model="invoice.customer" data-customer /></label>
      <label class="field">Number <input v-model="invoice.number" data-number /></label>
      <PdfDownloadLink
        v-slot="{ loading }"
        class="button"
        :document="FacturXDocument"
        :document-props="invoice"
        :file-name="`${invoice.number}.pdf`"
      >
        {{ loading ? 'Preparing…' : 'Download PDF/A-3' }}
      </PdfDownloadLink>
    </form>
    <PdfViewer class="viewer" :document="FacturXDocument" :document-props="invoice">
      <template #error="{ error }">
        <p class="note">Rendering failed: {{ error }}</p>
      </template>
    </PdfViewer>
  </div>
</template>

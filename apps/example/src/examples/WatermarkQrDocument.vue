<script setup lang="ts">
import { Document, Page, QrCode, Text, View, Watermark } from 'vue-pdf-document'

defineProps<{ draft: boolean; value: string }>()
</script>

<template>
  <Document title="Watermark and QR code" language="en-US">
    <Page size="A5" :style="{ padding: 36, fontSize: 11 }">
      <Watermark v-if="draft" text="DRAFT" />
      <Text :style="{ fontSize: 16, marginBottom: 10, color: '#0f766e' }">Invoice 2026-001</Text>
      <Text :style="{ marginBottom: 16 }">Scan the code to open the invoice online.</Text>
      <View :style="{ alignItems: 'flex-start' }">
        <QrCode :value="value" :size="96" error-correction="M" />
      </View>
    </Page>
  </Document>
</template>

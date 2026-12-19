<script setup lang="ts">
import { Document, Link, Page, PageNumber, TableOfContents, Text, View } from 'vue-pdf-document'

defineProps<{ appendix: boolean }>()

const sections = [
  { id: 'scope', title: 'Scope', body: 'What this report covers and what it leaves out.' },
  { id: 'costs', title: 'Costs', body: 'Totals per category for each quarter.' },
  { id: 'next', title: 'Next steps', body: 'Who does what before the next review.' },
]
</script>

<template>
  <Document title="Navigation" language="en-US">
    <Page size="A5" :style="{ padding: 36, fontSize: 11 }">
      <Text :style="{ fontSize: 20, marginBottom: 10, color: '#0f766e' }">Quarterly review</Text>
      <TableOfContents :style="{ marginBottom: 12 }" />
      <View
        v-for="section in sections"
        :id="section.id"
        :key="section.id"
        :bookmark="section.title"
        :style="{ marginBottom: 12 }"
      >
        <Text :style="{ fontSize: 14, marginBottom: 4 }">{{ section.title }}</Text>
        <Text>{{ section.body }}</Text>
      </View>
      <View v-if="appendix" id="appendix" bookmark="Appendix" :style="{ marginBottom: 12 }">
        <Text :style="{ fontSize: 14, marginBottom: 4 }">Appendix</Text>
        <Link href="#scope" :style="{ color: '#0f766e' }">Back to the scope</Link>
      </View>
      <PageNumber :style="{ position: 'absolute', bottom: 20, right: 36 }" />
    </Page>
  </Document>
</template>

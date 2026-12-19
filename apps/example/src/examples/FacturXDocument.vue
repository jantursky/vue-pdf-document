<script setup lang="ts">
import { computed } from 'vue'
import { Document, Page, StyleSheet, Table, TableCell, TableHeader, TableRow, Text } from 'vue-pdf-document'

import '../generator/fonts'
import { facturXXml, type FacturXInvoice } from './facturx'

const props = defineProps<{ number: string; customer: string }>()

const seller = { name: 'Apptiary s.r.o.', street: 'Hlavná 1', city: 'Bratislava', postcode: '81101', country: 'SK' }
const lines = [
  { name: 'Design review', quantity: 2, price: 120 },
  { name: 'Implementation', quantity: 10, price: 95 },
]

const invoice = computed<FacturXInvoice>(() => ({
  number: props.number,
  issued: '20261219',
  currency: 'EUR',
  seller,
  buyer: { name: props.customer, street: 'Main Street 2', city: 'London', postcode: 'SW1A 1AA', country: 'GB' },
  lines,
}))
const total = lines.reduce((sum, line) => sum + line.quantity * line.price, 0)

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, fontFamily: 'Roboto', color: '#1f2937' },
  title: { fontSize: 22, fontFamily: 'Roboto', fontWeight: 700, marginBottom: 6 },
  muted: { color: '#6b7280', marginBottom: 20 },
})
</script>

<template>
  <Document
    :title="`Invoice ${number}`"
    language="en-US"
    conformance="PDF/A-3b"
    :attachments="[
      {
        name: 'factur-x.xml',
        data: facturXXml(invoice),
        mimeType: 'text/xml',
        description: 'Factur-X invoice data',
        relationship: 'Data',
      },
    ]"
  >
    <Page size="A4" :style="styles.page">
      <Text :style="styles.title">Invoice {{ number }}</Text>
      <Text :style="styles.muted">For {{ customer }} · machine-readable copy attached as factur-x.xml</Text>
      <Table :columns="[1, 90, 90]" :border="0.5" :style="{ marginBottom: 12 }">
        <TableHeader>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell align="right">Quantity</TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHeader>
        <TableRow v-for="line in lines" :key="line.name">
          <TableCell>{{ line.name }}</TableCell>
          <TableCell align="right">{{ line.quantity }}</TableCell>
          <TableCell align="right">€{{ (line.quantity * line.price).toFixed(2) }}</TableCell>
        </TableRow>
      </Table>
      <Text :style="{ fontWeight: 700 }">Total €{{ total.toFixed(2) }}</Text>
    </Page>
  </Document>
</template>

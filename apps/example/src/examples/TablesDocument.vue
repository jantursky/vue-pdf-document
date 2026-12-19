<script setup lang="ts">
import { Document, Page, Table, TableCell, TableHeader, TableRow, Text } from 'vue-pdf-document'

defineProps<{ showTotal: boolean }>()

const rows = [
  { name: 'Hosting', q1: 120, q2: 140 },
  { name: 'Support', q1: 60, q2: 75 },
  { name: 'Licences', q1: 30, q2: 30 },
]
</script>

<template>
  <Document title="Tables" language="en-US">
    <Page size="A5" :style="{ padding: 36, fontSize: 11 }">
      <Text :style="{ fontSize: 16, marginBottom: 10, color: '#0f766e' }">Costs by quarter</Text>
      <Table :columns="[100, '1*', '2*']" :border="0.5" striped>
        <TableHeader>
          <TableRow>
            <TableCell>Category</TableCell>
            <TableCell align="right">Q1</TableCell>
            <TableCell align="right">Q2</TableCell>
          </TableRow>
        </TableHeader>
        <TableRow v-for="row in rows" :key="row.name">
          <TableCell>{{ row.name }}</TableCell>
          <TableCell align="right">{{ row.q1 }}</TableCell>
          <TableCell align="right">{{ row.q2 }}</TableCell>
        </TableRow>
        <TableRow v-if="showTotal">
          <TableCell :col-span="2" align="right">Total for the half year</TableCell>
          <TableCell align="right">{{ rows.reduce((sum, row) => sum + row.q1 + row.q2, 0) }}</TableCell>
        </TableRow>
      </Table>
    </Page>
  </Document>
</template>

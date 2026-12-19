<script setup lang="ts">
import ExampleCard from './ExampleCard.vue'
import FacturXDocument from './FacturXDocument.vue?raw'
import FacturXDemo from './FacturXDemo.vue'
import facturXSource from './FacturXDemo.vue?raw'
import HelloDocument from './HelloDocument.vue?raw'
import InvoiceDocument from './InvoiceDocument.vue?raw'
import InvoiceExample from './InvoiceExample.vue'
import invoiceSource from './InvoiceExample.vue?raw'
import MinimalExample from './MinimalExample.vue'
import minimalSource from './MinimalExample.vue?raw'
import ReportDocument from './ReportDocument.vue?raw'
import ReportExample from './ReportExample.vue'
import reportSource from './ReportExample.vue?raw'
import reportWorkerSource from './report.worker.ts?raw'
import reportWorkerViewerSource from './ReportWorkerViewer.vue?raw'
import NavigationDocument from './NavigationDocument.vue?raw'
import NavigationExample from './NavigationExample.vue'
import navigationSource from './NavigationExample.vue?raw'
import TablesDocument from './TablesDocument.vue?raw'
import TablesExample from './TablesExample.vue'
import tablesSource from './TablesExample.vue?raw'
import WatermarkQrDocument from './WatermarkQrDocument.vue?raw'
import WatermarkQrExample from './WatermarkQrExample.vue'
import watermarkQrSource from './WatermarkQrExample.vue?raw'
</script>

<template>
  <section class="examples" aria-labelledby="examples-title">
    <header class="section-head examples-head">
      <p class="tag">Examples</p>
      <h2 id="examples-title">Seven documents, live</h2>
      <p>
        Each example is a document component plus the page that shows it. Open <em>View source</em> to read the exact
        files that run here.
      </p>
      <nav class="chips" aria-label="Examples">
        <a href="#example-minimal">Minimal</a>
        <a href="#example-invoice">Invoice</a>
        <a href="#example-report">Report</a>
        <a href="#example-tables">Tables</a>
        <a href="#example-navigation">Navigation</a>
        <a href="#example-watermark">Watermark and QR</a>
        <a href="#example-facturx">E-invoice</a>
      </nav>
    </header>

    <div class="examples-grid">
      <ExampleCard
        id="example-minimal"
        title="Minimal"
        :files="[
          { name: 'HelloDocument.vue', code: HelloDocument },
          { name: 'MinimalExample.vue', code: minimalSource },
        ]"
      >
        <template #description>
          <p>One page and a prop. Type a name and the preview renders again.</p>
        </template>
        <MinimalExample />
      </ExampleCard>

      <ExampleCard
        id="example-invoice"
        title="Invoice"
        :files="[
          { name: 'InvoiceDocument.vue', code: InvoiceDocument },
          { name: 'InvoiceExample.vue', code: invoiceSource },
        ]"
      >
        <template #description>
          <p>
            A reactive form drives the document: <code>v-for</code> rows, a <code>v-if</code> stamp, a computed total
            and <code>&lt;PdfDownloadLink&gt;</code>.
          </p>
        </template>
        <InvoiceExample />
      </ExampleCard>

      <ExampleCard
        id="example-report"
        title="Report"
        :files="[
          { name: 'ReportDocument.vue', code: ReportDocument },
          { name: 'ReportExample.vue', code: reportSource },
          { name: 'ReportWorkerViewer.vue', code: reportWorkerViewerSource },
          { name: 'report.worker.ts', code: reportWorkerSource },
        ]"
      >
        <template #description>
          <p>
            Long content split across pages, a <code>fixed</code> header and footer, and page numbers from the
            <code>#render</code> slot. Tick the box to lay it out in a worker instead of the main thread.
          </p>
        </template>
        <ReportExample />
      </ExampleCard>

      <ExampleCard
        id="example-tables"
        title="Tables"
        :files="[
          { name: 'TablesDocument.vue', code: TablesDocument },
          { name: 'TablesExample.vue', code: tablesSource },
        ]"
      >
        <template #description>
          <p>
            Star widths share the free space, and a <code>colSpan</code> cell covers two columns. Untick the box to drop
            the total row.
          </p>
        </template>
        <TablesExample />
      </ExampleCard>

      <ExampleCard
        id="example-navigation"
        title="Navigation"
        :files="[
          { name: 'NavigationDocument.vue', code: NavigationDocument },
          { name: 'NavigationExample.vue', code: navigationSource },
        ]"
      >
        <template #description>
          <p>
            A <code>TableOfContents</code> with page numbers, sections with <code>bookmark</code> for the viewer, and a
            <code>Link</code> to a section <code>id</code>. Tick the box to add an appendix; the contents update.
          </p>
        </template>
        <NavigationExample />
      </ExampleCard>

      <ExampleCard
        id="example-watermark"
        title="Watermark and QR"
        :files="[
          { name: 'WatermarkQrDocument.vue', code: WatermarkQrDocument },
          { name: 'WatermarkQrExample.vue', code: watermarkQrSource },
        ]"
      >
        <template #description>
          <p>
            A <code>Watermark</code> drawn over the page and a vector <code>QrCode</code> for any text. Untick the box
            to remove the watermark, or edit the value to change the code.
          </p>
        </template>
        <WatermarkQrExample />
      </ExampleCard>
      <ExampleCard
        id="example-facturx"
        title="E-invoice (Factur-X)"
        :files="[
          { name: 'FacturXDocument.vue', code: FacturXDocument },
          { name: 'FacturXDemo.vue', code: facturXSource },
        ]"
      >
        <template #description>
          <p>
            A PDF/A-3b invoice with a Factur-X XML file attached as <code>factur-x.xml</code>, so software can read the
            invoice data without parsing the page. The attachment is made with the <code>attachments</code> prop.
          </p>
        </template>
        <FacturXDemo />
      </ExampleCard>
    </div>
  </section>
</template>

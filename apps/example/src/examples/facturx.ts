export interface FacturXParty {
  name: string
  street: string
  city: string
  postcode: string
  country: string
}

export interface FacturXLine {
  name: string
  quantity: number
  price: number
}

export interface FacturXInvoice {
  number: string
  issued: string
  currency: string
  seller: FacturXParty
  buyer: FacturXParty
  lines: FacturXLine[]
}

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

const party = (tag: string, party: FacturXParty) => `
      <ram:${tag}>
        <ram:Name>${escape(party.name)}</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>${escape(party.postcode)}</ram:PostcodeCode>
          <ram:LineOne>${escape(party.street)}</ram:LineOne>
          <ram:CityName>${escape(party.city)}</ram:CityName>
          <ram:CountryID>${escape(party.country)}</ram:CountryID>
        </ram:PostalTradeAddress>
      </ram:${tag}>`

/**
 * A Factur-X MINIMUM profile invoice (UN/CEFACT Cross Industry Invoice syntax).
 * Built by hand for the demo; it is well-formed XML but is not checked against the Factur-X schematron.
 */
export const facturXXml = (invoice: FacturXInvoice): string => {
  const total = invoice.lines.reduce((sum, line) => sum + line.quantity * line.price, 0).toFixed(2)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:factur-x.eu:1p0:minimum</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${escape(invoice.number)}</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">${escape(invoice.issued)}</udt:DateTimeString>
    </ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:ApplicableHeaderTradeAgreement>${party('SellerTradeParty', invoice.seller)}${party('BuyerTradeParty', invoice.buyer)}
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery/>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>${escape(invoice.currency)}</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:GrandTotalAmount>${total}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${total}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
`
}

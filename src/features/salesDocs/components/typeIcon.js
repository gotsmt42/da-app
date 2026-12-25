/** ไอคอนประจำชนิดเอกสารขาย — หัวหน้าเอกสาร + เส้นทางเอกสาร ใช้ชุดเดียวกัน (จำได้ว่าใบไหนคืออะไร) */
import { RequestQuoteRounded, ReceiptLongRounded, DescriptionRounded, ReceiptRounded, PointOfSaleRounded, RemoveCircleOutlineRounded, AddCircleOutlineRounded, LocalShippingRounded } from "@mui/icons-material";

export const TYPE_ICON = { quotation: RequestQuoteRounded, invoice: ReceiptLongRounded, tax_invoice: DescriptionRounded, receipt: ReceiptRounded, cash_sale: PointOfSaleRounded, credit_note: RemoveCircleOutlineRounded, debit_note: AddCircleOutlineRounded, delivery_note: LocalShippingRounded };

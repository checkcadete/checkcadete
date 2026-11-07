// Compatibilidade: as primitivas de PDF do backoffice vivem em
// `@/lib/reports/pdf-kit`. Este módulo só as reexporta para as páginas que
// ainda o importam (detalhe de evento, de refeição e gestão de eventos).
// Código novo deve importar directamente de `@/lib/reports/pdf-kit`.
export {
  PDF_PAGE_WIDTH,
  PDF_PAGE_HEIGHT,
  PDF_MARGIN,
  PDF_TABLE_WIDTH,
  loadPdfBrand,
  savePdf,
  drawPdfHeader,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
  drawPdfBulletList,
  type PdfBrand,
} from "./reports/pdf-kit";

/**
 * Estas páginas mostram texto longo nas células (comentários, nomes de
 * eventos): usam a tabela em que cada linha cresce para mostrar tudo, em vez
 * do corte com reticências do `drawPdfTable` de `@/lib/reports/pdf-kit`.
 */
export { drawPdfWrapTable as drawPdfTable } from "./reports/pdf-kit";

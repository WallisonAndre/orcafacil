import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calculateCategorySubtotals,
  formatCurrency,
  formatDate,
  getQuoteClientInfo,
  normalizeQuoteItemCategory,
  QUOTE_ITEM_CATEGORY_CONFIG,
  QUOTE_ITEM_CATEGORY_ORDER,
  QUOTE_STATUS_CONFIG,
} from "@/lib/utils";
import type { Client, CompanyProfile, QuoteItem, QuoteStatus } from "@/types/database";

export interface GenerateQuotePdfInput {
  quoteNumber: string;
  title: string;
  status: QuoteStatus;
  createdAt?: string;
  validUntil?: string | null;
  discountPercent: number;
  notes?: string;
  client?: Client | null;
  clientName?: string | null;
  clientPhone?: string | null;
  items: QuoteItem[];
  company?: CompanyProfile | null;
}

export function generateQuotePdf(data: GenerateQuotePdfInput): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Cabeçalho colorido
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const companyName = data.company?.company_name?.trim() || "OrçaFácil";
  doc.text(companyName, 14, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const companyLines: string[] = [];
  if (data.company?.document) companyLines.push(`CPF/CNPJ: ${data.company.document}`);
  if (data.company?.phone) companyLines.push(`Tel: ${data.company.phone}`);
  if (data.company?.email) companyLines.push(data.company.email);
  if (companyLines.length > 0) {
    doc.text(companyLines.join("  •  "), 14, 22);
  }
  if (data.company?.address) {
    doc.text(data.company.address, 14, 28);
  }

  // Número e status do orçamento à direita
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("ORÇAMENTO", pageWidth - 14, 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(data.quoteNumber || "S/N", pageWidth - 14, 20, { align: "right" });
  const statusLabel = QUOTE_STATUS_CONFIG[data.status]?.label || "Rascunho";
  doc.setFontSize(9);
  doc.text(`Status: ${statusLabel}`, pageWidth - 14, 26, { align: "right" });

  // Título da proposta e datas
  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(data.title || "Proposta Comercial", 14, y);

  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const issueDate = formatDate(data.createdAt || new Date().toISOString());
  const validDate = data.validUntil ? formatDate(data.validUntil) : "A combinar";
  doc.text(`Emissão: ${issueDate}    |    Validade: ${validDate}`, 14, y);

  // Dados do cliente
  y += 8;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, pageWidth - 28, 24, 2, 2, "FD");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("DADOS DO CLIENTE", 18, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const clientInfo = getQuoteClientInfo({
    client: data.client,
    client_name: data.clientName,
    client_phone: data.clientPhone,
  });

  if (clientInfo) {
    doc.text(clientInfo.name, 18, y + 12);
    const contactParts: string[] = [];
    if (clientInfo.document) contactParts.push(`CPF/CNPJ: ${clientInfo.document}`);
    if (clientInfo.phone) contactParts.push(`Tel: ${clientInfo.phone}`);
    if (clientInfo.email) contactParts.push(clientInfo.email);
    if (contactParts.length > 0) {
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(contactParts.join("  •  "), 18, y + 17);
    }
    if (clientInfo.address) {
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(clientInfo.address, 18, y + 21.5);
    }
  } else {
    doc.setTextColor(100, 116, 139);
    doc.text("Cliente não especificado", 18, y + 13);
  }

  // Tabelas agrupadas por categoria
  const pageHeight = doc.internal.pageSize.getHeight();
  let currentY = y + 30;

  const ensureSpace = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - 18) {
      doc.addPage();
      currentY = 18;
    }
  };

  const groupedBlocks = QUOTE_ITEM_CATEGORY_ORDER.map((category) => {
    const groupItems = data.items.filter(
      (item) => normalizeQuoteItemCategory(item.category) === category
    );
    const groupSubtotal = groupItems.reduce(
      (acc, item) => acc + Number(item.total_price || 0),
      0
    );
    return { category, items: groupItems, subtotal: groupSubtotal };
  }).filter((group) => group.items.length > 0);

  if (groupedBlocks.length === 0) {
    autoTable(doc, {
      startY: currentY,
      head: [
        ["#", "Descrição / Especificação", "Un.", "Qtd.", "Valor Unit.", "Subtotal"],
      ],
      body: [["-", "Nenhum item adicionado", "-", "-", "-", "-"]],
      theme: "grid",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
      },
      margin: { left: 14, right: 14, bottom: 20 },
    });
    currentY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? currentY + 20) + 8;
  } else {
    groupedBlocks.forEach((group, blockIdx) => {
      const cfg = QUOTE_ITEM_CATEGORY_CONFIG[group.category];
      ensureSpace(28);

      // Barra de subtítulo da etapa
      doc.setFillColor(241, 245, 249); // slate-100
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, currentY, pageWidth - 28, 8, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`${blockIdx + 1}. ${cfg.pdfTitle}`, 17, currentY + 5.5);

      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(
        `Subtotal: ${formatCurrency(group.subtotal)}`,
        pageWidth - 17,
        currentY + 5.5,
        { align: "right" }
      );

      const rows = group.items.map((item, idx) => {
        const spec = item.specification?.trim();
        const desc = spec ? `${item.description} (${spec})` : item.description;
        const formattedQty = Number(item.quantity || 0).toLocaleString("pt-BR", {
          maximumFractionDigits: 2,
        });
        return [
          String(idx + 1),
          desc,
          item.unit,
          formattedQty,
          formatCurrency(item.unit_price),
          formatCurrency(item.total_price),
        ];
      });

      autoTable(doc, {
        startY: currentY + 9,
        head: [
          [
            "#",
            "Descrição / Especificação",
            "Un.",
            "Qtd.",
            "Valor Unit.",
            "Subtotal",
          ],
        ],
        body: rows,
        theme: "grid",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [30, 41, 59],
        },
        columnStyles: {
          0: { cellWidth: 10, halign: "center" },
          1: { cellWidth: "auto" },
          2: { cellWidth: 16, halign: "center" },
          3: { cellWidth: 16, halign: "right" },
          4: { cellWidth: 28, halign: "right" },
          5: { cellWidth: 30, halign: "right" },
        },
        margin: { left: 14, right: 14, bottom: 20 },
      });

      currentY =
        ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ?? currentY + 22) + 7;
    });
  }

  // Cálculos de totais por etapa
  const categorySubtotals = calculateCategorySubtotals(data.items);
  const subtotal = data.items.reduce(
    (acc, item) => acc + Number(item.total_price || 0),
    0
  );
  const discountValue = subtotal * ((data.discountPercent || 0) / 100);
  const total = Math.max(0, subtotal - discountValue);

  ensureSpace(data.discountPercent > 0 ? 52 : 46);
  const summaryX = pageWidth - 98;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);

  QUOTE_ITEM_CATEGORY_ORDER.forEach((cat) => {
    const cfg = QUOTE_ITEM_CATEGORY_CONFIG[cat];
    doc.text(`${cfg.summaryLabel}:`, summaryX, currentY);
    doc.text(formatCurrency(categorySubtotals[cat]), pageWidth - 14, currentY, {
      align: "right",
    });
    currentY += 5.5;
  });

  doc.setDrawColor(226, 232, 240);
  doc.line(summaryX, currentY - 2, pageWidth - 14, currentY - 2);
  currentY += 3;

  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text("Subtotal Geral:", summaryX, currentY);
  doc.text(formatCurrency(subtotal), pageWidth - 14, currentY, {
    align: "right",
  });

  if (data.discountPercent > 0) {
    currentY += 6;
    doc.setTextColor(225, 29, 72);
    doc.text(`Desconto (${data.discountPercent}%):`, summaryX, currentY);
    doc.text(`- ${formatCurrency(discountValue)}`, pageWidth - 14, currentY, {
      align: "right",
    });
  }

  currentY += 7;
  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX, currentY - 3, pageWidth - 14, currentY - 3);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text("TOTAL GERAL DA OBRA:", summaryX, currentY + 2);
  doc.setFontSize(11.5);
  doc.setTextColor(5, 150, 105); // emerald-600
  doc.text(formatCurrency(total), pageWidth - 14, currentY + 2, {
    align: "right",
  });
  currentY += 12;

  // Observações
  if (data.notes?.trim()) {
    const splitNotes = doc.splitTextToSize(data.notes.trim(), pageWidth - 28);
    ensureSpace(12 + splitNotes.length * 4.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text("OBSERVAÇÕES E CONDIÇÕES", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(splitNotes, 14, currentY + 5);
    currentY += 8 + splitNotes.length * 4.2;
  }

  // Bloco de pagamento via Pix
  const pixKey = data.company?.pix_key?.trim();
  if (pixKey) {
    const splitPix = doc.splitTextToSize(`Chave Pix: ${pixKey}`, pageWidth - 36);
    const hasCompanyName = Boolean(data.company?.company_name?.trim());
    const boxHeight = 12 + splitPix.length * 4.5 + (hasCompanyName ? 4.5 : 0);
    ensureSpace(boxHeight + 4);

    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(167, 243, 208); // emerald-200
    doc.roundedRect(14, currentY, pageWidth - 28, boxHeight, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(6, 95, 70); // emerald-800
    doc.text("PAGAMENTO VIA PIX", 18, currentY + 6);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(splitPix, 18, currentY + 11.5);

    if (hasCompanyName) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Favorecido: ${data.company?.company_name?.trim()}`,
        18,
        currentY + 11.5 + splitPix.length * 4.5
      );
    }

    currentY += boxHeight + 8;
  }

  // Bloco de assinaturas lado a lado acima do rodapé
  ensureSpace(28);
  const sigY = Math.max(currentY + 14, pageHeight - 30);
  const sigGap = 16;
  const sigLineWidth = (pageWidth - 28 - sigGap) / 2;
  const leftLineStart = 14;
  const leftLineCenter = leftLineStart + sigLineWidth / 2;
  const rightLineStart = leftLineStart + sigLineWidth + sigGap;
  const rightLineCenter = rightLineStart + sigLineWidth / 2;

  doc.setDrawColor(148, 163, 184);
  doc.line(leftLineStart, sigY, leftLineStart + sigLineWidth, sigY);
  doc.line(rightLineStart, sigY, rightLineStart + sigLineWidth, sigY);

  const responsibleLabel =
    doc.splitTextToSize(companyName, sigLineWidth - 4)[0] || companyName;
  const customerNameRaw = clientInfo?.name || "Cliente";
  const customerLabel =
    doc.splitTextToSize(customerNameRaw, sigLineWidth - 4)[0] || customerNameRaw;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(responsibleLabel, leftLineCenter, sigY + 4.5, { align: "center" });
  doc.text(customerLabel, rightLineCenter, sigY + 4.5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Responsável / Prestador", leftLineCenter, sigY + 8.5, {
    align: "center",
  });
  doc.text("De acordo / Assinatura do Cliente", rightLineCenter, sigY + 8.5, {
    align: "center",
  });

  // Rodapé em todas as páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("Documento gerado pelo OrçaFácil", 14, pageHeight - 10);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 10, {
      align: "right",
    });
  }

  const safeFilename = (data.quoteNumber || "orcamento").replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`${safeFilename}.pdf`);
}

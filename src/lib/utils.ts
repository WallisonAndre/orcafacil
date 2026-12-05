import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Client, QuoteItem, QuoteItemCategory, QuoteStatus } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

export function generateQuoteNumber(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `ORC-${year}${month}-${random}`;
}

export const QUOTE_STATUS_CONFIG: Record<
  QuoteStatus,
  { label: string; className: string }
> = {
  draft: {
    label: "Rascunho",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  sent: {
    label: "Enviado",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  approved: {
    label: "Aprovado",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  rejected: {
    label: "Recusado",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export const CONSTRUCTION_UNITS = [
  "m²",
  "m",
  "m³",
  "un",
  "pç",
  "cx",
  "saco",
  "diária",
  "vb",
] as const;

export const QUOTE_ITEM_CATEGORY_ORDER: QuoteItemCategory[] = [
  "mao_de_obra",
  "material",
  "despesas",
];

export const QUOTE_ITEM_CATEGORY_CONFIG: Record<
  QuoteItemCategory,
  {
    label: string;
    sectionTitle: string;
    pdfTitle: string;
    summaryLabel: string;
    defaultUnit: string;
    badgeClass: string;
    borderClass: string;
    headerBgClass: string;
  }
> = {
  mao_de_obra: {
    label: "Mão de Obra",
    sectionTitle: "Serviços e Mão de Obra",
    pdfTitle: "SERVIÇOS E MÃO DE OBRA",
    summaryLabel: "Total Mão de Obra",
    defaultUnit: "m²",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    borderClass: "border-l-blue-500",
    headerBgClass: "bg-blue-50/60",
  },
  material: {
    label: "Material",
    sectionTitle: "Materiais Necessários",
    pdfTitle: "MATERIAIS NECESSÁRIOS",
    summaryLabel: "Total Materiais",
    defaultUnit: "un",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    borderClass: "border-l-amber-500",
    headerBgClass: "bg-amber-50/60",
  },
  despesas: {
    label: "Alimentação / Extras",
    sectionTitle: "Alimentação / Extras",
    pdfTitle: "CUSTOS OPERACIONAIS / ALIMENTAÇÃO",
    summaryLabel: "Total Alimentação / Extras",
    defaultUnit: "diária",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    borderClass: "border-l-purple-500",
    headerBgClass: "bg-purple-50/60",
  },
};

export function normalizeQuoteItemCategory(value: unknown): QuoteItemCategory {
  if (value === "mao_de_obra" || value === "material" || value === "despesas") {
    return value;
  }
  return "mao_de_obra";
}

export function mapCatalogCategoryToQuoteCategory(
  catalogCategory?: string | null
): QuoteItemCategory {
  const normalized = (catalogCategory || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalized.includes("material") || normalized.includes("produto")) {
    return "material";
  }
  if (
    normalized.includes("despesa") ||
    normalized.includes("alimenta") ||
    normalized.includes("extra")
  ) {
    return "despesas";
  }
  return "mao_de_obra";
}

export function calculateCategorySubtotals(
  items: QuoteItem[]
): Record<QuoteItemCategory, number> {
  const subtotals: Record<QuoteItemCategory, number> = {
    mao_de_obra: 0,
    material: 0,
    despesas: 0,
  };

  for (const item of items) {
    const category = normalizeQuoteItemCategory(item.category);
    subtotals[category] += Number(item.total_price) || 0;
  }

  return subtotals;
}

export interface ResolvedQuoteClient {
  name: string;
  phone: string;
  document: string;
  email: string;
  address: string;
  isQuick: boolean;
}

export function getQuoteClientInfo(source: {
  client?: Client | null;
  client_name?: string | null;
  client_phone?: string | null;
}): ResolvedQuoteClient | null {
  if (source.client) {
    return {
      name: source.client.name,
      phone: source.client.phone || "",
      document: source.client.document || "",
      email: source.client.email || "",
      address: source.client.address || "",
      isQuick: false,
    };
  }

  const name = source.client_name?.trim() || "";
  const phone = source.client_phone?.trim() || "";
  if (name || phone) {
    return {
      name: name || "Cliente Avulso",
      phone,
      document: "",
      email: "",
      address: "",
      isQuick: true,
    };
  }

  return null;
}

export function buildWhatsAppQuoteUrl(params: {
  phone?: string | null;
  clientName?: string | null;
  quoteNumber?: string | null;
  title: string;
  totalAmount: number;
}): string {
  const digits = (params.phone || "").replace(/\D/g, "");
  const fullPhone = digits
    ? digits.startsWith("55") && digits.length >= 12
      ? digits
      : `55${digits}`
    : "";

  const greeting = params.clientName?.trim()
    ? `Olá, ${params.clientName.trim()}!`
    : "Olá!";
  const quoteRef = params.quoteNumber?.trim()
    ? `*${params.quoteNumber.trim()}* — ${params.title}`
    : `*${params.title}*`;

  const message = `${greeting} Segue o orçamento ${quoteRef} no valor total de *${formatCurrency(
    params.totalAmount
  )}*. Confira o PDF em anexo e me avise se tiver qualquer dúvida!`;

  return fullPhone
    ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("seu-projeto.supabase.co")
  );
}

export function getErrorMessage(
  err: unknown,
  fallback = "Ocorreu um erro inesperado."
): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object") {
    const obj = err as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      error_description?: unknown;
    };
    const parts: string[] = [];
    if (typeof obj.message === "string" && obj.message) parts.push(obj.message);
    else if (typeof obj.error_description === "string" && obj.error_description)
      parts.push(obj.error_description);
    if (typeof obj.details === "string" && obj.details) parts.push(obj.details);
    if (typeof obj.hint === "string" && obj.hint) parts.push(obj.hint);
    if (parts.length > 0) return parts.join(" — ");
    try {
      return JSON.stringify(err);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

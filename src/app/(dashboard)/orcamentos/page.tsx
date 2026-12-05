"use client";

import * as React from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  FileDown,
  Trash2,
  ExternalLink,
  MessageCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  buildWhatsAppQuoteUrl,
  formatCurrency,
  formatDate,
  getQuoteClientInfo,
  isSupabaseConfigured,
  QUOTE_STATUS_CONFIG,
} from "@/lib/utils";
import { generateQuotePdf } from "@/lib/pdf/generate-quote-pdf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import type { CompanyProfile, Quote, QuoteStatus } from "@/types/database";

export default function OrcamentosPage() {
  const configured = isSupabaseConfigured();
  const [quotes, setQuotes] = React.useState<Quote[]>([]);
  const [company, setCompany] = React.useState<CompanyProfile | null>(null);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | QuoteStatus>(
    "all"
  );
  const [loading, setLoading] = React.useState(true);

  const loadQuotes = React.useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const [quotesRes, profileRes] = await Promise.all([
      supabase
        .from("quotes")
        .select("*, client:clients(*), items:quote_items(*)")
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").maybeSingle(),
    ]);
    if (quotesRes.data) setQuotes(quotesRes.data as Quote[]);
    if (profileRes.data) setCompany(profileRes.data);
    setLoading(false);
  }, [configured]);

  React.useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  const handleDelete = async (id: string) => {
    if (!configured) return;
    if (!window.confirm("Deseja excluir este orçamento?")) return;
    const supabase = createClient();
    await supabase.from("quotes").delete().eq("id", id);
    await loadQuotes();
  };

  const handleDownloadPdf = (quote: Quote) => {
    const sortedItems = [...(quote.items || [])].sort(
      (a, b) => a.position - b.position
    );
    generateQuotePdf({
      quoteNumber: quote.quote_number,
      title: quote.title,
      status: quote.status,
      createdAt: quote.created_at,
      validUntil: quote.valid_until,
      discountPercent: quote.discount_percent,
      notes: quote.notes,
      client: quote.client,
      clientName: quote.client_name,
      clientPhone: quote.client_phone,
      items: sortedItems,
      company,
    });
  };

  const handleSendWhatsApp = (quote: Quote) => {
    const clientInfo = getQuoteClientInfo(quote);
    const url = buildWhatsAppQuoteUrl({
      phone: clientInfo?.phone,
      clientName: clientInfo?.name,
      quoteNumber: quote.quote_number,
      title: quote.title,
      totalAmount: Number(quote.total_amount || 0),
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const filtered = quotes.filter((q) => {
    const matchesStatus = statusFilter === "all" || q.status === statusFilter;
    const term = search.toLowerCase();
    const clientInfo = getQuoteClientInfo(q);
    const matchesSearch =
      q.title.toLowerCase().includes(term) ||
      q.quote_number.toLowerCase().includes(term) ||
      (clientInfo?.name || "").toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orçamentos</h1>
          <p className="text-sm text-slate-500">
            Acompanhe o status das propostas e exporte PDFs para seus clientes.
          </p>
        </div>
        <Link href="/orcamentos/novo">
          <Button variant="primary">
            <Plus className="h-4 w-4" />
            Novo Orçamento
          </Button>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, número ou cliente..."
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | QuoteStatus)
          }
          className="w-full sm:w-48"
        >
          <option value="all">Todos os status</option>
          <option value="draft">Rascunho</option>
          <option value="sent">Enviado</option>
          <option value="approved">Aprovado</option>
          <option value="rejected">Recusado</option>
        </Select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Carregando orçamentos...</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-500">
              {search || statusFilter !== "all"
                ? "Nenhum orçamento encontrado para os filtros atuais."
                : "Você ainda não criou nenhum orçamento."}
            </p>
            <Link href="/orcamentos/novo">
              <Button variant="outline" size="sm">
                Criar primeiro orçamento
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Número / Título</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Data</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((quote) => {
                  const statusCfg = QUOTE_STATUS_CONFIG[quote.status];
                  const clientInfo = getQuoteClientInfo(quote);
                  return (
                    <tr key={quote.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/orcamentos/${quote.id}`}
                          className="font-medium text-slate-900 hover:text-emerald-600"
                        >
                          {quote.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {quote.quote_number}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {clientInfo ? (
                          <div>
                            <span>{clientInfo.name}</span>
                            {clientInfo.phone && (
                              <p className="text-xs text-slate-400">
                                {clientInfo.phone}
                              </p>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(quote.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusCfg.className}`}
                        >
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(quote.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => handleSendWhatsApp(quote)}
                            title="Enviar no WhatsApp"
                            className="bg-green-600 hover:bg-green-700 text-white border-transparent h-8 px-2.5 text-xs"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">
                              Enviar no WhatsApp
                            </span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDownloadPdf(quote)}
                            title="Baixar PDF"
                            aria-label="Baixar PDF"
                          >
                            <FileDown className="h-4 w-4 text-emerald-600" />
                          </Button>
                          <Link href={`/orcamentos/${quote.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Abrir orçamento"
                              aria-label="Abrir orçamento"
                            >
                              <ExternalLink className="h-4 w-4 text-slate-500" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(quote.id)}
                            title="Excluir orçamento"
                            aria-label="Excluir orçamento"
                          >
                            <Trash2 className="h-4 w-4 text-rose-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

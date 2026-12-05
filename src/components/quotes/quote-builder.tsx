"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  FileDown,
  Save,
  ArrowLeft,
  PackagePlus,
  Calculator,
  MessageCircle,
  UserCheck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkCalculatorDialog } from "@/components/quotes/work-calculator-dialog";
import { createClient } from "@/lib/supabase/client";
import {
  buildWhatsAppQuoteUrl,
  calculateCategorySubtotals,
  CONSTRUCTION_UNITS,
  formatCurrency,
  generateQuoteNumber,
  getErrorMessage,
  isSupabaseConfigured,
  mapCatalogCategoryToQuoteCategory,
  normalizeQuoteItemCategory,
  QUOTE_ITEM_CATEGORY_CONFIG,
  QUOTE_ITEM_CATEGORY_ORDER,
} from "@/lib/utils";
import { generateQuotePdf } from "@/lib/pdf/generate-quote-pdf";
import type {
  CatalogItem,
  Client,
  CompanyProfile,
  Quote,
  QuoteItem,
  QuoteItemCategory,
  QuoteStatus,
} from "@/types/database";

interface QuoteBuilderProps {
  initialQuote?: Quote | null;
}

interface BuilderQuoteItem extends QuoteItem {
  _key: string;
}

const createEmptyItem = (
  position: number,
  category: QuoteItemCategory = "mao_de_obra",
  key = `item-${Date.now()}-${Math.random()}`
): BuilderQuoteItem => ({
  _key: key,
  description: "",
  specification: "",
  category,
  unit: QUOTE_ITEM_CATEGORY_CONFIG[category].defaultUnit,
  quantity: 1,
  unit_price: 0,
  total_price: 0,
  position,
});

export function QuoteBuilder({ initialQuote }: QuoteBuilderProps) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const keyCounterRef = React.useRef(0);
  const nextItemKey = React.useCallback(() => {
    keyCounterRef.current += 1;
    return `quote-item-${keyCounterRef.current}`;
  }, []);

  const [clients, setClients] = React.useState<Client[]>([]);
  const [catalogItems, setCatalogItems] = React.useState<CatalogItem[]>([]);
  const [company, setCompany] = React.useState<CompanyProfile | null>(null);

  const [quoteNumber, setQuoteNumber] = React.useState(
    initialQuote?.quote_number || generateQuoteNumber()
  );
  const [title, setTitle] = React.useState(initialQuote?.title || "");
  const [clientMode, setClientMode] = React.useState<"registered" | "quick">(
    !initialQuote?.client_id &&
      Boolean(initialQuote?.client_name || initialQuote?.client_phone)
      ? "quick"
      : "registered"
  );
  const [clientId, setClientId] = React.useState(
    initialQuote?.client_id || ""
  );
  const [quickClientName, setQuickClientName] = React.useState(
    initialQuote?.client_name || ""
  );
  const [quickClientPhone, setQuickClientPhone] = React.useState(
    initialQuote?.client_phone || ""
  );
  const [saveQuickClient, setSaveQuickClient] = React.useState(false);
  const [status, setStatus] = React.useState<QuoteStatus>(
    initialQuote?.status || "draft"
  );
  const [validUntil, setValidUntil] = React.useState(
    initialQuote?.valid_until || ""
  );
  const [discountPercent, setDiscountPercent] = React.useState(
    String(initialQuote?.discount_percent ?? 0)
  );
  const [notes, setNotes] = React.useState(initialQuote?.notes || "");
  const [items, setItems] = React.useState<BuilderQuoteItem[]>(() => {
    if (initialQuote?.items && initialQuote.items.length > 0) {
      return initialQuote.items.map((item, idx) => ({
        ...item,
        category: normalizeQuoteItemCategory(item.category),
        specification: item.specification ?? "",
        _key: item.id || `initial-${idx}`,
      }));
    }
    return [createEmptyItem(0, "mao_de_obra", "initial-0")];
  });

  const [calculatorItemIndex, setCalculatorItemIndex] = React.useState<
    number | null
  >(null);
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [successMsg, setSuccessMsg] = React.useState("");

  React.useEffect(() => {
    if (!configured) return;
    const loadDependencies = async () => {
      const supabase = createClient();
      const [clientsRes, catalogRes, profileRes] = await Promise.all([
        supabase.from("clients").select("*").order("name"),
        supabase.from("catalog_items").select("*").order("name"),
        supabase.from("profiles").select("*").maybeSingle(),
      ]);
      if (clientsRes.data) setClients(clientsRes.data);
      if (catalogRes.data) setCatalogItems(catalogRes.data);
      if (profileRes.data) setCompany(profileRes.data);
    };
    loadDependencies();
  }, [configured]);

  const updateItem = (index: number, patch: Partial<QuoteItem>) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const updated = { ...item, ...patch };
        const qty = Number(updated.quantity) || 0;
        const price = Number(updated.unit_price) || 0;
        updated.total_price = Number((qty * price).toFixed(2));
        return updated;
      })
    );
  };

  const addEmptyItem = (category: QuoteItemCategory = "mao_de_obra") => {
    setItems((prev) => [
      ...prev,
      createEmptyItem(prev.length, category, nextItemKey()),
    ]);
  };

  const addFromCatalog = (catalogId: string) => {
    if (!catalogId) return;
    const found = catalogItems.find((c) => c.id === catalogId);
    if (!found) return;

    const mappedCategory = mapCatalogCategoryToQuoteCategory(found.category);
    const newItem: BuilderQuoteItem = {
      _key: nextItemKey(),
      description: found.name,
      specification: found.description || "",
      category: mappedCategory,
      unit: found.unit || QUOTE_ITEM_CATEGORY_CONFIG[mappedCategory].defaultUnit,
      quantity: 1,
      unit_price: Number(found.unit_price) || 0,
      total_price: Number(found.unit_price) || 0,
      position: items.length,
    };

    setItems((prev) => {
      const hasSingleEmpty =
        prev.length === 1 && !prev[0].description.trim() && prev[0].unit_price === 0;
      if (hasSingleEmpty) return [{ ...newItem, position: 0 }];
      return [...prev, newItem];
    });
  };

  const removeItem = (index: number) => {
    setItems((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, i) => ({ ...item, position: i }))
    );
  };

  const categorySubtotals = calculateCategorySubtotals(items);
  const subtotal = items.reduce(
    (acc, item) => acc + (Number(item.total_price) || 0),
    0
  );
  const discountPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const discountValue = subtotal * (discountPct / 100);
  const totalAmount = Math.max(0, subtotal - discountValue);

  const selectedClient = clients.find((c) => c.id === clientId) || null;

  const sanitizeItemsForOutput = (sourceItems: BuilderQuoteItem[]): QuoteItem[] =>
    sourceItems
      .filter((i) => i.description.trim() !== "")
      .map((item, idx) => ({
        description: item.description.trim(),
        specification: (item.specification || "").trim(),
        category: normalizeQuoteItemCategory(item.category),
        unit: item.unit || "un",
        quantity: Number(item.quantity) || 1,
        unit_price: Number(item.unit_price) || 0,
        total_price: Number(item.total_price) || 0,
        position: idx,
      }));

  const handleExportPdf = () => {
    generateQuotePdf({
      quoteNumber,
      title: title || "Proposta Comercial",
      status,
      createdAt: initialQuote?.created_at || new Date().toISOString(),
      validUntil: validUntil || null,
      discountPercent: discountPct,
      notes,
      client: clientMode === "registered" ? selectedClient : null,
      clientName: clientMode === "quick" ? quickClientName.trim() : null,
      clientPhone: clientMode === "quick" ? quickClientPhone.trim() : null,
      items: sanitizeItemsForOutput(items),
      company,
    });
  };

  const handleSendWhatsApp = () => {
    const activeClientName =
      clientMode === "registered"
        ? selectedClient?.name
        : quickClientName.trim();
    const activeClientPhone =
      clientMode === "registered"
        ? selectedClient?.phone
        : quickClientPhone.trim();

    const url = buildWhatsAppQuoteUrl({
      phone: activeClientPhone,
      clientName: activeClientName,
      quoteNumber,
      title: title.trim() || "Proposta Comercial",
      totalAmount,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!title.trim()) {
      setErrorMsg("Informe um título para o orçamento.");
      return;
    }

    if (!configured) {
      setErrorMsg(
        "Configure as variáveis do Supabase no arquivo .env.local para salvar no banco de dados."
      );
      return;
    }

    const validItems = items.filter((i) => i.description.trim() !== "");
    if (validItems.length === 0) {
      setErrorMsg("Adicione pelo menos um item com descrição.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error(
          authError?.message ||
            "Usuário não autenticado. Faça login novamente."
        );
      }

      let resolvedClientId: string | null =
        clientMode === "registered" ? clientId || null : null;
      let resolvedClientName =
        clientMode === "quick" ? quickClientName.trim() : "";
      let resolvedClientPhone =
        clientMode === "quick" ? quickClientPhone.trim() : "";

      if (
        clientMode === "quick" &&
        saveQuickClient &&
        quickClientName.trim()
      ) {
        const { data: createdClient, error: clientError } = await supabase
          .from("clients")
          .insert({
            user_id: user.id,
            name: quickClientName.trim(),
            phone: quickClientPhone.trim(),
            email: "",
            document: "",
            address: "",
            notes: "",
          })
          .select("*")
          .single();

        if (clientError) throw new Error(getErrorMessage(clientError));

        if (createdClient) {
          const typedClient = createdClient as Client;
          setClients((prev) =>
            [...prev, typedClient].sort((a, b) => a.name.localeCompare(b.name))
          );
          resolvedClientId = typedClient.id;
          resolvedClientName = "";
          resolvedClientPhone = "";
          setClientId(typedClient.id);
          setClientMode("registered");
          setSaveQuickClient(false);
        }
      }

      const payload = {
        quote_number: quoteNumber.trim() || generateQuoteNumber(),
        title: title.trim(),
        client_id: resolvedClientId,
        client_name: resolvedClientName,
        client_phone: resolvedClientPhone,
        status,
        discount_percent: discountPct,
        total_amount: Number(totalAmount.toFixed(2)),
        valid_until: validUntil || null,
        notes: notes.trim(),
        updated_at: new Date().toISOString(),
      };

      let quoteId = initialQuote?.id;

      if (quoteId) {
        const { error } = await supabase
          .from("quotes")
          .update(payload)
          .eq("id", quoteId);
        if (error) throw new Error(getErrorMessage(error));

        const { error: delError } = await supabase
          .from("quote_items")
          .delete()
          .eq("quote_id", quoteId);
        if (delError) throw new Error(getErrorMessage(delError));
      } else {
        const { data, error } = await supabase
          .from("quotes")
          .insert({ ...payload, user_id: user.id })
          .select("id")
          .single();
        if (error) throw new Error(getErrorMessage(error));
        quoteId = data.id;
      }

      const orderedValidItems = QUOTE_ITEM_CATEGORY_ORDER.flatMap((category) =>
        validItems.filter(
          (item) => normalizeQuoteItemCategory(item.category) === category
        )
      );

      const itemsPayload = orderedValidItems.map((item, idx) => ({
        quote_id: quoteId,
        description: item.description.trim(),
        specification: (item.specification || "").trim(),
        category: normalizeQuoteItemCategory(item.category),
        unit: item.unit || "un",
        quantity: Number(item.quantity) || 1,
        unit_price: Number(item.unit_price) || 0,
        total_price: Number(item.total_price) || 0,
        position: idx,
      }));

      const { error: itemsError } = await supabase
        .from("quote_items")
        .insert(itemsPayload);
      if (itemsError) throw new Error(getErrorMessage(itemsError));

      setSuccessMsg("Orçamento salvo com sucesso!");
      if (!initialQuote?.id && quoteId) {
        router.push(`/orcamentos/${quoteId}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Erro ao salvar o orçamento."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/orcamentos">
            <Button type="button" variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {initialQuote ? `Orçamento ${quoteNumber}` : "Novo Orçamento"}
            </h1>
            <p className="text-sm text-slate-500">
              Preencha os dados, adicione itens e gere o PDF profissional.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialQuote?.id && (
            <Button
              type="button"
              onClick={handleSendWhatsApp}
              className="bg-green-600 hover:bg-green-700 text-white border-transparent"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar no WhatsApp
            </Button>
          )}
          <Button type="button" variant="outline" onClick={handleExportPdf}>
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Orçamento"}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Informações da Proposta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="quote-title">Título do Orçamento *</Label>
                <Input
                  id="quote-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Reforma da Sala Comercial"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quote-number">Número</Label>
                <Input
                  id="quote-number"
                  value={quoteNumber}
                  onChange={(e) => setQuoteNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quote-status">Status</Label>
                <Select
                  id="quote-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                >
                  <option value="draft">Rascunho</option>
                  <option value="sent">Enviado</option>
                  <option value="approved">Aprovado</option>
                  <option value="rejected">Recusado</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quote-valid">Válido até</Label>
                <Input
                  id="quote-valid"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Cliente
                </Label>
                <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setClientMode("registered")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      clientMode === "registered"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Cliente Cadastrado
                  </button>
                  <button
                    type="button"
                    onClick={() => setClientMode("quick")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      clientMode === "quick"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Cliente Rápido / Avulso
                  </button>
                </div>
              </div>

              {clientMode === "registered" ? (
                <div className="space-y-1.5">
                  <Select
                    id="quote-client"
                    aria-label="Selecionar cliente cadastrado"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                  >
                    <option value="">Selecione um cliente...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.phone ? ` (${c.phone})` : ""}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="quick-client-name" className="text-xs">
                        Nome do Cliente
                      </Label>
                      <Input
                        id="quick-client-name"
                        value={quickClientName}
                        onChange={(e) => setQuickClientName(e.target.value)}
                        placeholder="Ex: João da Silva"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="quick-client-phone" className="text-xs">
                        Telefone / WhatsApp
                      </Label>
                      <Input
                        id="quick-client-phone"
                        value={quickClientPhone}
                        onChange={(e) => setQuickClientPhone(e.target.value)}
                        placeholder="Ex: (11) 99999-9999"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={saveQuickClient}
                      onChange={(e) => setSaveQuickClient(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    Salvar este cliente na minha carteira
                  </label>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumo Financeiro</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
              {QUOTE_ITEM_CATEGORY_ORDER.map((cat) => {
                const cfg = QUOTE_ITEM_CATEGORY_CONFIG[cat];
                return (
                  <div
                    key={cat}
                    className="flex items-center justify-between text-slate-600"
                  >
                    <span>{cfg.summaryLabel}</span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(categorySubtotals[cat])}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-between text-sm text-slate-600">
              <span>Subtotal Geral ({items.length} itens)</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 text-sm">
              <Label htmlFor="quote-discount" className="text-slate-600">
                Desconto (%)
              </Label>
              <Input
                id="quote-discount"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="w-24 text-right"
              />
            </div>

            {discountPct > 0 && (
              <div className="flex justify-between text-sm text-rose-600">
                <span>Valor do desconto</span>
                <span>- {formatCurrency(discountValue)}</span>
              </div>
            )}

            <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
              <span className="text-base font-semibold text-slate-900">
                Total Geral da Obra
              </span>
              <span className="text-2xl font-bold text-emerald-600">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Itens do Orçamento */}
      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              Itens, Materiais e Serviços da Obra
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Separe os custos por etapa para facilitar o entendimento e acerto com o cliente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {catalogItems.length > 0 && (
              <div className="flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-slate-400" />
                <Select
                  aria-label="Adicionar do catálogo"
                  value=""
                  onChange={(e) => addFromCatalog(e.target.value)}
                  className="w-56"
                >
                  <option value="">+ Adicionar do catálogo...</option>
                  {catalogItems.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({formatCurrency(cat.unit_price)})
                    </option>
                  ))}
                </Select>
              </div>
            )}
            {QUOTE_ITEM_CATEGORY_ORDER.map((cat) => (
              <Button
                key={cat}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addEmptyItem(cat)}
              >
                <Plus className="h-4 w-4" />
                {QUOTE_ITEM_CATEGORY_CONFIG[cat].label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {QUOTE_ITEM_CATEGORY_ORDER.map((cat) => {
            const cfg = QUOTE_ITEM_CATEGORY_CONFIG[cat];
            const sectionItems = items
              .map((item, originalIndex) => ({ item, originalIndex }))
              .filter(
                ({ item }) => normalizeQuoteItemCategory(item.category) === cat
              );

            return (
              <div
                key={cat}
                className="rounded-xl border border-slate-200 overflow-hidden"
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 ${cfg.headerBgClass}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.badgeClass}`}
                    >
                      {cfg.sectionTitle}
                    </span>
                    <span className="text-xs text-slate-500">
                      {sectionItems.length}{" "}
                      {sectionItems.length === 1 ? "item" : "itens"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-800">
                      {formatCurrency(categorySubtotals[cat])}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => addEmptyItem(cat)}
                      className="h-7 px-2 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar
                    </Button>
                  </div>
                </div>

                <div className="p-3 space-y-3 bg-white">
                  {sectionItems.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2 text-center">
                      Nenhum item nesta categoria. Clique em &quot;Adicionar&quot; para incluir.
                    </p>
                  ) : (
                    sectionItems.map(({ item, originalIndex }) => {
                      const hasCustomUnit =
                        item.unit &&
                        !CONSTRUCTION_UNITS.includes(
                          item.unit as (typeof CONSTRUCTION_UNITS)[number]
                        );

                      return (
                        <div
                          key={item._key}
                          className={`rounded-lg border border-slate-200 border-l-4 ${cfg.borderClass} bg-slate-50/50 p-3 space-y-3`}
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                            <div className="md:col-span-3 space-y-1">
                              <Label className="text-xs">Categoria</Label>
                              <Select
                                value={normalizeQuoteItemCategory(item.category)}
                                onChange={(e) =>
                                  updateItem(originalIndex, {
                                    category: normalizeQuoteItemCategory(
                                      e.target.value
                                    ),
                                  })
                                }
                              >
                                {QUOTE_ITEM_CATEGORY_ORDER.map((catOpt) => (
                                  <option key={catOpt} value={catOpt}>
                                    {QUOTE_ITEM_CATEGORY_CONFIG[catOpt].label}
                                  </option>
                                ))}
                              </Select>
                            </div>
                            <div className="md:col-span-6 space-y-1">
                              <Label className="text-xs">Descrição *</Label>
                              <Input
                                value={item.description}
                                onChange={(e) =>
                                  updateItem(originalIndex, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Ex: Assentamento de cerâmica, Cimento..."
                              />
                            </div>
                            <div className="md:col-span-3 space-y-1">
                              <Label className="text-xs">
                                Especificação / Medida
                              </Label>
                              <Input
                                value={item.specification || ""}
                                onChange={(e) =>
                                  updateItem(originalIndex, {
                                    specification: e.target.value,
                                  })
                                }
                                placeholder="Ex: 60x60cm, 50kg, Parede sala"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            <div className="md:col-span-2 space-y-1">
                              <Label className="text-xs">Un.</Label>
                              <Select
                                value={item.unit}
                                onChange={(e) =>
                                  updateItem(originalIndex, {
                                    unit: e.target.value,
                                  })
                                }
                              >
                                {hasCustomUnit && (
                                  <option value={item.unit}>{item.unit}</option>
                                )}
                                {CONSTRUCTION_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </Select>
                            </div>
                            <div className="md:col-span-3 space-y-1">
                              <Label className="text-xs">Qtd.</Label>
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateItem(originalIndex, {
                                      quantity: Number(e.target.value),
                                    })
                                  }
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  onClick={() =>
                                    setCalculatorItemIndex(originalIndex)
                                  }
                                  title="Calculadora de obra (m² / peças)"
                                  aria-label="Calculadora de obra"
                                  className="shrink-0"
                                >
                                  <Calculator className="h-4 w-4 text-slate-600" />
                                </Button>
                              </div>
                            </div>
                            <div className="md:col-span-3 space-y-1">
                              <Label className="text-xs">Valor Unit. (R$)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unit_price}
                                onChange={(e) =>
                                  updateItem(originalIndex, {
                                    unit_price: Number(e.target.value),
                                  })
                                }
                              />
                            </div>
                            <div className="md:col-span-4 flex items-center justify-between gap-2 pt-2 md:pt-0">
                              <div className="text-right flex-1">
                                <span className="block text-[11px] text-slate-500">
                                  Subtotal
                                </span>
                                <span className="text-sm font-semibold text-slate-900">
                                  {formatCurrency(item.total_price)}
                                </span>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeItem(originalIndex)}
                                className="text-slate-400 hover:text-rose-600"
                                aria-label="Remover item"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Observações */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Observações e Condições</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Prazo de execução de 10 dias úteis. Pagamento 50% na aprovação e 50% na entrega."
            rows={3}
          />
        </CardContent>
      </Card>

      <WorkCalculatorDialog
        open={calculatorItemIndex !== null}
        onOpenChange={(open) => {
          if (!open) setCalculatorItemIndex(null);
        }}
        itemDescription={
          calculatorItemIndex !== null
            ? items[calculatorItemIndex]?.description
            : undefined
        }
        onApply={({ quantity, unit }) => {
          if (calculatorItemIndex !== null) {
            updateItem(calculatorItemIndex, { quantity, unit });
          }
        }}
      />
    </form>
  );
}

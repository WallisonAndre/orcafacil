"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, normalizeQuoteItemCategory } from "@/lib/utils";
import { QuoteBuilder } from "@/components/quotes/quote-builder";
import type { Quote, QuoteItem } from "@/types/database";

export default function EditarOrcamentoPage() {
  const params = useParams<{ id: string }>();
  const configured = isSupabaseConfigured();
  const [quote, setQuote] = React.useState<Quote | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);

  React.useEffect(() => {
    if (!configured || !params?.id) {
      setLoading(false);
      return;
    }

    const loadQuote = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("quotes")
        .select("*, items:quote_items(*)")
        .eq("id", params.id)
        .single();

      if (error || !data) {
        setNotFound(true);
      } else {
        const sortedItems = [...((data.items || []) as QuoteItem[])]
          .sort((a, b) => a.position - b.position)
          .map((item) => ({
            ...item,
            category: normalizeQuoteItemCategory(item.category),
            specification: item.specification ?? "",
          }));
        setQuote({ ...(data as Quote), items: sortedItems });
      }
      setLoading(false);
    };

    loadQuote();
  }, [configured, params?.id]);

  if (loading) {
    return <p className="text-sm text-slate-500">Carregando orçamento...</p>;
  }

  if (notFound) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-slate-600">Orçamento não encontrado.</p>
      </div>
    );
  }

  return <QuoteBuilder initialQuote={quote} />;
}

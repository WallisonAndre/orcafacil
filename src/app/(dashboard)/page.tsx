"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileText,
  Users,
  CheckCircle2,
  Clock,
  Plus,
  ArrowRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatCurrency,
  formatDate,
  isSupabaseConfigured,
  QUOTE_STATUS_CONFIG,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Quote } from "@/types/database";

export default function DashboardPage() {
  const configured = isSupabaseConfigured();
  const [quotes, setQuotes] = React.useState<Quote[]>([]);
  const [clientsCount, setClientsCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      const supabase = createClient();
      const [quotesRes, clientsRes] = await Promise.all([
        supabase
          .from("quotes")
          .select("*, client:clients(id, name)")
          .order("created_at", { ascending: false }),
        supabase.from("clients").select("id", { count: "exact", head: true }),
      ]);

      if (quotesRes.data) setQuotes(quotesRes.data as Quote[]);
      if (typeof clientsRes.count === "number") setClientsCount(clientsRes.count);
      setLoading(false);
    };

    loadData();
  }, [configured]);

  const approvedTotal = quotes
    .filter((q) => q.status === "approved")
    .reduce((acc, q) => acc + Number(q.total_amount || 0), 0);

  const pendingTotal = quotes
    .filter((q) => q.status === "sent" || q.status === "draft")
    .reduce((acc, q) => acc + Number(q.total_amount || 0), 0);

  const recentQuotes = quotes.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Visão geral dos seus orçamentos, propostas aprovadas e clientes.
          </p>
        </div>
        <Link href="/orcamentos/novo">
          <Button variant="primary">
            <Plus className="h-4 w-4" />
            Novo Orçamento
          </Button>
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Total de Orçamentos
            </CardTitle>
            <FileText className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "—" : quotes.length}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Propostas cadastradas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Valor Aprovado
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {loading ? "—" : formatCurrency(approvedTotal)}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Orçamentos fechados
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Em Aberto
            </CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "—" : formatCurrency(pendingTotal)}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Rascunhos e enviados
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Clientes Ativos
            </CardTitle>
            <Users className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "—" : clientsCount}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Base de contatos
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Orçamentos Recentes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Orçamentos Recentes</CardTitle>
            <CardDescription>
              Últimas propostas criadas no sistema.
            </CardDescription>
          </div>
          <Link href="/orcamentos">
            <Button variant="ghost" size="sm">
              Ver todos
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Carregando orçamentos...
            </p>
          ) : recentQuotes.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Nenhum orçamento criado ainda.
              </p>
              <Link href="/orcamentos/novo">
                <Button variant="outline" size="sm">
                  Criar primeiro orçamento
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentQuotes.map((quote) => {
                const statusCfg = QUOTE_STATUS_CONFIG[quote.status];
                return (
                  <Link
                    key={quote.id}
                    href={`/orcamentos/${quote.id}`}
                    className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {quote.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {quote.quote_number} •{" "}
                        {quote.client?.name || quote.client_name || "Sem cliente"} •{" "}
                        {formatDate(quote.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusCfg.className}`}
                      >
                        {statusCfg.label}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatCurrency(quote.total_amount)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

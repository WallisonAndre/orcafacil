"use client";

import * as React from "react";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatCurrency,
  getErrorMessage,
  isSupabaseConfigured,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CatalogFormDialog } from "@/components/catalog/catalog-form-dialog";
import type { CatalogItem } from "@/types/database";

export default function CatalogoPage() {
  const configured = isSupabaseConfigured();
  const [items, setItems] = React.useState<CatalogItem[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CatalogItem | null>(null);

  const loadItems = React.useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("catalog_items")
      .select("*")
      .order("name", { ascending: true });
    if (data) setItems(data);
    setLoading(false);
  }, [configured]);

  React.useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleSave = async (
    payload: Omit<CatalogItem, "id" | "created_at" | "user_id">
  ) => {
    if (!configured) {
      throw new Error("Supabase não configurado no arquivo .env.local.");
    }
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error(
        authError?.message || "Usuário não autenticado. Faça login novamente."
      );
    }

    if (editing) {
      const { error } = await supabase
        .from("catalog_items")
        .update(payload)
        .eq("id", editing.id);
      if (error) throw new Error(getErrorMessage(error));
    } else {
      const { error } = await supabase
        .from("catalog_items")
        .insert({ ...payload, user_id: user.id });
      if (error) throw new Error(getErrorMessage(error));
    }
    setEditing(null);
    await loadItems();
  };

  const handleDelete = async (id: string) => {
    if (!configured) return;
    if (!window.confirm("Excluir este item do catálogo?")) return;
    const supabase = createClient();
    await supabase.from("catalog_items").delete().eq("id", id);
    await loadItems();
  };

  const filtered = items.filter(
    (item) =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Catálogo de Itens e Serviços
          </h1>
          <p className="text-sm text-slate-500">
            Cadastre serviços e materiais padrão para inserir com um clique nos orçamentos.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Novo Item
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou categoria..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Carregando catálogo...</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-500">
              {search
                ? "Nenhum item encontrado."
                : "Seu catálogo de itens está vazio."}
            </p>
            {!search && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setDialogOpen(true);
                }}
              >
                Adicionar primeiro item
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Nome / Descrição</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Unidade</th>
                  <th className="px-4 py-3 font-medium text-right">
                    Valor Unit.
                  </th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {item.description && (
                        <p className="text-xs text-slate-500 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{item.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.unit}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(item.unit_price)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditing(item);
                            setDialogOpen(true);
                          }}
                          aria-label="Editar item"
                        >
                          <Pencil className="h-4 w-4 text-slate-500" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(item.id)}
                          aria-label="Excluir item"
                        >
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CatalogFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editing}
        onSave={handleSave}
      />
    </div>
  );
}

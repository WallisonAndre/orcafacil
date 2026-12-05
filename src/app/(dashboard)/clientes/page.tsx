"use client";

import * as React from "react";
import { Plus, Search, Pencil, Trash2, Mail, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, isSupabaseConfigured } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import type { Client } from "@/types/database";

export default function ClientesPage() {
  const configured = isSupabaseConfigured();
  const [clients, setClients] = React.useState<Client[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Client | null>(null);

  const loadClients = React.useCallback(async () => {
    if (!configured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("clients")
      .select("*")
      .order("name", { ascending: true });
    if (data) setClients(data);
    setLoading(false);
  }, [configured]);

  React.useEffect(() => {
    loadClients();
  }, [loadClients]);

  const handleSave = async (
    payload: Omit<Client, "id" | "created_at" | "user_id">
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
        .from("clients")
        .update(payload)
        .eq("id", editing.id);
      if (error) throw new Error(getErrorMessage(error));
    } else {
      const { error } = await supabase
        .from("clients")
        .insert({ ...payload, user_id: user.id });
      if (error) throw new Error(getErrorMessage(error));
    }
    setEditing(null);
    await loadClients();
  };

  const handleDelete = async (id: string) => {
    if (!configured) return;
    if (!window.confirm("Deseja realmente excluir este cliente?")) return;
    const supabase = createClient();
    await supabase.from("clients").delete().eq("id", id);
    await loadClients();
  };

  const filtered = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.document.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
          <p className="text-sm text-slate-500">
            Gerencie sua carteira de clientes para agilizar novos orçamentos.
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
          Novo Cliente
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, e-mail ou CPF/CNPJ..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Carregando clientes...</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-500">
              {search
                ? "Nenhum cliente encontrado com esse filtro."
                : "Você ainda não cadastrou nenhum cliente."}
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
                Cadastrar primeiro cliente
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((client) => (
            <Card key={client.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{client.name}</CardTitle>
                    {client.document && (
                      <p className="text-xs text-slate-500 mt-1">
                        {client.document}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditing(client);
                        setDialogOpen(true);
                      }}
                      aria-label="Editar cliente"
                    >
                      <Pencil className="h-4 w-4 text-slate-500" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(client.id)}
                      aria-label="Excluir cliente"
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-1.5 text-sm text-slate-600">
                {client.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{client.phone}</span>
                  </div>
                )}
                {client.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span className="truncate">{client.email}</span>
                  </div>
                )}
                {client.address && (
                  <p className="text-xs text-slate-500 pt-1 line-clamp-2">
                    {client.address}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ClientFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editing}
        onSave={handleSave}
      />
    </div>
  );
}

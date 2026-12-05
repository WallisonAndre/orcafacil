"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, isSupabaseConfigured } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ConfiguracoesPage() {
  const configured = isSupabaseConfigured();
  const [companyName, setCompanyName] = React.useState("");
  const [document, setDocument] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [pixKey, setPixKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");

  React.useEffect(() => {
    if (!configured) return;
    const loadProfile = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .maybeSingle();
      if (data) {
        setCompanyName(data.company_name || "");
        setDocument(data.document || "");
        setPhone(data.phone || "");
        setEmail(data.email || "");
        setAddress(data.address || "");
        setPixKey(data.pix_key || "");
      }
    };
    loadProfile();
  }, [configured]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");
    if (!configured) {
      setErrorMsg("Configure o Supabase no .env.local para salvar os dados.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado.");

      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        company_name: companyName.trim(),
        document: document.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        pix_key: pixKey.trim(),
        updated_at: new Date().toISOString(),
      });

      if (error) throw new Error(getErrorMessage(error));
      setSuccessMsg("Dados da empresa salvos com sucesso!");
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Erro ao salvar configurações."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configurações</h1>
        <p className="text-sm text-slate-500">
          Defina os dados da sua empresa ou atuação profissional para o cabeçalho dos PDFs.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados da Empresa / Emissor</CardTitle>
          <CardDescription>
            Essas informações aparecerão automaticamente no topo de todos os orçamentos exportados.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="company-name">Nome da Empresa / Profissional</Label>
              <Input
                id="company-name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex: Silva Soluções Elétricas Ltda"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="company-doc">CNPJ / CPF</Label>
                <Input
                  id="company-doc"
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                  placeholder="00.000.000/0001-00"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company-phone">Telefone / WhatsApp</Label>
                <Input
                  id="company-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-email">E-mail Comercial</Label>
              <Input
                id="company-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@suaempresa.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-address">Endereço Completo</Label>
              <Input
                id="company-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Av. Paulista, 1000 - São Paulo, SP"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="company-pix">Chave Pix</Label>
              <Input
                id="company-pix"
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder="CPF, CNPJ, e-mail, celular ou chave aleatória"
              />
              <p className="text-xs text-slate-500">
                Exibida automaticamente no bloco de pagamento dos PDFs gerados.
              </p>
            </div>

            {errorMsg && (
              <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {successMsg}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar Configurações"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

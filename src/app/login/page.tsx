"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/utils";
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

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = React.useState<"login" | "signup">("login");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!configured) {
      setError(
        "Supabase não configurado. Preencha .env.local com suas credenciais."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const signInResponse = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        const sessionResponse = await supabase.auth.getSession();

        if (signInResponse.error) {
          console.error("[OrçaFácil Auth] Erro em signInWithPassword:", {
            error: signInResponse.error,
            sessionResponse,
          });
          setError(
            `Erro no login (${signInResponse.error.status ?? "auth"}): ${signInResponse.error.message}`
          );
          return;
        }

        if (!signInResponse.data.session || !sessionResponse.data.session) {
          console.error("[OrçaFácil Auth] Sessão ausente após login:", {
            signInData: signInResponse.data,
            sessionData: sessionResponse.data,
            sessionError: sessionResponse.error,
          });
          setError(
            `Sessão não gravada nos cookies. signInSession=${Boolean(
              signInResponse.data.session
            )}, getSession=${Boolean(sessionResponse.data.session)}${
              sessionResponse.error ? ` (${sessionResponse.error.message})` : ""
            }`
          );
          return;
        }

        router.refresh();
        window.location.href = "/";
        return;
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        setMessage(
          "Conta criada! Verifique seu e-mail para confirmar o cadastro (ou faça login se a confirmação estiver desativada)."
        );
        setMode("login");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao autenticar. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 font-bold text-slate-950 text-xl">
            O
          </div>
          <CardTitle className="text-2xl">OrçaFácil</CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Entre na sua conta para gerenciar orçamentos e clientes."
              : "Crie sua conta gratuita para começar."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {!configured && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              As variáveis <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ainda
              não foram configuradas. Você pode{" "}
              <button
                type="button"
                onClick={() => router.push("/")}
                className="font-semibold underline cursor-pointer"
              >
                visualizar a interface sem login
              </button>{" "}
              enquanto configura.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="voce@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? "Aguarde..."
                : mode === "login"
                ? "Entrar"
                : "Criar conta"}
            </Button>
          </form>

          <div className="mt-4 text-center text-sm text-slate-500">
            {mode === "login" ? (
              <>
                Ainda não tem conta?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError("");
                  }}
                  className="font-medium text-emerald-600 hover:underline cursor-pointer"
                >
                  Cadastre-se
                </button>
              </>
            ) : (
              <>
                Já possui uma conta?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className="font-medium text-emerald-600 hover:underline cursor-pointer"
                >
                  Fazer login
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

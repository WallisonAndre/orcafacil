import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OrçaFácil — Gestão de Orçamentos e Propostas",
  description:
    "Crie, gerencie e exporte orçamentos profissionais em PDF com cadastro de clientes e catálogo de serviços.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}

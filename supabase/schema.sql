-- Schema do OrçaFácil para Supabase (PostgreSQL)
-- Execute este script no SQL Editor do seu projeto Supabase

-- Extensão para geração de UUIDs
create extension if not exists "pgcrypto";

-- 1. Perfil da empresa / prestador de serviço (usado no cabeçalho do PDF)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_name text not null default '',
  document text default '',
  phone text default '',
  email text default '',
  address text default '',
  pix_key text default '',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Usuários gerenciam próprio perfil"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Clientes
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  email text default '',
  phone text default '',
  document text default '',
  address text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

alter table public.clients enable row level security;

create policy "Usuários gerenciam próprios clientes"
  on public.clients for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Catálogo de itens / serviços reutilizáveis
create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  description text default '',
  unit text not null default 'un',
  unit_price numeric(12, 2) not null default 0,
  category text default 'Serviço',
  created_at timestamptz not null default now()
);

alter table public.catalog_items enable row level security;

create policy "Usuários gerenciam próprio catálogo"
  on public.catalog_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Orçamentos
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  client_id uuid references public.clients(id) on delete set null,
  client_name text default '',
  client_phone text default '',
  quote_number text not null,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'rejected')),
  discount_percent numeric(5, 2) not null default 0,
  total_amount numeric(12, 2) not null default 0,
  valid_until date,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.quotes enable row level security;

create policy "Usuários gerenciam próprios orçamentos"
  on public.quotes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Itens de cada orçamento
create table if not exists public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  description text not null,
  specification text default '',
  category text not null default 'mao_de_obra' check (category in ('mao_de_obra', 'material', 'despesas')),
  unit text not null default 'un',
  quantity numeric(10, 2) not null default 1,
  unit_price numeric(12, 2) not null default 0,
  total_price numeric(12, 2) not null default 0,
  position integer not null default 0
);

alter table public.quote_items enable row level security;

create policy "Usuários gerenciam itens dos próprios orçamentos"
  on public.quote_items for all
  using (
    exists (
      select 1 from public.quotes
      where quotes.id = quote_items.quote_id
      and quotes.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.quotes
      where quotes.id = quote_items.quote_id
      and quotes.user_id = auth.uid()
    )
  );

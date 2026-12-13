-- 007: Financeiro da CFLOW (contratos, receitas, despesas). Só o login mestre vê e edita.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez sem problema.

-- quem é o login mestre (admin com o e-mail da CFLOW)
create or replace function public.e_mestre() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.perfis p join auth.users u on u.id = p.id
    where p.id = auth.uid() and p.papel = 'admin' and lower(u.email) = 'cflowagency@gmail.com'
  )
$$;

-- contrato de cada cliente (fica fora da tabela clientes para a equipe e o cliente não verem o valor)
create table if not exists public.contratos (
  cliente_id uuid primary key references public.clientes(id) on delete cascade,
  valor_mensal numeric not null default 0,
  dia_vencimento integer not null default 10 check (dia_vencimento between 1 and 31),
  inicio date,
  ativo boolean not null default true,
  servicos text not null default '',
  observacoes text not null default '',
  atualizado_em timestamptz not null default now()
);

-- entradas e saídas de dinheiro
create table if not exists public.financeiro (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('receita','despesa')),
  cliente_id uuid references public.clientes(id) on delete set null,
  descricao text not null,
  categoria text not null default '',
  valor numeric not null default 0,
  competencia text not null,                  -- mês a que se refere: AAAA-MM
  vencimento date not null,
  pago boolean not null default false,
  pago_em date,
  criado_em timestamptz not null default now()
);
create index if not exists financeiro_competencia on public.financeiro (competencia);

alter table public.contratos enable row level security;
alter table public.financeiro enable row level security;

drop policy if exists "só mestre contratos" on public.contratos;
create policy "só mestre contratos" on public.contratos for all using (public.e_mestre()) with check (public.e_mestre());
drop policy if exists "só mestre financeiro" on public.financeiro;
create policy "só mestre financeiro" on public.financeiro for all using (public.e_mestre()) with check (public.e_mestre());

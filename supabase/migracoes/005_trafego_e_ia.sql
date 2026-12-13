-- 005: tráfego pago (Meta Ads por cliente) e textos com IA
-- Rode no SQL Editor do Supabase (uma vez). Já está incluído no schema.sql para projetos novos.

alter table public.clientes
  add column if not exists meta_conta_id text,           -- conta de anúncios do cliente (números depois de act_)
  add column if not exists meta_sync_em timestamptz,
  add column if not exists meta_conta jsonb not null default '{}'::jsonb; -- saldo, gasto, forma de pagamento (última leitura)

-- números de cada anúncio por dia (vêm da Meta pela função meta-sync)
create table if not exists public.anuncios_dia (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  ad_id text not null,
  ad_nome text not null default '',
  campanha text not null default '',
  conjunto text not null default '',
  investido numeric not null default 0,
  impressoes integer not null default 0,
  alcance integer not null default 0,
  cliques integer not null default 0,         -- cliques no link
  leads integer not null default 0,           -- formulários
  conversas integer not null default 0,       -- conversas iniciadas (WhatsApp, Direct, Messenger)
  video3s integer not null default 0,         -- visualizações de 3 segundos
  thruplays integer not null default 0,       -- assistiu 15 s ou até o fim
  primary key (cliente_id, data, ad_id)
);
create index if not exists anuncios_dia_cliente_data on public.anuncios_dia (cliente_id, data);

-- dados de cada anúncio (status, texto, botão, imagem)
create table if not exists public.anuncios (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  ad_id text not null,
  nome text not null default '',
  status text not null default '',
  campanha text not null default '',
  texto text not null default '',
  titulo text not null default '',
  botao text not null default '',
  imagem text not null default '',
  link text not null default '',
  atualizado_em timestamptz not null default now(),
  primary key (cliente_id, ad_id)
);

-- o que acontece depois do clique (vem do CRM do cliente, lançado à mão por semana)
create table if not exists public.resultados_semana (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  semana date not null,                       -- segunda-feira da semana
  leads_crm integer,
  agendados integer,
  compareceram integer,
  vendas integer,
  valor_vendido numeric,
  primary key (cliente_id, semana)
);

-- textos gerados ou escritos para anúncios
create table if not exists public.copies (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  teste text not null default '',             -- ganchos novos, corpo novo, só CTA, copy completa
  formato text not null default '',
  base text not null default '',              -- criativos usados como base
  angulo text not null default '',
  gancho text not null default '',
  corpo text not null default '',
  cta text not null default '',
  roteiro text not null default '',
  justificativa text not null default '',
  alertas jsonb not null default '[]'::jsonb, -- pontos de atenção das regras de publicidade
  status text not null default 'ideia' check (status in ('ideia','aprovada','em_teste','vencedora','descartada')),
  autor_id uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);

alter table public.anuncios_dia enable row level security;
alter table public.anuncios enable row level security;
alter table public.resultados_semana enable row level security;
alter table public.copies enable row level security;

drop policy if exists "ver anúncios por dia" on public.anuncios_dia;
create policy "ver anúncios por dia" on public.anuncios_dia for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "ver anúncios" on public.anuncios;
create policy "ver anúncios" on public.anuncios for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "ver resultados" on public.resultados_semana;
create policy "ver resultados" on public.resultados_semana for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow lança resultados" on public.resultados_semana;
create policy "cflow lança resultados" on public.resultados_semana for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow vê e edita copies" on public.copies;
create policy "cflow vê e edita copies" on public.copies for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

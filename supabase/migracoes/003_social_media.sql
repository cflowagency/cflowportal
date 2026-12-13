-- 003: social media completo (perfis do Instagram, linha editorial, ideias, produção, frequência e indicadores)
-- Rode no SQL Editor do Supabase (uma vez). Já está incluído no schema.sql para projetos novos.

-- perfis de rede social de cada cliente (um cliente pode ter vários) com a linha editorial de cada um
create table if not exists public.contas_sociais (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  nome text not null,
  arroba text not null default '',
  posicionamento text not null default '',
  publico text not null default '',
  tom text not null default '',
  meta_posts_semana integer not null default 3,
  meta_stories_dia integer not null default 3,
  pilares jsonb not null default '[]'::jsonb,   -- [{"nome":"...","meta":25,"descricao":"..."}]
  quadros jsonb not null default '[]'::jsonb,   -- [{"nome":"...","formato":"...","frequencia":"..."}]
  seguidores jsonb not null default '{}'::jsonb, -- {"2026-12": 120} seguidores ganhos no mês
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);

-- stories lançados por dia
create table if not exists public.stories_dia (
  conta_id uuid references public.contas_sociais(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  dia date not null,
  qtd integer not null default 0,
  primary key (conta_id, dia)
);

-- posts: ideia sem data, mais formatos e campos de produção
alter table public.posts alter column data drop not null;
alter table public.posts drop constraint if exists posts_tipo_check;
alter table public.posts add constraint posts_tipo_check
  check (tipo in ('Carrossel','Estático','Reels','Stories','Vídeo longo','Live','Collab'));
alter table public.posts drop constraint if exists posts_etapa_check;
alter table public.posts add constraint posts_etapa_check
  check (etapa in ('ideia','texto','design','arte','aprovado','agendado','publicado'));
alter table public.posts
  add column if not exists conta_id uuid references public.contas_sociais(id) on delete set null,
  add column if not exists pilar text not null default '',
  add column if not exists quadro text not null default '',
  add column if not exists responsavel_id uuid references public.perfis(id) on delete set null,
  add column if not exists hora time,
  add column if not exists roteiro text not null default '',
  add column if not exists hashtags text not null default '',
  add column if not exists referencia text not null default '',
  add column if not exists drive_url text not null default '',
  add column if not exists link_publicado text not null default '',
  add column if not exists metricas jsonb not null default '{}'::jsonb; -- alcance, curtidas, comentarios, salvos, compartilhamentos

-- ideias ficam só com a equipe
drop policy if exists "ver posts" on public.posts;
create policy "ver posts" on public.posts for select
  using (public.pode_ver_cliente(cliente_id) and (etapa <> 'ideia' or public.e_da_cflow()));

alter table public.contas_sociais enable row level security;
alter table public.stories_dia enable row level security;
drop policy if exists "ver contas" on public.contas_sociais;
create policy "ver contas" on public.contas_sociais for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow edita contas" on public.contas_sociais;
create policy "cflow edita contas" on public.contas_sociais for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));
drop policy if exists "ver stories" on public.stories_dia;
create policy "ver stories" on public.stories_dia for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "lançar stories" on public.stories_dia;
create policy "lançar stories" on public.stories_dia for all
  using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

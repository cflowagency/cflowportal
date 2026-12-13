-- Rode este arquivo inteiro de uma vez no SQL Editor do Supabase.
-- Pode rodar mesmo se já tiver rodado alguma parte antes: nada é duplicado.

-- Atualização única do banco: junta 004 (criativos, referências, antes e depois) e 005 (tráfego pago e IA).
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez sem problema.


create table if not exists public.criativos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  nome text not null,
  campanha text not null default '',
  formatos text[] not null default '{}',        -- Feed 1:1, Feed 4:5, Stories/Reels 9:16
  briefing text not null default '',            -- objetivo, público, mensagem, o que não pode faltar
  titulo_peca text not null default '',
  texto_apoio text not null default '',
  botao text not null default '',
  copy text not null default '',                -- texto do anúncio / roteiro
  referencia text not null default '',
  prazo date,
  responsavel_id uuid references public.perfis(id) on delete set null,
  etapa text not null default 'ideia' check (etapa in ('ideia','gravar','gravado','edicao','aprovacao','final','no_ar')),
  ajuste text not null default '',
  link_anuncio text not null default '',
  criado_em timestamptz not null default now()
);

create table if not exists public.referencias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  tipo text not null default 'referencia' check (tipo in ('referencia','concorrente')),
  nome text not null,
  instagram text not null default '',
  link text not null default '',
  no_ar_desde date,
  observacoes text not null default '',         -- ângulo, gancho, por que funciona
  imagem text,                                  -- caminho do print no bucket "arquivos"
  criado_em timestamptz not null default now()
);

-- arquivos: ligados a um criativo e autorização de divulgação (antes e depois)
alter table public.arquivos
  add column if not exists criativo_id uuid references public.criativos(id) on delete cascade,
  add column if not exists autorizado boolean not null default false,
  add column if not exists descricao text not null default '';

alter table public.criativos enable row level security;
alter table public.referencias enable row level security;

drop policy if exists "ver criativos" on public.criativos;
create policy "ver criativos" on public.criativos for select
  using (public.pode_ver_cliente(cliente_id) and (etapa <> 'ideia' or public.e_da_cflow()));
drop policy if exists "cflow edita criativos" on public.criativos;
create policy "cflow edita criativos" on public.criativos for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

drop policy if exists "ver referências" on public.referencias;
create policy "ver referências" on public.referencias for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "editar referências" on public.referencias;
create policy "editar referências" on public.referencias for all
  using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

drop policy if exists "cflow edita arquivos" on public.arquivos;
create policy "cflow edita arquivos" on public.arquivos for update
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

-- cliente aprova o criativo final ou pede ajuste
create or replace function public.aprovar_criativo(p_id uuid) returns public.criativos
language plpgsql security definer set search_path = public as $$
declare cr public.criativos;
begin
  select * into cr from public.criativos where id = p_id for update;
  if cr.id is null or not public.pode_ver_cliente(cr.cliente_id) then raise exception 'sem acesso'; end if;
  if cr.etapa <> 'aprovacao' or cr.ajuste <> '' then raise exception 'este criativo não está aguardando aprovação'; end if;
  update public.criativos set etapa = 'final' where id = p_id returning * into cr;
  return cr;
end $$;

create or replace function public.ajuste_criativo(p_id uuid, p_texto text) returns public.criativos
language plpgsql security definer set search_path = public as $$
declare cr public.criativos;
begin
  select * into cr from public.criativos where id = p_id for update;
  if cr.id is null or not public.pode_ver_cliente(cr.cliente_id) then raise exception 'sem acesso'; end if;
  if cr.etapa <> 'aprovacao' then raise exception 'este criativo não está aguardando aprovação'; end if;
  if coalesce(trim(p_texto),'') = '' then raise exception 'escreva o que quer mudar'; end if;
  update public.criativos set ajuste = p_texto where id = p_id returning * into cr;
  return cr;
end $$;

grant execute on function public.aprovar_criativo(uuid) to authenticated;
grant execute on function public.ajuste_criativo(uuid, text) to authenticated;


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

-- 006: espaço da própria CFLOW, tratada como cliente (social media, criativos, tráfego e IA da nossa marca)

alter table public.clientes add column if not exists interno boolean not null default false;

insert into public.clientes (nome, nicho, cor, interno)
select 'CFLOW', 'Nossa marca', 'blue', true
where not exists (select 1 from public.clientes where interno);

-- toda a equipe trabalha na marca da CFLOW
insert into public.equipe_clientes (perfil_id, cliente_id)
select p.id, c.id from public.perfis p cross join public.clientes c
where p.papel = 'equipe' and c.interno
on conflict do nothing;

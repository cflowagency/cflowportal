-- 004: criativos de anúncio (esteira do pedido até no ar), referências e concorrentes, antes e depois autorizados
-- Rode no SQL Editor do Supabase (uma vez). Já está incluído no schema.sql para projetos novos.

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

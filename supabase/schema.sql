-- CFLOW Portal: banco de dados (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do Supabase, uma vez.

create extension if not exists "pgcrypto";

-- ---------- tabelas ----------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  nicho text not null default '',
  cor text not null default 'purple',          -- purple | blue | red | pink | orange | green | cyan
  logo_url text,
  contato text default '',
  meta_label text default '',
  meta_alvo integer,
  meta_atual integer,
  trello_list_id text,                         -- lista "Design a fazer" deste cliente (opcional)
  criado_em timestamptz not null default now()
);

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  funcao text default '',
  papel text not null default 'equipe' check (papel in ('admin','equipe','cliente')),
  cliente_id uuid references public.clientes(id) on delete set null, -- só para papel = cliente
  foto_url text,
  criado_em timestamptz not null default now()
);

create table public.equipe_clientes (
  perfil_id uuid references public.perfis(id) on delete cascade,
  cliente_id uuid references public.clientes(id) on delete cascade,
  primary key (perfil_id, cliente_id)
);

create table public.base_blocos (
  cliente_id uuid references public.clientes(id) on delete cascade,
  bloco text not null,                         -- negocio, servicos, publico, persona, ...
  campos jsonb not null default '[]'::jsonb,   -- [["Título","Valor"], ...]
  atualizado_em timestamptz not null default now(),
  primary key (cliente_id, bloco)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  tipo text not null default 'Carrossel' check (tipo in ('Carrossel','Estático','Reels')),
  titulo text not null,
  legenda text not null default '',
  etapa text not null default 'texto' check (etapa in ('texto','design','arte','aprovado','agendado','publicado')),
  ajuste text not null default '',             -- preenchido quando o cliente pede ajuste
  arte_url text,
  trello_card_url text,
  criado_em timestamptz not null default now()
);

create table public.post_eventos (
  id bigserial primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  tipo text not null,                          -- aprovou_texto, aprovou_arte, pediu_ajuste, reenviou, arte_enviada, agendou
  texto text default '',
  autor_id uuid references public.perfis(id),
  criado_em timestamptz not null default now()
);

create table public.pendencias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  texto text not null,
  com_quem text not null default 'Cliente' check (com_quem in ('Cliente','CFLOW')),
  prazo date,
  feito boolean not null default false,
  criado_em timestamptz not null default now()
);

-- páginas de texto das abas (estratégia, linha editorial, datas, stories, análises, identidade)
create table public.paginas (
  cliente_id uuid references public.clientes(id) on delete cascade,
  aba text not null,
  secoes jsonb not null default '[]'::jsonb,   -- [{"titulo":"...","texto":"..."}]
  atualizado_em timestamptz not null default now(),
  primary key (cliente_id, aba)
);

create table public.arquivos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  pasta text not null default 'Geral',
  nome text not null,
  caminho text not null,                       -- caminho no bucket "arquivos"
  enviado_por uuid references public.perfis(id),
  criado_em timestamptz not null default now()
);

-- ---------- quem pode ver o quê ----------
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as
$$ select papel from public.perfis where id = auth.uid() $$;

create or replace function public.pode_ver_cliente(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid()
      and ( p.papel = 'admin'
         or (p.papel = 'cliente' and p.cliente_id = cid)
         or (p.papel = 'equipe' and exists (select 1 from public.equipe_clientes ec where ec.perfil_id = p.id and ec.cliente_id = cid)) )
  )
$$;

create or replace function public.e_da_cflow() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select papel in ('admin','equipe') from public.perfis where id = auth.uid()), false) $$;

alter table public.clientes enable row level security;
alter table public.perfis enable row level security;
alter table public.equipe_clientes enable row level security;
alter table public.base_blocos enable row level security;
alter table public.posts enable row level security;
alter table public.post_eventos enable row level security;
alter table public.pendencias enable row level security;
alter table public.paginas enable row level security;
alter table public.arquivos enable row level security;

-- clientes
create policy "ver clientes" on public.clientes for select using (public.pode_ver_cliente(id));
create policy "admin cria clientes" on public.clientes for insert with check (public.meu_papel() = 'admin');
create policy "cflow edita clientes" on public.clientes for update using (public.e_da_cflow() and public.pode_ver_cliente(id));

-- perfis
create policy "ver o próprio perfil e a equipe" on public.perfis for select
  using (id = auth.uid() or public.e_da_cflow());
create policy "editar o próprio perfil" on public.perfis for update using (id = auth.uid() or public.meu_papel() = 'admin');

-- equipe_clientes
create policy "cflow vê vínculos" on public.equipe_clientes for select using (public.e_da_cflow());
create policy "admin gerencia vínculos" on public.equipe_clientes for all using (public.meu_papel() = 'admin') with check (public.meu_papel() = 'admin');

-- base, pendências, páginas: todos que veem o cliente leem; base e pendências o cliente também edita
create policy "ver base" on public.base_blocos for select using (public.pode_ver_cliente(cliente_id));
create policy "editar base" on public.base_blocos for all using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

create policy "ver pendências" on public.pendencias for select using (public.pode_ver_cliente(cliente_id));
create policy "editar pendências" on public.pendencias for all using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

create policy "ver páginas" on public.paginas for select using (public.pode_ver_cliente(cliente_id));
create policy "cflow edita páginas" on public.paginas for all using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

-- posts: cliente só lê; mudanças de etapa do cliente passam pelas funções abaixo
create policy "ver posts" on public.posts for select using (public.pode_ver_cliente(cliente_id));
create policy "cflow edita posts" on public.posts for all using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

create policy "ver histórico" on public.post_eventos for select using (public.pode_ver_cliente(cliente_id));

create policy "ver arquivos" on public.arquivos for select using (public.pode_ver_cliente(cliente_id));
create policy "enviar arquivos" on public.arquivos for insert with check (public.pode_ver_cliente(cliente_id));

-- ---------- fluxo de aprovação ----------
create or replace function public.aprovar_post(p_id uuid) returns public.posts
language plpgsql security definer set search_path = public as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_id for update;
  if p.id is null or not public.pode_ver_cliente(p.cliente_id) then raise exception 'sem acesso'; end if;
  if p.ajuste <> '' then raise exception 'post com ajuste pendente'; end if;
  if p.etapa = 'texto' then
    -- arte antecipada (subida pela admin antes do texto ser aprovado): pula o design
    update public.posts
      set etapa = case when coalesce(arte_url, '') <> '' then 'arte' else 'design' end
      where id = p_id returning * into p;
    insert into public.post_eventos(post_id, cliente_id, tipo, autor_id) values (p_id, p.cliente_id, 'aprovou_texto', auth.uid());
  elsif p.etapa = 'arte' then
    update public.posts set etapa = 'aprovado' where id = p_id returning * into p;
    insert into public.post_eventos(post_id, cliente_id, tipo, autor_id) values (p_id, p.cliente_id, 'aprovou_arte', auth.uid());
  else
    raise exception 'este post não está aguardando aprovação';
  end if;
  return p;
end $$;

create or replace function public.pedir_ajuste(p_id uuid, p_texto text) returns public.posts
language plpgsql security definer set search_path = public as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_id for update;
  if p.id is null or not public.pode_ver_cliente(p.cliente_id) then raise exception 'sem acesso'; end if;
  if p.etapa not in ('texto','arte') then raise exception 'este post não está aguardando aprovação'; end if;
  if coalesce(trim(p_texto),'') = '' then raise exception 'escreva o que quer mudar'; end if;
  update public.posts set ajuste = p_texto where id = p_id returning * into p;
  insert into public.post_eventos(post_id, cliente_id, tipo, texto, autor_id) values (p_id, p.cliente_id, 'pediu_ajuste', p_texto, auth.uid());
  return p;
end $$;

grant execute on function public.aprovar_post(uuid) to authenticated;
grant execute on function public.pedir_ajuste(uuid, text) to authenticated;

-- ---------- perfil criado junto com o usuário ----------
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, funcao, papel, cliente_id)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(new.raw_user_meta_data->>'funcao',''),
          coalesce(new.raw_user_meta_data->>'papel','equipe'),
          nullif(new.raw_user_meta_data->>'cliente_id','')::uuid);
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- ---------- fotos e materiais (Storage) ----------
insert into storage.buckets (id, name, public) values ('arquivos','arquivos', false) on conflict do nothing;
-- caminho do arquivo começa com o id do cliente: <cliente_id>/<pasta>/<nome>
create policy "ver arquivos do cliente" on storage.objects for select
  using (bucket_id = 'arquivos' and public.pode_ver_cliente(((storage.foldername(name))[1])::uuid));
create policy "enviar arquivos do cliente" on storage.objects for insert
  with check (bucket_id = 'arquivos' and public.pode_ver_cliente(((storage.foldername(name))[1])::uuid));

-- ---------- fotos de perfil e logos (002) ----------

-- pasta pública só para fotos de perfil e logos (carregam rápido, sem link temporário)
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true) on conflict do nothing;

-- caminhos: perfis/<id do usuário>/<arquivo>  e  clientes/<id do cliente>/<arquivo>
drop policy if exists "enviar fotos e logos" on storage.objects;
create policy "enviar fotos e logos" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos' and (
      ((storage.foldername(name))[1] = 'perfis'
        and ((storage.foldername(name))[2] = auth.uid()::text or public.meu_papel() = 'admin'))
      or ((storage.foldername(name))[1] = 'clientes'
        and public.e_da_cflow() and public.pode_ver_cliente(((storage.foldername(name))[2])::uuid))
    )
  );

-- só admin muda papel e cliente de um perfil (cada pessoa ainda edita nome, função e foto)
create or replace function public.proteger_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(public.meu_papel(), '') <> 'admin'
     and (new.papel is distinct from old.papel or new.cliente_id is distinct from old.cliente_id) then
    raise exception 'só admin pode mudar o acesso de alguém';
  end if;
  return new;
end $$;

drop trigger if exists proteger_perfil on public.perfis;
create trigger proteger_perfil before update on public.perfis
  for each row execute function public.proteger_perfil();

-- ---------- social media (003) ----------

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

-- ---------- criativos, referências e antes e depois (004) ----------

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

-- ---------- tráfego pago e IA (005) ----------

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

-- ---------- financeiro (007) ----------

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

-- ---------- benchmarking (008) ----------
-- 008: Benchmarking com IA (relatórios do agente por cliente). Só a equipe CFLOW vê.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez sem problema.

create table if not exists public.benchmarks (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  autor_id uuid references public.perfis(id) on delete set null,
  foco text not null default '',               -- o que a equipe pediu para olhar com mais atenção
  com_web boolean not null default true,       -- se o agente pesquisou na internet
  status text not null default 'gerando' check (status in ('gerando','pronto','erro')),
  relatorio jsonb,                             -- resultado do agente
  erro text not null default '',
  criado_em timestamptz not null default now(),
  concluido_em timestamptz
);
create index if not exists benchmarks_cliente on public.benchmarks (cliente_id, criado_em desc);

alter table public.benchmarks enable row level security;
drop policy if exists "cflow vê e edita benchmarks" on public.benchmarks;
create policy "cflow vê e edita benchmarks" on public.benchmarks for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

-- ---------- crescimento (009) ----------
-- 009: relatório do mês, linha do tempo, satisfação (NPS), metas do trimestre, primeiros passos,
-- datas do nicho, capacidade da equipe, lembretes de aprovação e propostas.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez sem problema.

-- WhatsApp do cliente (para lembretes e relatório) e começo da parceria
alter table public.clientes
  add column if not exists whatsapp text not null default '',
  add column if not exists inicio_parceria date;

-- desde quando o post / criativo está na etapa atual (para saber o que está parado há mais de 48 h)
alter table public.posts add column if not exists etapa_desde timestamptz not null default now();
alter table public.criativos add column if not exists etapa_desde timestamptz not null default now();

create or replace function public.marcar_etapa_desde() returns trigger
language plpgsql as $$
begin
  if new.etapa is distinct from old.etapa or new.ajuste is distinct from old.ajuste then
    new.etapa_desde = now();
  end if;
  return new;
end $$;

drop trigger if exists posts_etapa_desde on public.posts;
create trigger posts_etapa_desde before update on public.posts
  for each row execute function public.marcar_etapa_desde();
drop trigger if exists criativos_etapa_desde on public.criativos;
create trigger criativos_etapa_desde before update on public.criativos
  for each row execute function public.marcar_etapa_desde();

-- relatório do mês: os números saem do portal; aqui ficam os textos da equipe
create table if not exists public.relatorios (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  mes text not null,                           -- AAAA-MM
  destaques text not null default '',
  proximo_foco text not null default '',
  enviado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (cliente_id, mes)
);

-- marcos e conquistas da parceria (o resto da linha do tempo sai sozinho do portal)
create table if not exists public.marcos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  titulo text not null,
  descricao text not null default '',
  tipo text not null default 'marco' check (tipo in ('marco','conquista','entrega')),
  criado_em timestamptz not null default now()
);

-- termômetro de satisfação: uma nota por mês
create table if not exists public.nps (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  mes text not null,                           -- AAAA-MM
  nota integer not null check (nota between 0 and 10),
  comentario text not null default '',
  autor_id uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  primary key (cliente_id, mes)
);

-- metas do trimestre com placar
create table if not exists public.metas_trimestre (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  trimestre text not null,                     -- ex.: 2026-T4
  titulo text not null,
  alvo numeric not null default 0,
  atual numeric not null default 0,
  unidade text not null default '',
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);

-- primeiros passos do cliente novo (itens marcados à mão)
create table if not exists public.onboarding (
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  item text not null,
  feito boolean not null default false,
  feito_em timestamptz,
  primary key (cliente_id, item)
);

-- datas próprias do cliente (aniversário da marca, eventos, campanhas)
create table if not exists public.datas_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  titulo text not null,
  ideia text not null default '',
  anual boolean not null default true,
  criado_em timestamptz not null default now()
);

-- quantas peças cada pessoa da equipe dá conta por semana
create table if not exists public.capacidade (
  perfil_id uuid primary key references public.perfis(id) on delete cascade,
  pecas_semana integer not null default 15
);

-- pacotes e propostas comerciais (só o login mestre)
create table if not exists public.pacotes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  preco numeric not null default 0,
  descricao text not null default '',
  itens text not null default '',              -- um por linha
  ordem integer not null default 0
);
create table if not exists public.propostas (
  id uuid primary key default gen_random_uuid(),
  para text not null,
  nicho text not null default '',
  contato text not null default '',
  dados jsonb not null default '{}'::jsonb,    -- pacotes escolhidos, desconto, validade, textos
  criado_em timestamptz not null default now()
);

alter table public.relatorios enable row level security;
alter table public.marcos enable row level security;
alter table public.nps enable row level security;
alter table public.metas_trimestre enable row level security;
alter table public.onboarding enable row level security;
alter table public.datas_cliente enable row level security;
alter table public.capacidade enable row level security;
alter table public.pacotes enable row level security;
alter table public.propostas enable row level security;

drop policy if exists "ver relatórios" on public.relatorios;
create policy "ver relatórios" on public.relatorios for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow edita relatórios" on public.relatorios;
create policy "cflow edita relatórios" on public.relatorios for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

drop policy if exists "ver marcos" on public.marcos;
create policy "ver marcos" on public.marcos for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow edita marcos" on public.marcos;
create policy "cflow edita marcos" on public.marcos for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

drop policy if exists "ver nps" on public.nps;
create policy "ver nps" on public.nps for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cliente dá nota" on public.nps;
create policy "cliente dá nota" on public.nps for insert with check (public.pode_ver_cliente(cliente_id));
drop policy if exists "cliente muda nota" on public.nps;
create policy "cliente muda nota" on public.nps for update using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

drop policy if exists "ver metas" on public.metas_trimestre;
create policy "ver metas" on public.metas_trimestre for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow edita metas" on public.metas_trimestre;
create policy "cflow edita metas" on public.metas_trimestre for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

drop policy if exists "ver e marcar primeiros passos" on public.onboarding;
create policy "ver e marcar primeiros passos" on public.onboarding for all
  using (public.pode_ver_cliente(cliente_id)) with check (public.pode_ver_cliente(cliente_id));

drop policy if exists "ver datas do cliente" on public.datas_cliente;
create policy "ver datas do cliente" on public.datas_cliente for select using (public.pode_ver_cliente(cliente_id));
drop policy if exists "cflow edita datas do cliente" on public.datas_cliente;
create policy "cflow edita datas do cliente" on public.datas_cliente for all
  using (public.e_da_cflow() and public.pode_ver_cliente(cliente_id)) with check (public.e_da_cflow() and public.pode_ver_cliente(cliente_id));

drop policy if exists "cflow vê capacidade" on public.capacidade;
create policy "cflow vê capacidade" on public.capacidade for select using (public.e_da_cflow());
drop policy if exists "admin edita capacidade" on public.capacidade;
create policy "admin edita capacidade" on public.capacidade for all
  using (public.meu_papel() = 'admin') with check (public.meu_papel() = 'admin');

drop policy if exists "só mestre pacotes" on public.pacotes;
create policy "só mestre pacotes" on public.pacotes for all using (public.e_mestre()) with check (public.e_mestre());
drop policy if exists "só mestre propostas" on public.propostas;
create policy "só mestre propostas" on public.propostas for all using (public.e_mestre()) with check (public.e_mestre());

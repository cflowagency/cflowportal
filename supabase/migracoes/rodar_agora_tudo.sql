-- Rode este arquivo inteiro de uma vez no SQL Editor do Supabase.
-- Pode rodar mesmo se já tiver rodado alguma parte antes: nada é duplicado.
-- Junta tudo de 004 a 009 (criativos, tráfego e IA, CFLOW como cliente, financeiro, benchmarking,
-- relatório do mês, satisfação, metas do trimestre, primeiros passos, datas, capacidade e propostas).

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

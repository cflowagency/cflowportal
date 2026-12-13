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

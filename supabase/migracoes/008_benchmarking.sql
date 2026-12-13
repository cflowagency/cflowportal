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

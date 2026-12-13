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

-- 002: fotos de perfil e logos dos clientes + proteção do papel no perfil
-- Rode no SQL Editor do Supabase (uma vez). Já está incluído no schema.sql para projetos novos.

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

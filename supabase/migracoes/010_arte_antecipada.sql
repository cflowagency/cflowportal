-- Arte antecipada: a admin pode subir a arte antes do cliente aprovar o texto.
-- Quando o cliente aprova o texto e a arte já existe, o post pula o design e vai
-- direto para o cliente aprovar a arte. Cole no SQL Editor do Supabase e clique em Run.
-- Pode rodar mais de uma vez sem problema.

create or replace function public.aprovar_post(p_id uuid) returns public.posts
language plpgsql security definer set search_path = public as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_id for update;
  if p.id is null or not public.pode_ver_cliente(p.cliente_id) then raise exception 'sem acesso'; end if;
  if p.ajuste <> '' then raise exception 'post com ajuste pendente'; end if;
  if p.etapa = 'texto' then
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

grant execute on function public.aprovar_post(uuid) to authenticated;

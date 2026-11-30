// Cria o card no Trello quando o cliente aprova o texto de um post.
// Segredos (supabase secrets set ...): TRELLO_KEY, TRELLO_TOKEN, TRELLO_LIST_ID (lista padrão "Design a fazer")
// Deploy: supabase functions deploy trello-card
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const key = Deno.env.get("TRELLO_KEY"), token = Deno.env.get("TRELLO_TOKEN");
  if (!key || !token) return json({ ok: false, motivo: "Trello não configurado" });

  // lê o post com a permissão de quem chamou (o cliente que aprovou)
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { post_id, portal_url } = await req.json();
  const { data: post } = await sb.from("posts").select("*, clientes(nome, trello_list_id)").eq("id", post_id).single();
  if (!post || post.etapa !== "design") return json({ ok: false, motivo: "Post não está no design" });

  const lista = post.clientes?.trello_list_id || Deno.env.get("TRELLO_LIST_ID");
  const prazo = new Date(post.data + "T12:00:00Z");
  prazo.setUTCDate(prazo.getUTCDate() - 2);
  const desc = [
    `**Cliente:** ${post.clientes?.nome}`,
    `**Formato:** ${post.tipo} · **Data do post:** ${post.data.split("-").reverse().join("/")}`,
    "", "**Texto aprovado pelo cliente:**", post.legenda, "",
    portal_url ? `Base da marca, identidade e fotos: ${portal_url}` : "",
  ].join("\n");

  const params = new URLSearchParams({ key, token, idList: lista!, name: `${post.clientes?.nome} · ${post.titulo}`, desc, due: prazo.toISOString() });
  const r = await fetch(`https://api.trello.com/1/cards?${params}`, { method: "POST" });
  if (!r.ok) return json({ ok: false, motivo: await r.text() }, 502);
  const card = await r.json();

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.from("posts").update({ trello_card_url: card.shortUrl }).eq("id", post_id);
  return json({ ok: true, url: card.shortUrl });
});

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

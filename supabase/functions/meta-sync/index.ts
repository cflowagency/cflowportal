// Traz da Meta Ads os números dos anúncios de um cliente (por anúncio e por dia), os dados de cada anúncio e o saldo da conta.
// Segredos (supabase secrets set ...):
//   META_TOKEN        token de usuário do sistema do Business Manager da CFLOW com acesso às contas de anúncio dos clientes (permissão ads_read)
//   META_API_VERSION  opcional, padrão v25.0
// Deploy: supabase functions deploy meta-sync
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const num = (v: unknown) => Number(v ?? 0) || 0;
const acao = (lista: { action_type: string; value: string }[] | undefined, tipos: string[]) =>
  (lista || []).filter((a) => tipos.includes(a.action_type)).reduce((t, a) => t + num(a.value), 0);
const LEADS = ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"];
const CONVERSAS = ["onsite_conversion.messaging_conversation_started_7d"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = Deno.env.get("META_TOKEN");
  if (!token) return json({ erro: "A ligação com a Meta ainda não foi configurada (falta o segredo META_TOKEN no Supabase)." });
  const versao = Deno.env.get("META_API_VERSION") || "v25.0";
  const G = `https://graph.facebook.com/${versao}`;

  // quem chamou precisa ser da CFLOW e ver este cliente
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { cliente_id, dias = 30 } = await req.json();
  const { data: eu } = await sb.rpc("e_da_cflow");
  const { data: cli } = await sb.from("clientes").select("id, meta_conta_id").eq("id", cliente_id).single();
  if (!eu || !cli) return json({ erro: "Sem acesso a este cliente." }, 403);
  const conta = String(cli.meta_conta_id || "").replace(/\D/g, "");
  if (!conta) return json({ erro: "Cadastre o número da conta de anúncios do cliente primeiro." });

  const get = async (url: string) => {
    const r = await fetch(url);
    const b = await r.json();
    if (b.error) throw new Error(b.error.error_user_msg || b.error.message);
    return b;
  };
  const todas = async (url: string) => {
    const out: any[] = [];
    let prox: string | null = url;
    while (prox) { const b = await get(prox); out.push(...(b.data || [])); prox = b.paging?.next || null; }
    return out;
  };

  try {
    const ate = new Date(), de = new Date(); de.setDate(de.getDate() - Math.min(Math.max(+dias || 30, 1), 90) + 1);
    const d = (x: Date) => x.toISOString().slice(0, 10);
    const qs = new URLSearchParams({
      access_token: token, level: "ad", time_increment: "1", limit: "500",
      time_range: JSON.stringify({ since: d(de), until: d(ate) }),
      fields: "ad_id,ad_name,adset_name,campaign_name,spend,impressions,reach,inline_link_clicks,actions,video_thruplay_watched_actions",
    });
    const linhas = await todas(`${G}/act_${conta}/insights?${qs}`);
    const dia = linhas.map((l) => ({
      cliente_id, data: l.date_start, ad_id: l.ad_id, ad_nome: l.ad_name || "", campanha: l.campaign_name || "", conjunto: l.adset_name || "",
      investido: num(l.spend), impressoes: num(l.impressions), alcance: num(l.reach), cliques: num(l.inline_link_clicks),
      leads: acao(l.actions, LEADS), conversas: acao(l.actions, CONVERSAS), video3s: acao(l.actions, ["video_view"]),
      thruplays: acao(l.video_thruplay_watched_actions, ["video_view"]),
    }));

    const ads = await todas(`${G}/act_${conta}/ads?${new URLSearchParams({
      access_token: token, limit: "200",
      fields: "id,name,effective_status,campaign{name},creative{body,title,call_to_action_type,thumbnail_url,image_url,instagram_permalink_url,effective_object_story_id}",
    })}`);
    const anuncios = ads.map((a) => ({
      cliente_id, ad_id: a.id, nome: a.name || "", status: a.effective_status || "", campanha: a.campaign?.name || "",
      texto: a.creative?.body || "", titulo: a.creative?.title || "", botao: a.creative?.call_to_action_type || "",
      imagem: a.creative?.image_url || a.creative?.thumbnail_url || "",
      link: a.creative?.instagram_permalink_url || (a.creative?.effective_object_story_id ? `https://facebook.com/${a.creative.effective_object_story_id}` : ""),
      atualizado_em: new Date().toISOString(),
    }));

    const info = await get(`${G}/act_${conta}?${new URLSearchParams({ access_token: token, fields: "name,currency,balance,amount_spent,spend_cap,account_status,funding_source_details" })}`);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("anuncios_dia").delete().eq("cliente_id", cliente_id).gte("data", d(de)).lte("data", d(ate));
    for (let i = 0; i < dia.length; i += 500) {
      const { error } = await admin.from("anuncios_dia").upsert(dia.slice(i, i + 500));
      if (error) throw new Error(error.message);
    }
    if (anuncios.length) { const { error } = await admin.from("anuncios").upsert(anuncios); if (error) throw new Error(error.message) }
    await admin.from("clientes").update({
      meta_sync_em: new Date().toISOString(),
      meta_conta: {
        nome: info.name, moeda: info.currency, status: info.account_status,
        saldo: num(info.balance) / 100, gasto_total: num(info.amount_spent) / 100, limite: info.spend_cap ? num(info.spend_cap) / 100 : null,
        pagamento: info.funding_source_details?.display_string || "", tipo_pagamento: info.funding_source_details?.type ?? null,
      },
    }).eq("id", cliente_id);
    return json({ ok: true, linhas: dia.length, anuncios: anuncios.length });
  } catch (e) {
    return json({ erro: `A Meta respondeu: ${(e as Error).message}` }, 502);
  }
});

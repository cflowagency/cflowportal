// Textos com IA para anúncios: gera variações de copy e confere regras de publicidade do nicho.
// Segredos (supabase secrets set ...): ANTHROPIC_API_KEY (chave da API da Anthropic, console.anthropic.com)
// Deploy: supabase functions deploy ia
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ALERTAS = { type: "array", items: { type: "object", additionalProperties: false, required: ["trecho", "problema", "sugestao"],
  properties: { trecho: { type: "string" }, problema: { type: "string" }, sugestao: { type: "string" } } } };
const ESQUEMA_VARIACOES = {
  type: "object", additionalProperties: false, required: ["copies"],
  properties: { copies: { type: "array", items: { type: "object", additionalProperties: false,
    required: ["angulo", "gancho", "corpo", "cta", "roteiro", "justificativa", "alertas"],
    properties: { angulo: { type: "string" }, gancho: { type: "string" }, corpo: { type: "string" }, cta: { type: "string" },
      roteiro: { type: "string" }, justificativa: { type: "string" }, alertas: ALERTAS } } } },
};
const ESQUEMA_CHECAR = {
  type: "object", additionalProperties: false, required: ["alertas", "versao_corrigida", "resumo"],
  properties: { alertas: ALERTAS, versao_corrigida: { type: "string" }, resumo: { type: "string" } },
};

const SISTEMA = `Você escreve e revisa textos de anúncios (Meta Ads e Instagram) para clientes da CFLOW, uma agência de marketing.
Escreva em português do Brasil, com o tom de voz da marca do cliente, frases curtas e naturais, sem clichês de publicidade.
Respeite as regras de publicidade do nicho do cliente. Em saúde, siga as normas do conselho profissional (por exemplo CFM, CFO, CFF, COFFITO, conselhos de estética e nutrição): nada de promessa de resultado, superlativos ("o melhor", "o único"), antes e depois sem caráter educativo, preço como chamariz, sensacionalismo; inclua identificação do responsável técnico quando a norma pedir. Em outros nichos, siga o CONAR e o Código de Defesa do Consumidor.
Quando usar anúncios de concorrentes como base, aproveite a estrutura e o ângulo, nunca as frases.
Nos alertas, aponte o trecho exato, o problema e a correção. Não invente dados, números ou depoimentos.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ erro: "A IA ainda não foi configurada (falta o segredo ANTHROPIC_API_KEY no Supabase)." });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const corpo = await req.json();
  const { data: eu } = await sb.rpc("e_da_cflow");
  const { data: cli } = await sb.from("clientes").select("id, nome, nicho").eq("id", corpo.cliente_id).single();
  if (!eu || !cli) return json({ erro: "Sem acesso a este cliente." }, 403);

  // contexto da marca: base da marca e linha editorial
  const { data: base } = await sb.from("base_blocos").select("bloco, campos").eq("cliente_id", cli.id);
  const { data: contas } = await sb.from("contas_sociais").select("nome, posicionamento, publico, tom").eq("cliente_id", cli.id);
  const marca = [
    `Cliente: ${cli.nome} · Nicho: ${cli.nicho || "não informado"}`,
    ...(base || []).map((b) => `## ${b.bloco}\n` + (b.campos || []).filter(([, v]: string[]) => String(v || "").trim()).map(([k, v]: string[]) => `- ${k}: ${v}`).join("\n")),
    ...(contas || []).map((c) => `## Perfil ${c.nome}\nPosicionamento: ${c.posicionamento}\nPúblico: ${c.publico}\nTom: ${c.tom}`),
  ].join("\n\n");

  let pedido: string, esquema: unknown;
  if (corpo.acao === "checar") {
    pedido = `Revise o texto abaixo e aponte o que fere as regras de publicidade do nicho. Depois escreva a versão corrigida, mantendo a intenção.\n\nTexto:\n"""${corpo.texto}"""`;
    esquema = ESQUEMA_CHECAR;
  } else {
    const n = Math.min(Math.max(+corpo.quantidade || 3, 1), 8);
    pedido = [
      `Gere ${n} variações de anúncio.`,
      `O que testar: ${corpo.teste}. Mude só essa variável quando o teste for de uma parte só.`,
      `Formato: ${corpo.formato}. Em formatos de vídeo, escreva também um roteiro curto com cenas e falas; nos outros, deixe o roteiro vazio.`,
      corpo.base?.length ? `Criativos de base (os que estão performando):\n${corpo.base.map((b: string, i: number) => `${i + 1}. ${b}`).join("\n")}` : "",
      corpo.pedido ? `Pedido da equipe: ${corpo.pedido}` : "",
      "Para cada variação, diga o ângulo, por que pode funcionar (justificativa curta) e os alertas de regras de publicidade (lista vazia se não houver).",
    ].filter(Boolean).join("\n\n");
    esquema = ESQUEMA_VARIACOES;
  }

  try {
    const client = new Anthropic();
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SISTEMA,
      output_config: { effort: "medium", format: { type: "json_schema", schema: esquema } },
      messages: [{ role: "user", content: `${marca}\n\n---\n\n${pedido}` }],
    } as any);
    if (r.stop_reason === "refusal") return json({ erro: "A IA não quis gerar esse texto. Reformule o pedido." });
    const texto = r.content.find((b: any) => b.type === "text") as any;
    return json({ ok: true, ...JSON.parse(texto?.text || "{}") });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ erro: "A chave da IA não é válida. Confira o segredo ANTHROPIC_API_KEY." });
    if (e instanceof Anthropic.RateLimitError) return json({ erro: "A IA está ocupada agora. Tente de novo em um minuto." });
    if (e instanceof Anthropic.APIError) return json({ erro: `Erro da IA (${e.status}): ${e.message}` }, 502);
    return json({ erro: (e as Error).message }, 500);
  }
});

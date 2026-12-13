// IA da CFLOW: textos de anúncio (variações e checagem de regras do nicho) e agente de benchmarking.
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

  if (corpo.acao === "benchmarking") return iniciarBenchmark(sb, cli, marca, corpo);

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

// ---------------------------------------------------------------------------
// Agente de benchmarking: pesquisa os concorrentes do cliente (na internet, se ligado) e devolve um relatório.
// Roda em segundo plano: a tela recebe o id na hora e acompanha a tabela benchmarks até ficar pronto.

const LISTA = { type: "array", items: { type: "string" } };
const ESQUEMA_BENCH = {
  type: "object", additionalProperties: false,
  required: ["resumo", "concorrentes", "padroes_do_nicho", "comparativo", "oportunidades", "ideias_conteudo", "ideias_anuncio", "concorrentes_sugeridos", "alertas", "fontes"],
  properties: {
    resumo: { type: "string", description: "O mais importante em 4 a 6 frases, em linguagem simples." },
    concorrentes: { type: "array", items: { type: "object", additionalProperties: false,
      required: ["nome", "instagram", "posicionamento", "conteudo", "ofertas", "pontos_fortes", "pontos_fracos", "o_que_aprender"],
      properties: { nome: { type: "string" }, instagram: { type: "string" }, posicionamento: { type: "string" },
        conteudo: { type: "string", description: "O que postam: temas, formatos, frequência, tom." },
        ofertas: { type: "string", description: "Serviços, preços, promoções e chamadas que aparecem." },
        pontos_fortes: LISTA, pontos_fracos: LISTA, o_que_aprender: { type: "string" } } } },
    padroes_do_nicho: { ...LISTA, description: "O que quase todos fazem no nicho (e por isso não diferencia)." },
    comparativo: { type: "array", items: { type: "object", additionalProperties: false, required: ["criterio", "cliente", "concorrentes"],
      properties: { criterio: { type: "string" }, cliente: { type: "string" }, concorrentes: { type: "string" } } } },
    oportunidades: { type: "array", items: { type: "object", additionalProperties: false, required: ["titulo", "por_que", "como_aplicar"],
      properties: { titulo: { type: "string" }, por_que: { type: "string" }, como_aplicar: { type: "string" } } } },
    ideias_conteudo: { type: "array", items: { type: "object", additionalProperties: false, required: ["titulo", "formato", "gancho"],
      properties: { titulo: { type: "string" }, formato: { type: "string" }, gancho: { type: "string" } } } },
    ideias_anuncio: { type: "array", items: { type: "object", additionalProperties: false, required: ["angulo", "gancho", "por_que"],
      properties: { angulo: { type: "string" }, gancho: { type: "string" }, por_que: { type: "string" } } } },
    concorrentes_sugeridos: { type: "array", items: { type: "object", additionalProperties: false, required: ["nome", "instagram", "motivo"],
      properties: { nome: { type: "string" }, instagram: { type: "string" }, motivo: { type: "string" } } } },
    alertas: { ...LISTA, description: "Limites da análise (o que não deu para confirmar) e cuidados com regras de publicidade do nicho." },
    fontes: { type: "array", items: { type: "object", additionalProperties: false, required: ["titulo", "url"],
      properties: { titulo: { type: "string" }, url: { type: "string" } } } },
  },
};

const SISTEMA_BENCH = `Você é o agente de benchmarking da CFLOW, uma agência de marketing boutique. Seu trabalho é estudar o mercado de um cliente da CFLOW e entregar um relatório prático para a equipe planejar conteúdo, posicionamento e anúncios.
Respeite o nicho do cliente e os concorrentes cadastrados: eles são o centro da análise. Se a lista de concorrentes estiver vazia ou curta, procure concorrentes relevantes do mesmo nicho e da mesma região e sugira-os.
Quando a pesquisa na internet estiver disponível, use-a para olhar site, Instagram (o que aparece em buscas), Google, avaliações e a Biblioteca de Anúncios da Meta dos concorrentes. Faça poucas buscas e bem escolhidas.
Seja honesto: só afirme o que encontrou ou o que está nos dados do cliente; quando não conseguir confirmar algo, diga isso nos alertas em vez de inventar. Nada de números, preços ou seguidores inventados.
Escreva em português do Brasil, frases curtas e diretas, sem jargão. As oportunidades e ideias devem ser específicas para este cliente, combinando com o tom de voz, o posicionamento e as regras de publicidade do nicho (em saúde, normas do conselho profissional; nos demais, CONAR e CDC).
Ao terminar, chame a ferramenta entregar_relatorio uma única vez com o relatório completo.`;

const TEMPO_MAX = 135_000; // o plano grátis do Supabase encerra a função perto de 150 s

// deno-lint-ignore no-explicit-any
async function iniciarBenchmark(sb: any, cli: { id: string; nome: string; nicho: string }, marca: string, corpo: any) {
  const comWeb = corpo.com_web !== false;
  const { data: refs } = await sb.from("referencias").select("tipo, nome, instagram, link, observacoes").eq("cliente_id", cli.id);
  const conc = (refs || []).filter((r: { tipo: string }) => r.tipo === "concorrente");
  const outras = (refs || []).filter((r: { tipo: string }) => r.tipo !== "concorrente").slice(0, 15);
  const { data: { user } } = await sb.auth.getUser();
  const { data: linha, error } = await sb.from("benchmarks")
    .insert({ cliente_id: cli.id, autor_id: user?.id, foco: corpo.foco || "", com_web: comWeb }).select("id").single();
  if (error) return json({ erro: /benchmarks/.test(error.message) ? "Falta rodar a atualização do banco (008_benchmarking.sql) no Supabase." : error.message });

  const pedido = [
    conc.length
      ? `Concorrentes cadastrados pela equipe:\n${conc.map((r: Record<string, string>) => `- ${r.nome}${r.instagram ? ` (${r.instagram})` : ""}${r.observacoes ? `: ${r.observacoes}` : ""}`).join("\n")}`
      : "Nenhum concorrente cadastrado na aba Referências. Use o bloco de concorrentes da Base da marca, se houver, e encontre outros do mesmo nicho e região.",
    outras.length ? `Referências e inspirações guardadas:\n${outras.map((r: Record<string, string>) => `- ${r.nome}${r.link ? ` (${r.link})` : ""}: ${r.observacoes || ""}`).join("\n")}` : "",
    corpo.foco ? `Foco pedido pela equipe: ${corpo.foco}` : "",
    comWeb ? "Pesquise na internet antes de concluir." : "Não há pesquisa na internet nesta rodada: use só o que está acima e o seu conhecimento geral do nicho, deixando claro nos alertas o que precisa ser conferido.",
    "Faça o benchmarking completo deste cliente e entregue com a ferramenta entregar_relatorio.",
  ].filter(Boolean).join("\n\n");

  const trabalho = rodarAgente(`${marca}\n\n---\n\n${pedido}`, comWeb)
    .then((relatorio) => sb.from("benchmarks").update({ status: "pronto", relatorio, concluido_em: new Date().toISOString() }).eq("id", linha.id))
    .catch((e: Error) => sb.from("benchmarks").update({ status: "erro", erro: mensagemErro(e), concluido_em: new Date().toISOString() }).eq("id", linha.id));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(trabalho); else await trabalho;
  return json({ ok: true, id: linha.id });
}

function mensagemErro(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError) return "A chave da IA não é válida. Confira o segredo ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "A IA está ocupada agora. Tente de novo em um minuto.";
  if (e instanceof Anthropic.APIError) return `Erro da IA (${e.status}): ${e.message}`;
  if ((e as Error)?.name === "AbortError" || e instanceof Anthropic.APIUserAbortError) return "A pesquisa demorou demais. Tente de novo com um foco mais específico ou sem a busca na internet.";
  return (e as Error)?.message || "Erro desconhecido.";
}

async function rodarAgente(conteudo: string, comWeb: boolean) {
  const client = new Anthropic();
  const parar = new AbortController();
  const relogio = setTimeout(() => parar.abort(), TEMPO_MAX);
  // deno-lint-ignore no-explicit-any
  const tools: any[] = [{
    name: "entregar_relatorio",
    description: "Entrega o relatório final de benchmarking. Chame uma única vez, no fim.",
    strict: true,
    input_schema: ESQUEMA_BENCH,
  }];
  if (comWeb) tools.unshift({ type: "web_search_20260318", name: "web_search", max_uses: 6, user_location: { type: "approximate", country: "BR" } });
  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{ role: "user", content: conteudo }];
  let container: string | undefined;
  try {
    for (let volta = 0; volta < 6; volta++) {
      const r = await client.beta.messages.stream({
        model: "claude-opus-5-5",
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SISTEMA_BENCH,
        output_config: { effort: "low" },
        tools,
        messages,
        ...(container ? { container } : {}),
      // deno-lint-ignore no-explicit-any
      } as any, { signal: parar.signal }).finalMessage();
      // deno-lint-ignore no-explicit-any
      const rr = r as any;
      if (rr.container?.id) container = rr.container.id;
      if (rr.stop_reason === "refusal") throw new Error("A IA não quis fazer esta análise. Reformule o foco.");
      // deno-lint-ignore no-explicit-any
      const entrega = rr.content.find((b: any) => b.type === "tool_use" && b.name === "entregar_relatorio");
      if (entrega) return entrega.input;
      messages.push({ role: "assistant", content: rr.content });
      if (rr.stop_reason === "pause_turn") continue; // busca na internet ainda em andamento
      if (rr.stop_reason === "max_tokens") throw new Error("O relatório ficou grande demais. Tente um foco mais específico.");
      messages.push({ role: "user", content: "Agora entregue o relatório completo chamando a ferramenta entregar_relatorio." });
    }
    throw new Error("A IA não terminou o relatório. Tente de novo.");
  } finally {
    clearTimeout(relogio);
  }
}

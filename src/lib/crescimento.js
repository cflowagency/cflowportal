// Regras usadas por várias telas: primeiros passos, datas do nicho, aprovações paradas,
// saúde do cliente, oportunidades de upsell, trimestre e WhatsApp.
import { iso, somarDias, precisaCliente, naGrade, baseInfo, MESES } from './constants.js'

// ---------- WhatsApp ----------
export const soDigitos = (t = '') => String(t).replace(/\D/g, '')
export function linkWhats(numero, texto) {
  let n = soDigitos(numero)
  if (n && n.length <= 11) n = '55' + n // número brasileiro sem o 55
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`
}
export const primeiroNome = (n = '') => n.trim().split(/\s+/)[0] || ''

// ---------- trimestre ----------
export const trimestreDe = (d = new Date()) => `${d.getFullYear()}-T${Math.floor(d.getMonth() / 3) + 1}`
export function trimestreInfo(t) {
  const [a, q] = t.split('-T').map(Number)
  const ini = new Date(a, (q - 1) * 3, 1), fim = new Date(a, q * 3, 0)
  return { ano: a, q, ini, fim, nome: `${q}º trimestre de ${a}`, meses: [0, 1, 2].map((i) => MESES[(q - 1) * 3 + i]).join(', ') }
}
export function somarTrimestre(t, n) {
  const { ano, q } = trimestreInfo(t)
  const k = ano * 4 + (q - 1) + n
  return `${Math.floor(k / 4)}-T${(k % 4) + 1}`
}
export const pctMeta = (m) => (Number(m.alvo) ? Math.max(0, Math.min(100, Math.round((Number(m.atual) / Number(m.alvo)) * 100))) : 0)

// ---------- primeiros passos (onboarding) ----------
// auto: o portal marca sozinho quando encontra a informação
export const ONBOARDING = [
  { k: 'contrato', t: 'Contrato assinado', quem: 'Cliente' },
  { k: 'reuniao', t: 'Reunião de boas-vindas e imersão', quem: 'CFLOW' },
  { k: 'portal', t: 'Cliente com acesso ao portal', quem: 'CFLOW', auto: (x) => x.temAcesso },
  { k: 'acessos', t: 'Acessos do Instagram e do Meta Business', quem: 'Cliente' },
  { k: 'base', t: 'Base da marca completa', quem: 'Cliente', auto: (x) => baseInfo(x.base).pronta, link: 'base' },
  { k: 'fotos', t: 'Fotos e materiais enviados', quem: 'Cliente', auto: (x) => x.temFotos, link: 'fotos' },
  { k: 'linha', t: 'Perfil e linha editorial definidos', quem: 'CFLOW', auto: (x) => x.contas?.length > 0, link: 'linha' },
  { k: 'metas', t: 'Metas do trimestre combinadas', quem: 'CFLOW', auto: (x) => x.temMetas, link: 'trimestre' },
  { k: 'primeiro_post', t: 'Primeiro post aprovado', quem: 'Cliente', auto: (x) => x.posts?.some((p) => ['aprovado', 'agendado', 'publicado'].includes(p.etapa)), link: 'calendario' },
]
export function onboardingInfo(x) {
  const itens = ONBOARDING.map((i) => {
    const auto = i.auto ? !!i.auto(x) : false
    return { ...i, feito: auto || !!x.marcados?.[i.k], auto }
  })
  const ok = itens.filter((i) => i.feito).length
  return { itens, ok, total: itens.length, pct: Math.round((ok / itens.length) * 100) }
}

// ---------- datas do nicho ----------
function pascoa(a) { // algoritmo de Meeus
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25)
  const h = (19 * b + c - Math.floor((c - g + 1) / 3) + 15) % 30, i = Math.floor(d / 4), k = d % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((b + 11 * h + 22 * l) / 451)
  return new Date(a, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1)
}
const nDomingo = (a, mes, n) => { const d = new Date(a, mes, 1); d.setDate(1 + ((7 - d.getDay()) % 7) + 7 * (n - 1)); return d }
const blackFriday = (a) => { const d = new Date(a, 10, 1); d.setDate(1 + ((4 - d.getDay() + 7) % 7) + 21 + 1); return d }

const GERAIS = [
  ['01-01', 'Ano Novo'], ['03-08', 'Dia Internacional da Mulher'], ['03-15', 'Dia do Consumidor'], ['05-01', 'Dia do Trabalhador'],
  ['06-12', 'Dia dos Namorados'], ['09-15', 'Dia do Cliente'], ['10-12', 'Dia das Crianças'], ['12-25', 'Natal'], ['12-31', 'Véspera de Ano Novo'],
]
const MOVEIS = [
  ['Carnaval', (a) => somarDias(pascoa(a), -47)], ['Páscoa', pascoa], ['Dia das Mães', (a) => nDomingo(a, 4, 2)],
  ['Dia dos Pais', (a) => nDomingo(a, 7, 2)], ['Black Friday', blackFriday],
]
// datas por nicho: a palavra do nicho do cliente decide quais entram
const NICHOS = [
  [/est[eé]tic|derm|pele|beleza|sal[aã]o|cabel|unha|spa|maquia/i, [['09-09', 'Dia da Beleza'], ['10-01', 'Outubro Rosa'], ['11-01', 'Novembro Azul'], ['12-01', 'Dezembro Laranja (prevenção do câncer de pele)'], ['12-21', 'Começo do verão']]],
  [/odonto|dent|sorriso|ortodon/i, [['03-20', 'Dia Mundial da Saúde Bucal'], ['10-25', 'Dia do Dentista']]],
  [/caf[eé]|confeit|padaria|doce|restaurant|gastro|comida|hamb|pizz|bar\b/i, [['05-24', 'Dia Nacional do Café'], ['05-28', 'Dia do Hambúrguer'], ['07-07', 'Dia do Chocolate'], ['07-10', 'Dia da Pizza'], ['10-01', 'Dia Internacional do Café']]],
  [/sa[uú]de|m[eé]dic|cl[ií]nica|fisio|nutri|psic|terap/i, [['01-01', 'Janeiro Branco (saúde mental)'], ['04-07', 'Dia Mundial da Saúde'], ['08-27', 'Dia do Psicólogo'], ['08-31', 'Dia do Nutricionista'], ['09-01', 'Setembro Amarelo'], ['10-13', 'Dia do Fisioterapeuta'], ['10-18', 'Dia do Médico']]],
  [/pet|veterin|animal/i, [['09-09', 'Dia do Veterinário'], ['10-04', 'Dia dos Animais']]],
  [/moda|roupa|loja|boutique|cal[cç]ad|acess[oó]rio/i, [['08-15', 'Dia do Solteiro'], ['11-01', 'Começo das compras de fim de ano']]],
  [/academia|fitness|personal|esporte|treino|pilates|yoga/i, [['04-06', 'Dia Mundial da Atividade Física'], ['09-01', 'Dia do Profissional de Educação Física']]],
  [/advoca|direito|jur[ií]dic/i, [['08-11', 'Dia do Advogado']]],
  [/im[oó]v|imobili|corretor/i, [['08-27', 'Dia do Corretor de Imóveis']]],
  [/educa|escola|curso|ensino|professor/i, [['02-01', 'Volta às aulas'], ['10-15', 'Dia do Professor']]],
  [/marketing|ag[eê]ncia|nossa marca/i, [['05-08', 'Dia do Profissional de Marketing']]],
]

// próximas datas do cliente (do nicho, gerais e as cadastradas pela equipe)
export function proximasDatas(c, proprias = [], dias = 120, hoje = new Date()) {
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  const fim = somarDias(h, dias)
  const out = []
  const add = (d, titulo, origem, extra = {}) => { if (d >= h && d <= fim) out.push({ data: iso(d), titulo, origem, faltam: Math.round((d - h) / 864e5), ...extra }) }
  const nichoDatas = NICHOS.filter(([re]) => re.test(`${c?.nicho || ''} ${c?.nome || ''}`)).flatMap(([, ds]) => ds)
  for (const a of [h.getFullYear(), h.getFullYear() + 1]) {
    const fixa = (md) => new Date(a, Number(md.slice(0, 2)) - 1, Number(md.slice(3)))
    GERAIS.forEach(([md, t]) => add(fixa(md), t, 'Data geral'))
    MOVEIS.forEach(([t, f]) => add(f(a), t, 'Data geral'))
    nichoDatas.forEach(([md, t]) => add(fixa(md), t, 'Do nicho'))
    proprias.forEach((p) => {
      if (p.anual) add(fixa(p.data.slice(5)), p.titulo, 'Do cliente', { id: p.id, ideia: p.ideia })
      else if (Number(p.data.slice(0, 4)) === a) add(new Date(p.data + 'T12:00'), p.titulo, 'Do cliente', { id: p.id, ideia: p.ideia })
    })
  }
  // sem repetir o mesmo título no mesmo dia
  const vistos = new Set()
  return out.filter((d) => { const k = d.data + d.titulo; if (vistos.has(k)) return false; vistos.add(k); return true }).sort((a, b) => a.data.localeCompare(b.data))
}
export const AVISO_DIAS = 21 // avisa 3 semanas antes
export const temPostDaData = (posts, d) => posts.some((p) => (p.titulo || '').toLowerCase().includes(d.titulo.toLowerCase().split(' (')[0]) || (p.referencia || '') === `Data: ${d.titulo} ${d.data.slice(0, 4)}`)

// ---------- aprovações paradas ----------
export const HORAS_PARADO = 48
const desde = (x) => new Date(x.etapa_desde || x.criado_em || Date.now())
export const horasParado = (x, agora = Date.now()) => Math.floor((agora - desde(x)) / 36e5)
export function paradosDoCliente(cid, posts, criativos, agora = Date.now()) {
  const ps = posts.filter((p) => p.cliente_id === cid && precisaCliente(p) && horasParado(p, agora) >= HORAS_PARADO)
    .map((p) => ({ tipo: 'post', id: p.id, titulo: p.titulo, formato: p.tipo, horas: horasParado(p, agora), etapa: p.etapa }))
  const cr = criativos.filter((x) => x.cliente_id === cid && x.etapa === 'aprovacao' && !x.ajuste && horasParado(x, agora) >= HORAS_PARADO)
    .map((x) => ({ tipo: 'criativo', id: x.id, titulo: x.nome, formato: 'Criativo de anúncio', horas: horasParado(x, agora) }))
  return [...ps, ...cr].sort((a, b) => b.horas - a.horas)
}
export const tempoParado = (h) => (h >= 48 ? `${Math.floor(h / 24)} dias` : `${h} h`)
export function textoLembrete(c, itens, origem) {
  const nome = primeiroNome(c.contato)
  const lista = itens.slice(0, 8).map((i) => `• ${i.titulo} (${i.formato === 'Criativo de anúncio' ? 'anúncio' : i.etapa === 'arte' ? 'arte' : 'texto'})`).join('\n')
  const n = itens.length
  return `Oi${nome ? ', ' + nome : ''}! Tudo bem? 😊\n\nPassando para lembrar que ${n === 1 ? 'tem 1 conteúdo esperando' : `tem ${n} conteúdos esperando`} a sua aprovação no portal da CFLOW:\n${lista}${n > 8 ? `\n• e mais ${n - 8}` : ''}\n\nÉ rapidinho, dá para aprovar pelo celular: ${origem}/c/${c.id}/inicio\n\nAssim a gente mantém tudo no prazo. Qualquer dúvida, me chama!`
}

// ---------- satisfação ----------
export const mesDe = (d = new Date()) => iso(d).slice(0, 7)
export const mesAnterior = (m) => { const [a, mm] = m.split('-').map(Number); return mesDe(new Date(a, mm - 2, 1)) }
export const nomeMes = (m) => { const [a, mm] = m.split('-').map(Number); return `${MESES[mm - 1]} de ${a}` }
export const corNota = (n) => (n >= 9 ? 'var(--good)' : n >= 7 ? 'var(--warn)' : 'var(--bad)')

// ---------- saúde do cliente ----------
// nota de 0 a 100: quanto menor, maior o risco de cancelamento
export function saudeCliente({ c, parados = [], ajustes = 0, atrasoPagamento = 0, notas = [], publicados = 0, metaMes = 0, pendAtrasadasCflow = 0, onboarding, hoje = new Date() }) {
  let n = 100
  const motivos = []
  const tira = (v, t) => { if (v > 0) { n -= v; motivos.push(t) } }
  tira(Math.min(30, parados.length * 8), `${parados.length} ${parados.length === 1 ? 'aprovação parada' : 'aprovações paradas'} há mais de 48 h`)
  tira(Math.min(10, ajustes * 3), `${ajustes} ${ajustes === 1 ? 'ajuste pedido' : 'ajustes pedidos'}`)
  if (atrasoPagamento > 0) tira(25, 'pagamento atrasado')
  const ord = [...notas].sort((a, b) => b.mes.localeCompare(a.mes))
  const ult = ord[0], ant = ord[1]
  const m = mesDe(hoje)
  if (ult) {
    if (ult.nota <= 6) tira(30, `nota de satisfação ${ult.nota}`)
    else if (ult.nota <= 8) tira(10, `nota de satisfação ${ult.nota}`)
    if (ant && ant.nota - ult.nota >= 2) tira(10, `nota caiu de ${ant.nota} para ${ult.nota}`)
    if (ult.mes < mesAnterior(m)) tira(5, 'sem responder a satisfação há 2 meses')
  } else if (!c.interno) tira(5, 'ainda sem nota de satisfação')
  const diaMes = hoje.getDate(), diasMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate()
  if (metaMes && diaMes > 7 && publicados < metaMes * (diaMes / diasMes) * 0.7) tira(10, `entregas abaixo do ritmo (${publicados} de ${metaMes} no mês)`)
  tira(Math.min(15, pendAtrasadasCflow * 5), `${pendAtrasadasCflow} ${pendAtrasadasCflow === 1 ? 'pendência atrasada' : 'pendências atrasadas'} com a CFLOW`)
  if (onboarding && onboarding.pct < 100 && c.criado_em && (hoje - new Date(c.criado_em)) / 864e5 > 30) tira(5, `primeiros passos em ${onboarding.pct}%`)
  n = Math.max(0, n)
  const nivel = n >= 75 ? ['Saudável', 'var(--good)', 'st-aprovado'] : n >= 50 ? ['Atenção', 'var(--warn)', 'st-texto'] : ['Risco', 'var(--bad)', 'st-ajuste']
  return { nota: n, nivel: nivel[0], cor: nivel[1], cls: nivel[2], motivos }
}

// ---------- oportunidades de upsell ----------
export function upsellCliente({ c, contrato, notas = [], publicados = 0, metaMes = 0, temTrafego = false, criativosNoAr = 0, contatos30 = 0, contas = [] }) {
  if (c.interno) return []
  const ult = [...notas].sort((a, b) => b.mes.localeCompare(a.mes))[0]
  const feliz = ult ? ult.nota >= 9 : false
  const organicoBem = metaMes ? publicados >= metaMes * 0.8 : publicados >= 8
  const servicos = (contrato?.servicos || '').toLowerCase()
  const meses = contrato?.inicio ? Math.floor((Date.now() - new Date(contrato.inicio)) / (864e5 * 30.4)) : null
  const out = []
  if (organicoBem && !temTrafego && !/tr[aá]fego|an[uú]ncio|ads/.test(servicos))
    out.push({ t: 'Oferecer tráfego pago', p: 'O orgânico está entregando bem e o cliente ainda não anuncia. É a hora de acelerar com anúncios.' })
  if (temTrafego && contatos30 >= 20 && criativosNoAr < 3)
    out.push({ t: 'Oferecer pacote de criativos', p: `Os anúncios trouxeram ${contatos30} contatos em 30 dias com só ${criativosNoAr} ${criativosNoAr === 1 ? 'criativo' : 'criativos'} no ar. Mais criativos evitam que o anúncio canse.` })
  if (c.meta_alvo && c.meta_atual >= c.meta_alvo)
    out.push({ t: 'Propor um pacote maior', p: `A meta "${c.meta_label || 'principal'}" foi batida. Bom momento para apresentar o próximo nível.` })
  if (contas.length === 1 && organicoBem && feliz)
    out.push({ t: 'Oferecer o perfil da pessoa por trás da marca', p: 'Cliente satisfeito e com um só perfil. Um segundo perfil (do especialista ou do dono) aumenta autoridade.' })
  if (feliz)
    out.push({ t: 'Pedir indicação e depoimento', p: `Deu nota ${ult.nota} na satisfação. Cliente feliz é a melhor fonte de novos clientes.` })
  if (meses !== null && meses >= 6 && (!ult || ult.nota >= 8))
    out.push({ t: 'Conversar sobre renovação e reajuste', p: `Parceria com ${meses} meses e boa relação.` })
  return out
}

// ---------- capacidade ----------
export const pecasDaSemana = (posts, criativos, de, ate) => ({
  posts: posts.filter((p) => p.data && p.data >= de && p.data <= ate && naGrade(p)),
  criativos: criativos.filter((x) => x.prazo && x.prazo >= de && x.prazo <= ate && !['ideia', 'no_ar'].includes(x.etapa)),
})

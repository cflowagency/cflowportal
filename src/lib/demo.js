// Modo demonstração: dados de exemplo em memória. Some ao recarregar a página.
const hoje = new Date()
const ANO = hoje.getFullYear(), MES = hoje.getMonth() // mês atual
const dia = (d) => `${ANO}-${String(MES + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
let seq = 1
const id = () => 'd' + seq++
const clone = (x) => JSON.parse(JSON.stringify(x))

const clientes = [
  { id: 'bella', nome: 'Bella Derme', nicho: 'Estética', cor: 'purple', contato: 'Juliana', meta_label: '3.200 seguidores', meta_alvo: 3200, meta_atual: 2870 },
  { id: 'ribeiro', nome: 'Ribeiro Odonto', nicho: 'Odontologia', cor: 'blue', contato: 'Dr. Marcos', meta_label: '5.000 seguidores', meta_alvo: 5000, meta_atual: 4310 },
  { id: 'grao', nome: 'Café Grão Nobre', nicho: 'Cafeteria', cor: 'orange', contato: 'Paula', meta_label: '8.000 seguidores', meta_alvo: 8000, meta_atual: 7640 },
  { id: 'cflow', nome: 'CFLOW', nicho: 'Nossa marca', cor: 'blue', interno: true, contato: '', meta_label: '' },
]

const temas = {
  cflow: [['Como funciona a nossa imersão', 'Antes de postar, a gente escuta.\nArrasta para ver as 4 etapas.'], ['Bastidor: um dia na CFLOW', 'Planejamento, roteiro e aprovação no celular do cliente.'], ['Marketing boutique: o que muda', 'Poucos clientes, atenção de verdade.']],
  bella: [['3 sinais de que sua pele pede ajuda', 'Sua pele fala com você todo dia.\nArrasta para o lado e veja os 3 sinais mais comuns.\n\nQual deles você já percebeu?'], ['Bastidor: um dia na clínica', 'Do café às 7h à última cliente às 19h.'], ['Mito ou verdade: protetor em dia nublado', 'Sim, precisa! Os raios UVA atravessam as nuvens.'], ['Antes e depois: limpeza de pele', 'Resultado de uma sessão. Agende pelo link da bio.']],
  ribeiro: [['Clareamento: quanto tempo dura?', 'Depende de 3 hábitos. Arrasta para ver.'], ['Nossa equipe', 'Conheça quem cuida do seu sorriso.'], ['Fio dental antes ou depois?', 'A resposta pode te surpreender.']],
  grao: [['Do grão à xícara', 'A jornada do nosso café especial.'], ['Barista ensina: latte art', 'Três movimentos para o coração perfeito.'], ['Encomendas da semana', 'Peça até sexta.']],
}
const plano = [[2, 'Carrossel', 'publicado'], [5, 'Reels', 'agendado'], [8, 'Estático', 'aprovado'], [10, 'Carrossel', 'arte'], [12, 'Reels', 'design'], [15, 'Estático', 'texto'], [17, 'Carrossel', 'texto'], [19, 'Reels', 'texto'], [22, 'Carrossel', 'design'], [24, 'Estático', 'texto']]
const posts = []
clientes.forEach((c) => plano.forEach(([d, tipo, etapa], i) => {
  const [titulo, legenda] = temas[c.id][i % temas[c.id].length]
  posts.push({ id: id(), cliente_id: c.id, data: dia(d), tipo, etapa, titulo, legenda, ajuste: '', arte_url: null, trello_card_url: null })
}))

// perfis de rede social (Bella com dois perfis, como exemplo)
const contas = [
  { id: 'cb1', cliente_id: 'bella', nome: 'Bella Derme', arroba: '@belladerme', ordem: 0,
    posicionamento: 'Para mulheres que querem cuidar da pele sem exagero: estética com ciência e carinho.',
    publico: 'Mulheres de 30 a 45 que trabalham fora', tom: 'Acolhedora, especialista e leve',
    meta_posts_semana: 4, meta_stories_dia: 5, seguidores: {},
    pilares: [{ nome: 'Educação', meta: 35, descricao: 'Mitos, cuidados, como funciona cada procedimento' }, { nome: 'Prova', meta: 25, descricao: 'Antes e depois, depoimentos' }, { nome: 'Bastidores', meta: 20, descricao: 'Rotina da clínica e da equipe' }, { nome: 'Oferta', meta: 20, descricao: 'Pacotes, agenda aberta' }],
    quadros: [{ nome: 'Mito ou verdade', formato: 'Carrossel', frequencia: 'semanal (ter)' }, { nome: 'Um dia na clínica', formato: 'Reels + stories', frequencia: 'quinzenal' }] },
  { id: 'cb2', cliente_id: 'bella', nome: 'Dra. Fernanda', arroba: '@drafernanda', ordem: 1,
    posicionamento: 'A especialista por trás da Bella Derme.', publico: 'Pacientes e outras profissionais', tom: 'Próxima e técnica',
    meta_posts_semana: 3, meta_stories_dia: 3, seguidores: {},
    pilares: [{ nome: 'Autoridade', meta: 50, descricao: 'Cursos, técnica' }, { nome: 'Pessoal', meta: 50, descricao: 'Rotina e valores' }], quadros: [] },
]
const stories = []
posts.forEach((p, i) => {
  if (p.cliente_id !== 'bella') return
  const ct = contas[i % 3 === 2 ? 1 : 0]
  Object.assign(p, { conta_id: ct.id, pilar: ct.pilares[i % ct.pilares.length].nome, hora: '18:00' })
  if (p.etapa === 'publicado') p.metricas = { alcance: 3200, curtidas: 210, comentarios: 18, salvos: 44, compartilhamentos: 12 }
})
posts.push({ id: id(), cliente_id: 'bella', conta_id: 'cb1', data: null, tipo: 'Reels', etapa: 'ideia', titulo: 'Rotina de skincare da manhã em 30s', legenda: '', ajuste: '', pilar: 'Educação', quadro: '', referencia: '' })
posts.push({ id: id(), cliente_id: 'bella', conta_id: 'cb1', data: null, tipo: 'Carrossel', etapa: 'ideia', titulo: '5 perguntas que todo mundo faz na primeira avaliação', legenda: '', ajuste: '', pilar: 'Educação', quadro: 'Mito ou verdade' })

const criativos = [
  { id: 'cr1', cliente_id: 'bella', nome: 'Limpeza de pele · prova social · dezembro', campanha: 'Agenda de dezembro', formatos: ['Feed 4:5', 'Stories/Reels 9:16'], briefing: 'Mostrar o resultado real de uma sessão. Público: mulheres 30-45. Não pode faltar: avaliação gratuita.', titulo_peca: 'Sua pele descansada em 1 sessão', texto_apoio: 'Avaliação de 40 minutos com a Dra. Fernanda', botao: 'Agende sua avaliação', copy: '', referencia: '', prazo: dia(20), etapa: 'aprovacao', ajuste: '', link_anuncio: '', criado_em: new Date().toISOString() },
  { id: 'cr2', cliente_id: 'bella', nome: 'Mito ou verdade em vídeo', campanha: '', formatos: ['Stories/Reels 9:16'], briefing: 'Pegar o carrossel que mais salvou e virar vídeo da Dra. falando para a câmera.', titulo_peca: '', texto_apoio: '', botao: 'Saiba mais', copy: '', referencia: '', prazo: null, etapa: 'ideia', ajuste: '', link_anuncio: '', criado_em: new Date().toISOString() },
  { id: 'cr3', cliente_id: 'bella', nome: 'Pacote Pele Renovada', campanha: 'Agenda de dezembro', formatos: ['Feed 1:1'], briefing: '4 sessões com condição de fim de ano.', titulo_peca: 'Pele renovada para as festas', texto_apoio: '', botao: 'Chamar no WhatsApp', copy: '', referencia: '', prazo: dia(15), etapa: 'no_ar', ajuste: '', link_anuncio: 'https://facebook.com/ads/library', criado_em: new Date().toISOString() },
]
const referencias = [
  { id: 'rf1', cliente_id: 'bella', tipo: 'concorrente', nome: 'Clínica Pele Viva', instagram: '@clinicapeleviva', link: '', no_ar_desde: null, observacoes: 'Anúncio de antes e depois rodando há semanas. Gancho: "o que ninguém te conta sobre limpeza de pele".' },
  { id: 'rf2', cliente_id: 'bella', tipo: 'referencia', nome: 'Vídeo de bastidor com legenda grande', instagram: '', link: 'https://instagram.com', no_ar_desde: null, observacoes: 'Corte rápido nos 3 primeiros segundos, texto na tela.' },
]

// tráfego de exemplo: 60 dias, 3 campanhas, alguns anúncios
const anunciosDemo = [
  ['a1', 'AD01 Avaliação gratuita', 'Agenda de dezembro', 'ACTIVE', 'LEARN_MORE'], ['a2', 'AD02 Antes e depois', 'Agenda de dezembro', 'ACTIVE', 'WHATSAPP_MESSAGE'],
  ['a3', 'AD03 Dra. falando', 'Agenda de dezembro', 'ACTIVE', 'WHATSAPP_MESSAGE'], ['a4', 'AD04 Pacote fim de ano', 'Pacote Pele Renovada', 'ACTIVE', 'BOOK_TRAVEL'],
  ['a5', 'AD05 Carrossel mitos', 'Pacote Pele Renovada', 'PAUSED', 'LEARN_MORE'], ['a6', 'Impulsionar perfil', 'Impulsionamento', 'ACTIVE', 'VIEW_INSTAGRAM_PROFILE'],
].map(([ad_id, nome, campanha, status, botao]) => ({ cliente_id: 'bella', ad_id, nome, campanha, status, botao, texto: 'Sua pele descansada sem exagero. Agende sua avaliação com a Dra. Fernanda.', titulo: '', imagem: '', link: '' }))
const trafegoDemo = []
for (let k = 59; k >= 0; k--) {
  const d = new Date(); d.setDate(d.getDate() - k); const data = d.toISOString().slice(0, 10)
  anunciosDemo.forEach((a, i) => {
    if (a.status === 'PAUSED' && k < 20) return
    const base = [38, 26, 30, 22, 12, 9][i], cansa = i === 1 && k < 7 ? 0.45 : 1
    const inv = +(base * (0.8 + ((k * 7 + i * 3) % 10) / 25)).toFixed(2)
    const imp = Math.round(inv * (25 + i * 3)); const cli = Math.round(imp * [0.012, 0.009, 0.011, 0.014, 0.008, 0.03][i])
    const contatos = i === 5 ? 0 : Math.round(cli * [0.09, 0.12, 0.1, 0.07, 0.06, 0][i] * cansa)
    trafegoDemo.push({ cliente_id: 'bella', data, ad_id: a.ad_id, ad_nome: a.nome, campanha: a.campanha, conjunto: '', investido: inv, impressoes: imp, alcance: Math.round(imp * 0.85), cliques: cli,
      leads: i === 0 || i === 3 ? contatos : 0, conversas: i === 1 || i === 2 ? contatos : 0, video3s: Math.round(imp * [0.22, 0.31, 0.35, 0.18, 0.1, 0.4][i]), thruplays: Math.round(imp * [0.06, 0.08, 0.1, 0.04, 0.02, 0.09][i]) })
  })
}
const resultadosDemo = []
const copiesDemo = []
const benchDemo = []
const relatorioDemo = (foco) => ({
  resumo: 'Modo demonstração: este é um exemplo de relatório. Os concorrentes da Bella Derme apostam em antes e depois e promoções; quase ninguém mostra a avaliação e o cuidado antes do procedimento. Esse é o espaço para a Bella ocupar.' + (foco ? ` Foco pedido: ${foco}.` : ''),
  concorrentes: [{ nome: 'Clínica Pele Viva', instagram: '@clinicapeleviva', posicionamento: 'Resultado rápido e preço acessível.', conteudo: 'Reels de antes e depois, 5 posts por semana, tom animado.', ofertas: 'Pacotes de limpeza de pele com desconto à vista.', pontos_fortes: ['Frequência alta', 'Anúncio de antes e depois rodando há semanas'], pontos_fracos: ['Pouca explicação técnica', 'Risco com as regras do conselho'], o_que_aprender: 'Constância e ganchos curtos nos 3 primeiros segundos.' }],
  padroes_do_nicho: ['Antes e depois em quase todo post', 'Promoção como chamada principal'],
  comparativo: [{ criterio: 'Tom de voz', cliente: 'Acolhedor e técnico', concorrentes: 'Animado e promocional' }, { criterio: 'Prova', cliente: 'Explicação da avaliação', concorrentes: 'Fotos de resultado' }],
  oportunidades: [{ titulo: 'Ser a clínica que explica', por_que: 'Ninguém mostra o que acontece na avaliação.', como_aplicar: 'Série semanal "Por dentro da avaliação" em Reels.' }],
  ideias_conteudo: [{ titulo: 'O que acontece em 40 minutos de avaliação', formato: 'Reels', gancho: 'Antes de tocar na sua pele, a gente faz isso.' }],
  ideias_anuncio: [{ angulo: 'Cuidado antes do procedimento', gancho: 'Pele cansada não é falta de creme.', por_que: 'Foge do antes e depois que todos usam.' }],
  concorrentes_sugeridos: [{ nome: 'Espaço Derma Leve', instagram: '@dermaleve', motivo: 'Mesmo bairro e mesmo público.' }],
  alertas: ['Exemplo do modo demonstração: nada foi pesquisado de verdade.'],
  fontes: [{ titulo: 'Biblioteca de Anúncios da Meta', url: 'https://www.facebook.com/ads/library/' }],
})
clientes[0].meta_conta_id = '1234567890'
clientes[0].meta_sync_em = new Date().toISOString()
clientes[0].meta_conta = { nome: 'Bella Derme', moeda: 'BRL', saldo: 180, gasto_total: 15420, pagamento: 'Saldo pré-pago', tipo_pagamento: 20 }

const BELLA = {
  negocio: [['História', 'Clínica aberta em 2019 pela Dra. Fernanda.'], ['O que vende', 'Procedimentos estéticos faciais e corporais.'], ['Carro-chefe', 'Limpeza de pele profunda.'], ['Ticket médio', 'R$ 350 por sessão'], ['Onde atende', 'Centro, seg a sáb, 8h às 19h'], ['Sazonalidade', 'Mais procura em mar–mai e out–dez']],
  servicos: [['Principais', 'Limpeza de pele, peeling, microagulhamento'], ['Pacotes', 'Pele renovada (4 sessões)'], ['Não fazemos', 'Procedimentos invasivos']],
  publico: [['Quem compra hoje', 'Mulheres de 28 a 50 anos'], ['Quem queremos atrair', 'Mulheres de 30 a 45 que trabalham fora'], ['Momento de vida', 'Cuidam da família e da carreira'], ['Onde estão', 'Instagram, WhatsApp, indicação']],
  persona: [['Nome e perfil', 'Camila, 36 anos, advogada'], ['Dores', 'Pele cansada, falta de tempo'], ['Desejos', 'Se sentir bonita sem parecer "feita"'], ['Objeções', '"É caro", "não tenho tempo"'], ['O que a faz comprar', 'Ver resultado real e confiar na profissional']],
  posicionamento: [['Frase', 'Estética com ciência e carinho.'], ['Diferenciais', 'Avaliação de 40 minutos · resultado natural'], ['Promessa', 'Você se reconhece no espelho, só que mais descansada.']],
  tom: [['3 palavras', 'Acolhedora · Especialista · Leve'], ['Falamos assim', 'Frases curtas, como uma amiga que entende do assunto'], ['Não falamos assim', '"Promoção imperdível!!!"'], ['Emojis', 'Poucos: ✨ 🤍 🌿'], ['Exemplo de legenda', '"Sabe aquela pele que parece cansada? Arrasta 👉"']],
  palavras: [['Usar', 'cuidado, natural, autoestima'], ['Evitar', 'milagre, perfeita, barato'], ['CTAs aprovados', '"Agende sua avaliação pelo link da bio"'], ['Hashtags', '#esteticafacial #belladerme']],
  concorrentes: [['Concorrentes diretos', 'Clínica Pele Viva'], ['Perfis que admiramos', 'Dermatologistas que explicam com leveza'], ['Não queremos parecer', 'Clínica de promoção']],
  pessoa: [['Quem é', 'Dra. Fernanda, biomédica esteta'], ['Valores', 'Honestidade, escuta'], ['Pode mostrar', 'Rotina, cursos'], ['Não mostrar', 'Casa, política']],
  objetivos: [['3 meses', 'Agenda cheia de terça a sábado'], ['6 meses', 'Lançar pacote Noiva'], ['Ponto de partida', '2.870 seguidores']],
  combinados: [['Quem aprova', 'Juliana (gerente)'], ['Prazo de aprovação', 'Até 24 h'], ['Canal', 'Portal e WhatsApp'], ['Stories', 'Seg, qua e sex de manhã'], ['Acessos', 'Instagram e Meta Business']],
  raiox: [['O que funcionou', 'Carrossel de dúvidas'], ['O que não funcionou', 'Frases motivacionais prontas'], ['Posts preferidos', '"3 mitos sobre protetor"']],
}
const bases = { bella: clone(BELLA), ribeiro: Object.fromEntries(Object.entries(BELLA).slice(0, 10).map(([k]) => [k, [['Resumo', 'Preenchido na imersão.']]])), grao: Object.fromEntries(Object.entries(BELLA).slice(0, 6).map(([k]) => [k, [['Resumo', 'Preenchido na imersão.']]])) }

const pendencias = []
clientes.forEach((c) => [
  ['Enviar fotos da equipe', 'Cliente', dia(3)], ['Gravar stories do bastidor', 'Cliente', dia(6)], ['Atualizar destaques do Instagram', 'CFLOW', dia(4)], ['Relatório do mês passado', 'CFLOW', dia(3)],
].forEach(([texto, com_quem, prazo]) => pendencias.push({ id: id(), cliente_id: c.id, texto, com_quem, prazo, feito: false })))

// financeiro de exemplo
const mesAtual = dia(0).slice(0, 7)
const contratosDemo = [
  { cliente_id: 'bella', valor_mensal: 3500, dia_vencimento: 10, ativo: true, servicos: 'Social media + tráfego', inicio: null, observacoes: '' },
  { cliente_id: 'ribeiro', valor_mensal: 2800, dia_vencimento: 5, ativo: true, servicos: 'Social media', inicio: null, observacoes: '' },
  { cliente_id: 'grao', valor_mensal: 2200, dia_vencimento: 15, ativo: true, servicos: 'Social media', inicio: null, observacoes: '' },
]
const lancDemo = [
  { id: 'f1', tipo: 'receita', cliente_id: 'bella', descricao: 'Mensalidade', categoria: 'Mensalidade', valor: 3500, competencia: mesAtual, vencimento: mesAtual + '-10', pago: true, pago_em: mesAtual + '-09' },
  { id: 'f2', tipo: 'receita', cliente_id: 'ribeiro', descricao: 'Mensalidade', categoria: 'Mensalidade', valor: 2800, competencia: mesAtual, vencimento: mesAtual + '-05', pago: false, pago_em: null },
  { id: 'f3', tipo: 'receita', cliente_id: 'grao', descricao: 'Mensalidade', categoria: 'Mensalidade', valor: 2200, competencia: mesAtual, vencimento: mesAtual + '-15', pago: false, pago_em: null },
  { id: 'f4', tipo: 'despesa', cliente_id: null, descricao: 'Designer freelancer', categoria: 'Equipe', valor: 1800, competencia: mesAtual, vencimento: mesAtual + '-05', pago: true, pago_em: mesAtual + '-05' },
  { id: 'f5', tipo: 'despesa', cliente_id: null, descricao: 'Ferramentas (Canva, mLabs, Google)', categoria: 'Ferramentas', valor: 320, competencia: mesAtual, vencimento: mesAtual + '-20', pago: false, pago_em: null },
]

// relatório, linha do tempo, satisfação, metas, primeiros passos, datas, capacidade e propostas
const mesPassado = (() => { const d = new Date(ANO, MES - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })()
const mesRetrasado = (() => { const d = new Date(ANO, MES - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })()
const haDias = (n) => new Date(Date.now() - n * 864e5).toISOString()
posts.forEach((p, i) => { p.responsavel_id = i % 3 ? 'u-ana' : 'u-carol'; p.etapa_desde = ['texto', 'arte'].includes(p.etapa) ? haDias(i % 2 ? 3 : 1) : haDias(5) })
clientes.forEach((c, i) => { c.criado_em = haDias([240, 400, 45, 600][i]); c.whatsapp = ['21999990000', '', '', ''][i]; c.inicio_parceria = null })
clientes[0].inicio_parceria = iso0(haDias(240))
function iso0(t) { return t.slice(0, 10) }
const relatoriosDemo = []
const marcosDemo = [
  { id: 'm1', cliente_id: 'bella', data: iso0(haDias(200)), titulo: 'Primeiro mês com agenda cheia', descricao: 'Terça a sábado lotados depois da série "Mito ou verdade".', tipo: 'conquista' },
  { id: 'm2', cliente_id: 'bella', data: iso0(haDias(90)), titulo: 'Lançamento do pacote Pele Renovada', descricao: '', tipo: 'entrega' },
]
const npsDemo = [
  { cliente_id: 'bella', mes: mesPassado, nota: 10, comentario: 'Amando o portal!' }, { cliente_id: 'bella', mes: mesRetrasado, nota: 9, comentario: '' },
  { cliente_id: 'ribeiro', mes: mesPassado, nota: 6, comentario: 'Os posts estão demorando para chegar.' }, { cliente_id: 'ribeiro', mes: mesRetrasado, nota: 9, comentario: '' },
]
const triAtual = `${ANO}-T${Math.floor(MES / 3) + 1}`
const metasDemo = [
  { id: 'q1', cliente_id: 'bella', trimestre: triAtual, titulo: 'Seguidores novos', alvo: 600, atual: 410, unidade: 'seguidores', ordem: 0 },
  { id: 'q2', cliente_id: 'bella', trimestre: triAtual, titulo: 'Avaliações agendadas pelo Instagram', alvo: 90, atual: 71, unidade: 'avaliações', ordem: 1 },
  { id: 'q3', cliente_id: 'bella', trimestre: triAtual, titulo: 'Posts publicados', alvo: 48, atual: 30, unidade: 'posts', ordem: 2 },
]
const onbDemo = { bella: { contrato: true, reuniao: true, acessos: true }, ribeiro: { contrato: true, reuniao: true }, grao: { contrato: true } }
const datasDemo = [{ id: 'dt1', cliente_id: 'bella', data: `${ANO}-${String(MES + 2 > 12 ? 1 : MES + 2).padStart(2, '0')}-05`, titulo: 'Aniversário da Bella Derme', ideia: 'Sorteio de uma limpeza de pele e vídeo da Dra. contando a história.', anual: true }]
const capDemo = { 'u-carol': 10, 'u-ana': 18 }
const pacotesDemo = [
  { id: 'pk1', nome: 'Essencial', preco: 1800, ordem: 0, descricao: 'Presença organizada e constante no Instagram.', itens: 'Imersão e Base da marca\nLinha editorial\n12 posts por mês\nAprovação pelo portal\nRelatório mensal' },
  { id: 'pk2', nome: 'Crescimento', preco: 2800, ordem: 1, descricao: 'Conteúdo estratégico com mais formatos e acompanhamento de perto.', itens: 'Tudo do Essencial\n16 posts por mês com Reels\nRoteiros de stories\nReunião mensal de resultados' },
  { id: 'pk3', nome: 'Completo', preco: 4200, ordem: 2, descricao: 'Conteúdo e anúncios trabalhando juntos para gerar clientes.', itens: 'Tudo do Crescimento\nGestão de tráfego pago (Meta Ads)\n4 criativos de anúncio por mês\nPainel de resultados dos anúncios' },
]
const propostasDemo = []

const paginas = {}
const eventos = []
const arquivos = []
const equipe = [
  { id: 'u-carol', nome: 'Carol', funcao: 'Founder · Estrategista', papel: 'admin', clientes: [] },
  { id: 'u-ana', nome: 'Ana Souza', funcao: 'Designer', papel: 'equipe', clientes: ['bella', 'grao'] },
]
const PERFIS = {
  admin: { id: 'u-carol', nome: 'Carol', funcao: 'Founder · Estrategista', papel: 'admin', cliente_id: null, mestre: true },
  cliente: { id: 'u-juliana', nome: 'Juliana', funcao: '', papel: 'cliente', cliente_id: 'bella' },
}
let perfil = PERFIS.admin
let ouvinte = null
const espera = (v) => new Promise((r) => setTimeout(() => r(clone(v)), 80))

export function demoApi() {
  return {
    modo: 'demo',
    trocarPapel: (p) => { perfil = PERFIS[p]; ouvinte?.() },
    sessao: () => espera(perfil),
    onAuth: (cb) => { ouvinte = cb; return { unsubscribe() {} } },
    entrar: () => espera(true), limparSessao: () => espera(true), sair: () => espera(true), esqueciSenha: () => espera(true), novaSenha: () => espera(true), temSessao: () => espera(true),

    clientes: () => espera(perfil.papel === 'cliente' ? clientes.filter((c) => c.id === perfil.cliente_id) : clientes),
    cliente: (cid) => espera(clientes.find((c) => c.id === cid)),
    criarCliente: (d) => { const c = { id: id(), ...d }; clientes.push(c); bases[c.id] = {}; return espera(c) },
    editarCliente: (cid, d) => espera(Object.assign(clientes.find((c) => c.id === cid), d)),

    todosPosts: () => espera(posts.filter((p) => p.etapa !== 'ideia')),
    todasIdeias: () => espera(posts.filter((p) => p.etapa === 'ideia')),
    posts: (cid) => espera(posts.filter((p) => p.cliente_id === cid && (perfil.papel !== 'cliente' || p.etapa !== 'ideia')).sort((a, b) => (a.data || '9').localeCompare(b.data || '9'))),
    excluirPost: (pid) => { posts.splice(posts.findIndex((p) => p.id === pid), 1); return espera(true) },
    contas: (cid) => espera(contas.filter((c) => c.cliente_id === cid)),
    salvarConta: (cid, d) => {
      if (d.id) return espera(Object.assign(contas.find((c) => c.id === d.id), d))
      const c = { ...d, id: id(), cliente_id: cid }; contas.push(c); return espera(c)
    },
    excluirConta: (cid) => { contas.splice(contas.findIndex((c) => c.id === cid), 1); return espera(true) },
    stories: (cid, de, ate) => espera(stories.filter((s) => s.cliente_id === cid && s.dia >= de && s.dia <= ate)),
    salvarStories: (cid, conta_id, dia, qtd) => {
      const s = stories.find((x) => x.conta_id === conta_id && x.dia === dia)
      if (s) s.qtd = qtd; else stories.push({ cliente_id: cid, conta_id, dia, qtd })
      return espera(true)
    },
    pessoasEquipe: () => espera(equipe.map(({ id, nome, funcao }) => ({ id, nome, funcao }))),
    criarPost: (cid, d) => { const p = { id: id(), cliente_id: cid, etapa: 'texto', ajuste: '', ...d }; posts.push(p); return espera(p) },
    editarPost: (pid, d) => espera(Object.assign(posts.find((p) => p.id === pid), d)),
    aprovar: (pid) => {
      const p = posts.find((x) => x.id === pid)
      if (p.etapa === 'texto') { p.etapa = p.arte_url ? 'arte' : 'design'; eventos.unshift({ id: id(), post_id: pid, cliente_id: p.cliente_id, tipo: 'aprovou_texto', texto: '', criado_em: new Date().toISOString(), posts: { titulo: p.titulo } }) }
      else if (p.etapa === 'arte') { p.etapa = 'aprovado'; eventos.unshift({ id: id(), post_id: pid, cliente_id: p.cliente_id, tipo: 'aprovou_arte', texto: '', criado_em: new Date().toISOString(), posts: { titulo: p.titulo } }) }
      return espera(p)
    },
    pedirAjuste: (pid, texto) => {
      const p = posts.find((x) => x.id === pid); p.ajuste = texto
      eventos.unshift({ id: id(), post_id: pid, cliente_id: p.cliente_id, tipo: 'pediu_ajuste', texto, criado_em: new Date().toISOString(), posts: { titulo: p.titulo } })
      return espera(p)
    },
    registrar: (post, tipo, texto = '') => { eventos.unshift({ id: id(), post_id: post.id, cliente_id: post.cliente_id, tipo, texto, criado_em: new Date().toISOString(), posts: { titulo: post.titulo } }); return espera(true) },
    eventos: (cid) => espera(eventos.filter((e) => e.cliente_id === cid)),
    trello: (pid) => { const p = posts.find((x) => x.id === pid); p.trello_card_url = 'https://trello.com/'; return espera({ ok: true, demo: true }) },

    todasBases: () => espera(Object.entries(bases).flatMap(([cid, b]) => Object.entries(b).map(([bloco, campos]) => ({ cliente_id: cid, bloco, campos })))),
    base: (cid) => espera(bases[cid] || {}),
    salvarBloco: (cid, bloco, campos) => { (bases[cid] ||= {})[bloco] = campos; return espera(true) },

    todasPendencias: () => espera(pendencias),
    pendencias: (cid) => espera(pendencias.filter((p) => p.cliente_id === cid)),
    criarPendencia: (cid, d) => { const p = { id: id(), cliente_id: cid, feito: false, ...d }; pendencias.push(p); return espera(p) },
    editarPendencia: (pid, d) => espera(Object.assign(pendencias.find((p) => p.id === pid), d)),

    pagina: (cid, aba) => espera(paginas[cid + aba] ?? null),
    salvarPagina: (cid, aba, secoes) => { paginas[cid + aba] = secoes; return espera(true) },

    arquivos: (cid) => Promise.resolve(arquivos.filter((a) => a.cliente_id === cid)),
    enviarArquivo: (cid, pasta, file, extra = {}) => { const u = URL.createObjectURL(file); const a = { id: id(), cliente_id: cid, pasta, nome: file.name, url: u, caminho: u, autorizado: false, descricao: '', ...extra }; arquivos.unshift(a); return Promise.resolve(a) },
    editarArquivo: (aid, d) => espera(Object.assign(arquivos.find((a) => a.id === aid), d)),
    criativos: (cid) => espera(criativos.filter((x) => x.cliente_id === cid && (perfil.papel !== 'cliente' || x.etapa !== 'ideia'))),
    salvarCriativo: (cid, d) => {
      if (d.id) return espera(Object.assign(criativos.find((x) => x.id === d.id), d))
      const x = { ajuste: '', etapa: 'ideia', formatos: [], ...d, id: id(), cliente_id: cid, criado_em: new Date().toISOString() }; criativos.unshift(x); return espera(x)
    },
    excluirCriativo: (xid) => { criativos.splice(criativos.findIndex((x) => x.id === xid), 1); return espera(true) },
    aprovarCriativo: (xid) => espera(Object.assign(criativos.find((x) => x.id === xid), { etapa: 'final' })),
    ajusteCriativo: (xid, texto) => espera(Object.assign(criativos.find((x) => x.id === xid), { ajuste: texto })),
    relatorio: (cid, mes) => espera(relatoriosDemo.find((r) => r.cliente_id === cid && r.mes === mes) || null),
    salvarRelatorio: (cid, mes, d) => { const r = relatoriosDemo.find((x) => x.cliente_id === cid && x.mes === mes); if (r) Object.assign(r, d); else relatoriosDemo.push({ cliente_id: cid, mes, ...d }); return espera(true) },
    marcos: (cid) => espera(marcosDemo.filter((m) => m.cliente_id === cid).sort((a, b) => b.data.localeCompare(a.data))),
    salvarMarco: (cid, d) => { if (d.id) return espera(Object.assign(marcosDemo.find((m) => m.id === d.id), d)); const m = { ...d, id: id(), cliente_id: cid }; marcosDemo.push(m); return espera(m) },
    excluirMarco: (mid) => { marcosDemo.splice(marcosDemo.findIndex((m) => m.id === mid), 1); return espera(true) },
    nps: (cid) => espera(npsDemo.filter((n) => n.cliente_id === cid).sort((a, b) => b.mes.localeCompare(a.mes))),
    todosNps: () => espera(npsDemo),
    darNota: (cid, mes, nota, comentario) => { const n = npsDemo.find((x) => x.cliente_id === cid && x.mes === mes); if (n) Object.assign(n, { nota, comentario }); else npsDemo.push({ cliente_id: cid, mes, nota, comentario }); return espera(true) },
    metas: (cid) => espera(metasDemo.filter((m) => m.cliente_id === cid)),
    todasMetas: () => espera(metasDemo),
    salvarMeta: (cid, d) => { if (d.id) return espera(Object.assign(metasDemo.find((m) => m.id === d.id), d)); const m = { ...d, id: id(), cliente_id: cid }; metasDemo.push(m); return espera(m) },
    excluirMeta: (mid) => { metasDemo.splice(metasDemo.findIndex((m) => m.id === mid), 1); return espera(true) },
    onboarding: (cid) => espera(onbDemo[cid] || {}),
    todoOnboarding: () => espera(Object.entries(onbDemo).flatMap(([cid, o]) => Object.entries(o).map(([item, feito]) => ({ cliente_id: cid, item, feito })))),
    marcarOnboarding: (cid, item, feito) => { (onbDemo[cid] ||= {})[item] = feito; return espera(true) },
    temFotos: (cid) => espera(arquivos.some((a) => a.cliente_id === cid)),
    clientesComFotos: () => espera([...new Set(arquivos.map((a) => a.cliente_id))]),
    clientesComAcesso: () => espera(['bella']),
    datasCliente: (cid) => espera(datasDemo.filter((d) => d.cliente_id === cid)),
    todasDatasCliente: () => espera(datasDemo),
    salvarData: (cid, d) => { if (d.id) return espera(Object.assign(datasDemo.find((x) => x.id === d.id), d)); const x = { ...d, id: id(), cliente_id: cid }; datasDemo.push(x); return espera(x) },
    excluirData: (did) => { datasDemo.splice(datasDemo.findIndex((x) => x.id === did), 1); return espera(true) },
    capacidade: () => espera(capDemo),
    salvarCapacidade: (pid, n) => { capDemo[pid] = n; return espera(true) },
    pacotes: () => espera([...pacotesDemo].sort((a, b) => a.ordem - b.ordem)),
    salvarPacote: (d) => { if (d.id) return espera(Object.assign(pacotesDemo.find((x) => x.id === d.id), d)); const x = { ...d, id: id() }; pacotesDemo.push(x); return espera(x) },
    excluirPacote: (pid) => { pacotesDemo.splice(pacotesDemo.findIndex((x) => x.id === pid), 1); return espera(true) },
    propostas: () => espera(propostasDemo),
    salvarProposta: (d) => { if (d.id) return espera(Object.assign(propostasDemo.find((x) => x.id === d.id), d)); const x = { ...d, id: id(), criado_em: new Date().toISOString() }; propostasDemo.unshift(x); return espera(x) },
    excluirProposta: (pid) => { propostasDemo.splice(propostasDemo.findIndex((x) => x.id === pid), 1); return espera(true) },
    todasContas: () => espera(contas),
    contratos: () => espera(contratosDemo),
    salvarContrato: (cid, d) => { const c = contratosDemo.find((x) => x.cliente_id === cid); if (c) Object.assign(c, d); else contratosDemo.push({ ...d, cliente_id: cid }); return espera(true) },
    lancamentos: () => espera([...lancDemo].sort((a, b) => a.vencimento.localeCompare(b.vencimento))),
    salvarLancamento: (d) => { if (d.id) return espera(Object.assign(lancDemo.find((x) => x.id === d.id), d)); const x = { ...d, id: id() }; lancDemo.push(x); return espera(x) },
    criarLancamentos: (lista) => { lista.forEach((d) => lancDemo.push({ ...d, id: id() })); return espera(true) },
    excluirLancamento: (fid) => { lancDemo.splice(lancDemo.findIndex((x) => x.id === fid), 1); return espera(true) },
    todosStories: (de, ate) => espera(stories.filter((s) => s.dia >= de && s.dia <= ate)),
    todosCriativos: () => espera(criativos),
    trafegoGeral: (de, ate) => espera(trafegoDemo.filter((r) => r.data >= de && r.data <= ate)),
    trafego: (cid, de, ate) => espera(trafegoDemo.filter((r) => r.cliente_id === cid && r.data >= de && r.data <= ate)),
    anuncios: (cid) => espera(anunciosDemo.filter((a) => a.cliente_id === cid)),
    sincronizarMeta: (cid) => { const c = clientes.find((x) => x.id === cid); if (!c.meta_conta_id) return Promise.reject(new Error('Cadastre o número da conta de anúncios do cliente primeiro.')); c.meta_sync_em = new Date().toISOString(); return espera({ ok: true, demo: true }) },
    resultados: (cid) => espera(resultadosDemo.filter((r) => r.cliente_id === cid)),
    salvarResultado: (cid, semana, d) => { const r = resultadosDemo.find((x) => x.cliente_id === cid && x.semana === semana); if (r) Object.assign(r, d); else resultadosDemo.push({ cliente_id: cid, semana, ...d }); return espera(true) },
    copies: (cid) => espera(copiesDemo.filter((x) => x.cliente_id === cid)),
    salvarCopy: (cid, d) => { if (d.id) return espera(Object.assign(copiesDemo.find((x) => x.id === d.id), d)); const x = { status: 'ideia', alertas: [], ...d, id: id(), cliente_id: cid, criado_em: new Date().toISOString() }; copiesDemo.unshift(x); return espera(x) },
    excluirCopy: (xid) => { copiesDemo.splice(copiesDemo.findIndex((x) => x.id === xid), 1); return espera(true) },
    ia: (cid, corpo) => new Promise((res) => setTimeout(() => res(corpo.acao === 'checar'
      ? { ok: true, resumo: 'Modo demonstração: exemplo de revisão.', alertas: [{ trecho: 'o melhor resultado', problema: 'Superlativo e promessa de resultado.', sugestao: 'um resultado natural, avaliado caso a caso' }], versao_corrigida: (corpo.texto || '').replace(/o melhor resultado/gi, 'um resultado natural, avaliado caso a caso') }
      : { ok: true, copies: Array.from({ length: Math.min(+corpo.quantidade || 3, 8) }, (_, i) => ({ angulo: ['Bastidor', 'Dúvida comum', 'Rotina real'][i % 3], gancho: ['Você sabe o que acontece numa avaliação de 40 minutos?', 'Pele cansada não é falta de creme.', 'O que a gente faz antes de tocar na sua pele.'][i % 3], corpo: 'Na Bella Derme, cada avaliação começa ouvindo você. Exemplo gerado no modo demonstração.', cta: 'Agende sua avaliação', roteiro: corpo.formato?.includes('Vídeo') ? 'Cena 1: Dra. olhando para a câmera…' : '', justificativa: 'Troca promessa por cena concreta.', alertas: [] })) }), 900)),
    benchmarks: (cid) => espera(benchDemo.filter((b) => b.cliente_id === cid)),
    benchmark: (bid) => espera(benchDemo.find((b) => b.id === bid)),
    excluirBenchmark: (bid) => { benchDemo.splice(benchDemo.findIndex((b) => b.id === bid), 1); return espera(true) },
    gerarBenchmark: (cid, d) => {
      const b = { id: id(), cliente_id: cid, foco: d.foco || '', com_web: d.com_web !== false, status: 'gerando', relatorio: null, erro: '', criado_em: new Date().toISOString() }
      benchDemo.unshift(b)
      setTimeout(() => Object.assign(b, { status: 'pronto', relatorio: relatorioDemo(d.foco), concluido_em: new Date().toISOString() }), 2500)
      return espera({ ok: true, id: b.id })
    },
    referencias: (cid) => espera(referencias.filter((r) => r.cliente_id === cid)),
    salvarReferencia: (cid, d) => {
      if (d.id) return espera(Object.assign(referencias.find((r) => r.id === d.id), d))
      const r = { ...d, id: id(), cliente_id: cid }; referencias.unshift(r); return espera(r)
    },
    excluirReferencia: (rid) => { referencias.splice(referencias.findIndex((r) => r.id === rid), 1); return espera(true) },
    enviarPrint: (cid, file) => Promise.resolve(URL.createObjectURL(file)),
    urlArquivo: (c) => Promise.resolve(c),
    urlArquivoJa: (c) => c,
    enviarFoto: (pasta, file) => Promise.resolve(URL.createObjectURL(file)),
    editarPerfil: (pid, d) => { Object.assign(perfil, d); const m = equipe.find((x) => x.id === pid); if (m) Object.assign(m, d); ouvinte?.(); return espera(perfil) },

    equipe: () => espera(equipe),
    convidar: (d) => { equipe.push({ id: id(), nome: d.nome, funcao: d.funcao, papel: d.papel, clientes: d.clientes || [] }); return espera({ ok: true }) },
    linkAcesso: () => espera(window.location.origin + '/nova-senha#demo'),
    acessosDoCliente: () => espera([{ id: 'u-juliana', nome: 'Juliana', foto_url: null }]),
    editarAcesso: (pid, d) => espera(Object.assign(equipe.find((m) => m.id === pid), d)),
  }
}

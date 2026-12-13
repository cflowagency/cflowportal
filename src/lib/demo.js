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
]

const temas = {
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

const paginas = {}
const eventos = []
const arquivos = []
const equipe = [
  { id: 'u-carol', nome: 'Carol', funcao: 'Founder · Estrategista', papel: 'admin', clientes: [] },
  { id: 'u-ana', nome: 'Ana Souza', funcao: 'Designer', papel: 'equipe', clientes: ['bella', 'grao'] },
]
const PERFIS = {
  admin: { id: 'u-carol', nome: 'Carol', funcao: 'Founder · Estrategista', papel: 'admin', cliente_id: null },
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
    entrar: () => espera(true), sair: () => espera(true), esqueciSenha: () => espera(true), novaSenha: () => espera(true), temSessao: () => espera(true),

    clientes: () => espera(perfil.papel === 'cliente' ? clientes.filter((c) => c.id === perfil.cliente_id) : clientes),
    cliente: (cid) => espera(clientes.find((c) => c.id === cid)),
    criarCliente: (d) => { const c = { id: id(), ...d }; clientes.push(c); bases[c.id] = {}; return espera(c) },
    editarCliente: (cid, d) => espera(Object.assign(clientes.find((c) => c.id === cid), d)),

    todosPosts: () => espera(posts.filter((p) => p.etapa !== 'ideia')),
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
      if (p.etapa === 'texto') { p.etapa = 'design'; eventos.unshift({ id: id(), post_id: pid, cliente_id: p.cliente_id, tipo: 'aprovou_texto', texto: '', criado_em: new Date().toISOString(), posts: { titulo: p.titulo } }) }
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

export const ETAPAS = {
  texto: 'Texto em aprovação', design: 'No design', arte: 'Arte em aprovação',
  aprovado: 'Pronto p/ agendar', agendado: 'Agendado', publicado: 'Publicado',
}
export const ORDEM = ['texto', 'design', 'arte', 'aprovado', 'agendado', 'publicado']

export function etapaNome(p) {
  if (p.etapa === 'ideia') return 'Ideia'
  if (p.ajuste) return 'Ajuste pedido'
  if (p.tipo === 'Reels') {
    if (p.etapa === 'texto') return 'Roteiro em aprovação'
    if (p.etapa === 'design') return 'Em edição'
    if (p.etapa === 'arte') return 'Vídeo em aprovação'
  }
  return ETAPAS[p.etapa]
}
export const etapaCls = (p) => (p.ajuste ? 'ajuste' : p.etapa)
export const precisaCliente = (p) => !p.ajuste && (p.etapa === 'texto' || p.etapa === 'arte')

export const CORES = ['purple', 'blue', 'red', 'pink', 'orange', 'green', 'cyan']
export const grad = (cor) => ({ background: `var(--g-${cor || 'purple'})` })
export const iniciais = (n = '') => n.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()

export const TABS = [
  ['inicio', 'Início', 'home'], ['primeiros', 'Primeiros passos', 'check'], ['relatorio', 'Relatório do mês', 'chart'],
  ['trimestre', 'Metas do trimestre', 'target'], ['historia', 'Linha do tempo', 'clock'], ['base', 'Base da marca', 'book'], ['estrategia', 'Estratégia', 'compass'],
  ['linha', 'Linha editorial', 'list'], ['datas', 'Datas do nicho', 'flag'], ['fotos', 'Fotos e materiais', 'image'],
  ['calendario', 'Calendário', 'cal'], ['producao', 'Produção', 'folder', 'equipe'], ['feed', 'Prévia do feed', 'image'],
  ['frequencia', 'Frequência', 'clock'], ['criativos', 'Criativos de anúncio', 'spark'], ['referencias', 'Referências', 'target'], ['benchmarking', 'Benchmarking', 'compass', 'equipe'],
  ['trafego', 'Tráfego pago', 'chart'], ['textos', 'Textos com IA', 'msg', 'equipe'], ['stories', 'Stories', 'video'], ['pendencias', 'Pendências', 'check'],
  ['analises', 'Indicadores e metas', 'chart'], ['identidade', 'Identidade visual', 'palette'],
]
// abas que o cliente vê (a 4ª posição 'equipe' marca as só da CFLOW)
export const tabsDe = (souCliente) => TABS.filter((t) => !(souCliente && t[3] === 'equipe'))

export const FORMATOS = ['Carrossel', 'Estático', 'Reels', 'Stories', 'Vídeo longo', 'Live', 'Collab']
export const ehVideo = (tipo) => ['Reels', 'Vídeo longo', 'Live', 'Stories'].includes(tipo)

// datas locais em AAAA-MM-DD
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const segundaDe = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
export const somarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const engajamento = (m = {}) => ['curtidas', 'comentarios', 'salvos', 'compartilhamentos'].reduce((t, k) => t + (Number(m[k]) || 0), 0)
// conta um post como da grade (stories ficam fora, como no Instagram)
export const naGrade = (p) => p.tipo !== 'Stories'

export const BASE_SECOES = [
  ['negocio', 'Sobre o negócio', 'home', ['História', 'O que vende', 'Carro-chefe', 'Ticket médio', 'Onde atende', 'Sazonalidade']],
  ['servicos', 'Produtos e serviços', 'list', ['Principais', 'Pacotes', 'Não fazemos']],
  ['publico', 'Público-alvo', 'users', ['Quem compra hoje', 'Quem queremos atrair', 'Momento de vida', 'Onde estão']],
  ['persona', 'Persona', 'heart', ['Nome e perfil', 'Dores', 'Desejos', 'Objeções', 'O que a faz comprar']],
  ['posicionamento', 'Posicionamento e diferenciais', 'target', ['Frase', 'Diferenciais', 'Promessa']],
  ['tom', 'Tom de voz', 'msg', ['3 palavras', 'Falamos assim', 'Não falamos assim', 'Emojis', 'Exemplo de legenda']],
  ['palavras', 'Palavras e expressões', 'book', ['Usar', 'Evitar', 'CTAs aprovados', 'Hashtags']],
  ['concorrentes', 'Concorrentes e referências', 'compass', ['Concorrentes diretos', 'Perfis que admiramos', 'Não queremos parecer']],
  ['pessoa', 'Pessoa por trás da marca', 'spark', ['Quem é', 'Valores', 'Pode mostrar', 'Não mostrar']],
  ['objetivos', 'Objetivos e metas', 'flag', ['3 meses', '6 meses', 'Ponto de partida']],
  ['combinados', 'Rotina e combinados', 'clock', ['Quem aprova', 'Prazo de aprovação', 'Canal', 'Stories', 'Acessos']],
  ['raiox', 'Raio-X das redes', 'chart', ['O que funcionou', 'O que não funcionou', 'Posts preferidos']],
]
export const blocoCompleto = (campos) => Array.isArray(campos) && campos.some(([, v]) => String(v || '').trim())
export const baseInfo = (base) => {
  const ok = BASE_SECOES.filter(([k]) => blocoCompleto(base?.[k])).length
  return { ok, total: BASE_SECOES.length, pronta: ok === BASE_SECOES.length }
}

// abas que são páginas de texto editáveis pela equipe
export const PAGINAS_MODELO = {
  estrategia: ['Objetivo do trimestre', 'Pilares', 'Plano de ação'],
  linha: ['O que não postar', 'Observações'],
  datas: ['Próximos 3 meses', 'Resto do ano'],
  stories: ['Roteiro 1', 'Como gravar', 'Referências'],
  analises: ['Mês atual: resultado e meta', 'Destaques', 'Próximos passos'],
  identidade: ['Paleta', 'Tipografia', 'Modelos aprovados'],
}

export const FUNCOES = ['Estrategista', 'Social media', 'Designer', 'Editor de vídeo', 'Gestor de tráfego', 'Atendimento']
export const fmtData = (iso) => iso ? iso.split('-').reverse().slice(0, 2).join('/') : ''

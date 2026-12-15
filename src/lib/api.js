// Camada de dados. Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY usa o Supabase;
// sem elas, abre em modo demonstração com dados de exemplo (nada é salvo).
import { createClient } from '@supabase/supabase-js'
import { demoApi } from './demo.js'

// o link do e-mail (convite ou nova senha) chega com dados depois do #; o Supabase apaga
// isso ao ler, então guardamos antes para poder mostrar o erro (ex.: link já usado)
const HASH = typeof window !== 'undefined' ? window.location.hash : ''
export function erroDoLink() {
  const h = new URLSearchParams(HASH.replace(/^#/, ''))
  return h.get('error_description') || h.get('error') || ''
}

// login mestre: só ele vê o painel de métricas de toda a operação
export const EMAIL_MESTRE = (import.meta.env.VITE_MESTRE_EMAIL || 'cflowagency@gmail.com').toLowerCase()

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

function ok({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

function realApi() {
  const sb = createClient(URL, KEY)
  // getSession lê a sessão guardada no navegador (sem ida ao servidor)
  const uid = async () => (await sb.auth.getSession()).data.session?.user?.id
  const urls = new Map() // links temporários das artes já gerados

  const assinar = async (caminhos) => {
    const faltam = [...new Set(caminhos.filter((c) => c && !urls.has(c)))]
    if (!faltam.length) return
    const { data } = await sb.storage.from('arquivos').createSignedUrls(faltam, 3600)
    data?.forEach((d, i) => d?.signedUrl && urls.set(faltam[i], d.signedUrl))
  }

  const perfilAtual = async () => {
    const u = (await sb.auth.getSession()).data.session?.user
    if (!u) return null
    const p = ok(await sb.from('perfis').select('*').eq('id', u.id).single())
    return { ...p, mestre: p.papel === 'admin' && (u.email || '').toLowerCase() === EMAIL_MESTRE }
  }

  const api = {
    modo: 'real',
    sessao: perfilAtual,
    // o callback roda com a trava de login ativa; chamar o Supabase direto dentro dele trava o app
    // (fica eternamente em "Carregando…"). Por isso adiamos com setTimeout.
    onAuth: (cb) => sb.auth.onAuthStateChange((ev) => {
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') setTimeout(cb, 0)
    }).data.subscription,
    entrar: async (email, senha) => {
      // limpa sessão velha/quebrada guardada no navegador antes de entrar de novo
      await sb.auth.signOut({ scope: 'local' }).catch(() => {})
      return ok(await sb.auth.signInWithPassword({ email, password: senha }))
    },
    // sai só neste navegador (usado quando a sessão guardada está quebrada)
    limparSessao: () => sb.auth.signOut({ scope: 'local' }).catch(() => {}),
    esqueciSenha: async (email) => ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/nova-senha' })),
    novaSenha: async (senha) => ok(await sb.auth.updateUser({ password: senha })),
    temSessao: async () => !!(await sb.auth.getSession()).data.session,
    sair: () => sb.auth.signOut(),

    clientes: async () => ok(await sb.from('clientes').select('*').order('nome')),
    cliente: async (id) => ok(await sb.from('clientes').select('*').eq('id', id).single()),
    criarCliente: async (d) => ok(await sb.from('clientes').insert(d).select().single()),
    editarCliente: async (id, d) => ok(await sb.from('clientes').update(d).eq('id', id).select().single()),

    todosPosts: async () => ok(await sb.from('posts').select('*').neq('etapa', 'ideia').order('data')),
    todasIdeias: async () => ok(await sb.from('posts').select('cliente_id, titulo, referencia').eq('etapa', 'ideia')),
    posts: async (cid) => {
      const rows = ok(await sb.from('posts').select('*').eq('cliente_id', cid).order('data'))
      await assinar(rows.filter((p) => !['texto', 'design'].includes(p.etapa)).map((p) => p.arte_url)).catch(() => {})
      return rows
    },
    criarPost: async (cid, d) => ok(await sb.from('posts').insert({ ...d, cliente_id: cid }).select().single()),
    editarPost: async (id, d) => ok(await sb.from('posts').update(d).eq('id', id).select().single()),
    aprovar: async (id) => ok(await sb.rpc('aprovar_post', { p_id: id })),
    pedirAjuste: async (id, texto) => ok(await sb.rpc('pedir_ajuste', { p_id: id, p_texto: texto })),
    registrar: async (post, tipo, texto = '') =>
      ok(await sb.from('post_eventos').insert({ post_id: post.id, cliente_id: post.cliente_id, tipo, texto, autor_id: await uid() })),
    eventos: async (cid) => ok(await sb.from('post_eventos').select('*, posts(titulo)').eq('cliente_id', cid).order('criado_em', { ascending: false })),
    trello: async (postId) => {
      const { data } = await sb.functions.invoke('trello-card', { body: { post_id: postId, portal_url: window.location.origin } })
      return data
    },

    excluirPost: async (id) => ok(await sb.from('posts').delete().eq('id', id)),

    // perfis de rede social e linha editorial
    contas: async (cid) => ok(await sb.from('contas_sociais').select('*').eq('cliente_id', cid).order('ordem').order('criado_em')),
    salvarConta: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('contas_sociais').update(dados).eq('id', id).select().single())
      return ok(await sb.from('contas_sociais').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirConta: async (id) => ok(await sb.from('contas_sociais').delete().eq('id', id)),
    stories: async (cid, de, ate) => ok(await sb.from('stories_dia').select('*').eq('cliente_id', cid).gte('dia', de).lte('dia', ate)),
    salvarStories: async (cid, conta_id, dia, qtd) => ok(await sb.from('stories_dia').upsert({ cliente_id: cid, conta_id, dia, qtd })),
    pessoasEquipe: async () => ok(await sb.from('perfis').select('id, nome, foto_url, funcao').in('papel', ['admin', 'equipe']).order('nome')),

    todasBases: async () => ok(await sb.from('base_blocos').select('cliente_id, bloco, campos')),
    base: async (cid) => {
      const rows = ok(await sb.from('base_blocos').select('bloco, campos').eq('cliente_id', cid))
      return Object.fromEntries(rows.map((r) => [r.bloco, r.campos]))
    },
    salvarBloco: async (cid, bloco, campos) =>
      ok(await sb.from('base_blocos').upsert({ cliente_id: cid, bloco, campos, atualizado_em: new Date().toISOString() })),

    todasPendencias: async () => ok(await sb.from('pendencias').select('*')),
    pendencias: async (cid) => ok(await sb.from('pendencias').select('*').eq('cliente_id', cid).order('feito').order('prazo')),
    criarPendencia: async (cid, d) => ok(await sb.from('pendencias').insert({ ...d, cliente_id: cid }).select().single()),
    editarPendencia: async (id, d) => ok(await sb.from('pendencias').update(d).eq('id', id)),

    pagina: async (cid, aba) => {
      const r = ok(await sb.from('paginas').select('secoes').eq('cliente_id', cid).eq('aba', aba).maybeSingle())
      return r?.secoes ?? null
    },
    salvarPagina: async (cid, aba, secoes) =>
      ok(await sb.from('paginas').upsert({ cliente_id: cid, aba, secoes, atualizado_em: new Date().toISOString() })),

    arquivos: async (cid) => {
      const rows = ok(await sb.from('arquivos').select('*').eq('cliente_id', cid).order('criado_em', { ascending: false }))
      if (!rows.length) return []
      const { data } = await sb.storage.from('arquivos').createSignedUrls(rows.map((r) => r.caminho), 3600)
      return rows.map((r, i) => ({ ...r, url: data?.[i]?.signedUrl }))
    },
    enviarArquivo: async (cid, pasta, file, extra = {}) => {
      const limpo = file.name.normalize('NFD').replace(/[^\w.\-]+/g, '_')
      const caminho = `${cid}/${pasta}/${Date.now()}-${limpo}`
      ok(await sb.storage.from('arquivos').upload(caminho, file))
      return ok(await sb.from('arquivos').insert({ cliente_id: cid, pasta, nome: file.name, caminho, enviado_por: await uid(), ...extra }).select().single())
    },
    editarArquivo: async (id, d) => ok(await sb.from('arquivos').update(d).eq('id', id)),

    // criativos de anúncio
    criativos: async (cid) => ok(await sb.from('criativos').select('*').eq('cliente_id', cid).order('criado_em', { ascending: false })),
    salvarCriativo: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('criativos').update(dados).eq('id', id).select().single())
      return ok(await sb.from('criativos').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirCriativo: async (id) => ok(await sb.from('criativos').delete().eq('id', id)),
    aprovarCriativo: async (id) => ok(await sb.rpc('aprovar_criativo', { p_id: id })),
    ajusteCriativo: async (id, texto) => ok(await sb.rpc('ajuste_criativo', { p_id: id, p_texto: texto })),

    // tráfego pago (Meta Ads)
    trafego: async (cid, de, ate) => {
      const out = []
      for (let i = 0; ; i += 1000) {
        const rows = ok(await sb.from('anuncios_dia').select('*').eq('cliente_id', cid).gte('data', de).lte('data', ate).order('data').range(i, i + 999))
        out.push(...rows); if (rows.length < 1000) break
      }
      return out
    },
    anuncios: async (cid) => ok(await sb.from('anuncios').select('*').eq('cliente_id', cid)),
    sincronizarMeta: async (cid, dias = 30) => {
      const { data, error } = await sb.functions.invoke('meta-sync', { body: { cliente_id: cid, dias } })
      if (error || data?.erro) throw new Error(data?.erro || 'A função meta-sync ainda não foi publicada no Supabase.')
      return data
    },
    resultados: async (cid) => ok(await sb.from('resultados_semana').select('*').eq('cliente_id', cid).order('semana', { ascending: false })),
    salvarResultado: async (cid, semana, d) => ok(await sb.from('resultados_semana').upsert({ ...d, cliente_id: cid, semana })),

    // painel mestre: dados de todos os clientes de uma vez
    todasContas: async () => ok(await sb.from('contas_sociais').select('id, cliente_id, nome, meta_posts_semana, meta_stories_dia')),
    todosStories: async (de, ate) => ok(await sb.from('stories_dia').select('cliente_id, conta_id, dia, qtd').gte('dia', de).lte('dia', ate)),
    todosCriativos: async () => ok(await sb.from('criativos').select('*')),
    trafegoGeral: async (de, ate) => {
      const out = []
      for (let i = 0; ; i += 1000) {
        const rows = ok(await sb.from('anuncios_dia').select('cliente_id, data, investido, cliques, leads, conversas').gte('data', de).lte('data', ate).order('data').range(i, i + 999))
        out.push(...rows); if (rows.length < 1000) break
      }
      return out
    },

    // relatório do mês, linha do tempo, satisfação, metas, primeiros passos, datas (migração 009)
    relatorio: async (cid, mes) => ok(await sb.from('relatorios').select('*').eq('cliente_id', cid).eq('mes', mes).maybeSingle()),
    salvarRelatorio: async (cid, mes, d) => ok(await sb.from('relatorios').upsert({ ...d, cliente_id: cid, mes, atualizado_em: new Date().toISOString() })),
    marcos: async (cid) => ok(await sb.from('marcos').select('*').eq('cliente_id', cid).order('data', { ascending: false })),
    salvarMarco: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('marcos').update(dados).eq('id', id).select().single())
      return ok(await sb.from('marcos').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirMarco: async (id) => ok(await sb.from('marcos').delete().eq('id', id)),
    nps: async (cid) => ok(await sb.from('nps').select('*').eq('cliente_id', cid).order('mes', { ascending: false })),
    todosNps: async () => ok(await sb.from('nps').select('*')),
    darNota: async (cid, mes, nota, comentario) => ok(await sb.from('nps').upsert({ cliente_id: cid, mes, nota, comentario, autor_id: await uid(), criado_em: new Date().toISOString() })),
    metas: async (cid) => ok(await sb.from('metas_trimestre').select('*').eq('cliente_id', cid).order('ordem').order('criado_em')),
    todasMetas: async () => ok(await sb.from('metas_trimestre').select('cliente_id, trimestre')),
    salvarMeta: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('metas_trimestre').update(dados).eq('id', id).select().single())
      return ok(await sb.from('metas_trimestre').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirMeta: async (id) => ok(await sb.from('metas_trimestre').delete().eq('id', id)),
    onboarding: async (cid) => Object.fromEntries(ok(await sb.from('onboarding').select('item, feito').eq('cliente_id', cid)).map((r) => [r.item, r.feito])),
    todoOnboarding: async () => ok(await sb.from('onboarding').select('cliente_id, item, feito')),
    marcarOnboarding: async (cid, item, feito) => ok(await sb.from('onboarding').upsert({ cliente_id: cid, item, feito, feito_em: feito ? new Date().toISOString() : null })),
    temFotos: async (cid) => ok(await sb.from('arquivos').select('id').eq('cliente_id', cid).limit(1)).length > 0,
    clientesComFotos: async () => [...new Set(ok(await sb.from('arquivos').select('cliente_id')).map((r) => r.cliente_id))],
    clientesComAcesso: async () => [...new Set(ok(await sb.from('perfis').select('cliente_id').eq('papel', 'cliente')).map((r) => r.cliente_id))],
    datasCliente: async (cid) => ok(await sb.from('datas_cliente').select('*').eq('cliente_id', cid).order('data')),
    todasDatasCliente: async () => ok(await sb.from('datas_cliente').select('*')),
    salvarData: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('datas_cliente').update(dados).eq('id', id).select().single())
      return ok(await sb.from('datas_cliente').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirData: async (id) => ok(await sb.from('datas_cliente').delete().eq('id', id)),

    // capacidade da equipe
    capacidade: async () => Object.fromEntries(ok(await sb.from('capacidade').select('*')).map((r) => [r.perfil_id, r.pecas_semana])),
    salvarCapacidade: async (perfil_id, pecas_semana) => ok(await sb.from('capacidade').upsert({ perfil_id, pecas_semana })),

    // gerador de proposta (só login mestre)
    pacotes: async () => ok(await sb.from('pacotes').select('*').order('ordem').order('preco')),
    salvarPacote: async (d) => {
      const { id, ...dados } = d
      if (id) return ok(await sb.from('pacotes').update(dados).eq('id', id).select().single())
      return ok(await sb.from('pacotes').insert(dados).select().single())
    },
    excluirPacote: async (id) => ok(await sb.from('pacotes').delete().eq('id', id)),
    propostas: async () => ok(await sb.from('propostas').select('*').order('criado_em', { ascending: false }).limit(50)),
    salvarProposta: async (d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('propostas').update(dados).eq('id', id).select().single())
      return ok(await sb.from('propostas').insert(dados).select().single())
    },
    excluirProposta: async (id) => ok(await sb.from('propostas').delete().eq('id', id)),

    // financeiro (só login mestre; o banco bloqueia para os outros)
    contratos: async () => ok(await sb.from('contratos').select('*')),
    salvarContrato: async (cid, d) => ok(await sb.from('contratos').upsert({ ...d, cliente_id: cid, atualizado_em: new Date().toISOString() })),
    lancamentos: async () => ok(await sb.from('financeiro').select('*').order('vencimento')),
    salvarLancamento: async (d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('financeiro').update(dados).eq('id', id).select().single())
      return ok(await sb.from('financeiro').insert(dados).select().single())
    },
    criarLancamentos: async (lista) => ok(await sb.from('financeiro').insert(lista)),
    excluirLancamento: async (id) => ok(await sb.from('financeiro').delete().eq('id', id)),

    // textos com IA
    copies: async (cid) => ok(await sb.from('copies').select('*').eq('cliente_id', cid).order('criado_em', { ascending: false })),
    salvarCopy: async (cid, d) => {
      const { id, criado_em, ...dados } = d
      if (id) return ok(await sb.from('copies').update(dados).eq('id', id).select().single())
      return ok(await sb.from('copies').insert({ ...dados, cliente_id: cid, autor_id: await uid() }).select().single())
    },
    excluirCopy: async (id) => ok(await sb.from('copies').delete().eq('id', id)),
    ia: async (cid, corpo) => {
      const { data, error } = await sb.functions.invoke('ia', { body: { ...corpo, cliente_id: cid } })
      if (error || data?.erro) throw new Error(data?.erro || 'A função ia ainda não foi publicada no Supabase.')
      return data
    },

    // benchmarking com IA
    benchmarks: async (cid) => ok(await sb.from('benchmarks').select('*').eq('cliente_id', cid).order('criado_em', { ascending: false }).limit(20)),
    benchmark: async (id) => ok(await sb.from('benchmarks').select('*').eq('id', id).single()),
    excluirBenchmark: async (id) => ok(await sb.from('benchmarks').delete().eq('id', id)),
    gerarBenchmark: async (cid, d) => {
      const { data, error } = await sb.functions.invoke('ia', { body: { ...d, acao: 'benchmarking', cliente_id: cid } })
      if (error || data?.erro) throw new Error(data?.erro || 'A função ia ainda não foi publicada no Supabase.')
      return data
    },

    // referências e concorrentes
    referencias: async (cid) => {
      const rows = ok(await sb.from('referencias').select('*').eq('cliente_id', cid).order('criado_em', { ascending: false }))
      await assinar(rows.map((r) => r.imagem)).catch(() => {})
      return rows.map((r) => ({ ...r, imagem_url: r.imagem ? urls.get(r.imagem) : null }))
    },
    salvarReferencia: async (cid, d) => {
      const { id, criado_em, imagem_url, ...dados } = d
      if (id) return ok(await sb.from('referencias').update(dados).eq('id', id).select().single())
      return ok(await sb.from('referencias').insert({ ...dados, cliente_id: cid }).select().single())
    },
    excluirReferencia: async (id) => ok(await sb.from('referencias').delete().eq('id', id)),
    enviarPrint: async (cid, file) => {
      const img = await reduzir(file, 1400)
      const caminho = `${cid}/Referências/${Date.now()}.${img.type === 'image/png' ? 'png' : 'jpg'}`
      ok(await sb.storage.from('arquivos').upload(caminho, img, { contentType: img.type }))
      return caminho
    },
    urlArquivo: async (caminho) => { await assinar([caminho]); return urls.get(caminho) },
    urlArquivoJa: (caminho) => urls.get(caminho),

    // fotos de perfil e logos: pasta pública "fotos"
    enviarFoto: async (pasta, file) => {
      const img = await reduzir(file)
      const caminho = `${pasta}/${Date.now()}.${img.type === 'image/png' ? 'png' : 'jpg'}`
      ok(await sb.storage.from('fotos').upload(caminho, img, { contentType: img.type, cacheControl: '31536000' }))
      return sb.storage.from('fotos').getPublicUrl(caminho).data.publicUrl
    },
    editarPerfil: async (id, d) => ok(await sb.from('perfis').update(d).eq('id', id).select().single()),

    equipe: async () => {
      const perfis = ok(await sb.from('perfis').select('*').in('papel', ['admin', 'equipe']).order('criado_em'))
      const links = ok(await sb.from('equipe_clientes').select('*'))
      return perfis.map((p) => ({ ...p, clientes: links.filter((l) => l.perfil_id === p.id).map((l) => l.cliente_id) }))
    },
    convidar: async (d) => {
      const { data, error } = await sb.functions.invoke('convidar', { body: { ...d, redirect: window.location.origin + '/nova-senha' } })
      if (error || data?.erro) throw new Error(data?.erro || error.message)
      return data
    },
    linkAcesso: async (perfilId) => {
      const { data, error } = await sb.functions.invoke('link-acesso', { body: { perfil_id: perfilId, redirect: window.location.origin + '/nova-senha' } })
      if (error || data?.erro) throw new Error(data?.erro || 'Não deu para gerar o link agora. Tente de novo.')
      return data.link
    },
    acessosDoCliente: async (cid) => ok(await sb.from('perfis').select('id, nome, foto_url').eq('papel', 'cliente').eq('cliente_id', cid).order('criado_em')),
    editarAcesso: async (id, { papel, funcao, clientes }) => {
      ok(await sb.from('perfis').update({ papel, funcao }).eq('id', id))
      ok(await sb.from('equipe_clientes').delete().eq('perfil_id', id))
      if (papel === 'equipe' && clientes.length)
        ok(await sb.from('equipe_clientes').insert(clientes.map((c) => ({ perfil_id: id, cliente_id: c }))))
    },
  }
  return api
}

// diminui a foto antes de enviar (até 640px), para subir e abrir rápido
export async function reduzir(file, max = 640) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const cv = document.createElement('canvas')
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k)
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height)
    const tipo = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    return await new Promise((res) => cv.toBlob((b) => res(b ? new File([b], 'foto', { type: tipo }) : file), tipo, 0.86))
  } catch { return file }
}

export const api = URL && KEY ? realApi() : demoApi()

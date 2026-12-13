import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { useSocial } from '../components/Post.jsx'
import { fmtData } from '../lib/constants.js'

// esteira de criativos de anúncio: do pedido até o anúncio no ar
export const ETAPAS_CR = [
  ['ideia', 'Ideias', 'sugestões para aprovar internamente'],
  ['gravar', 'Para gravar / produzir', 'aprovadas, na fila'],
  ['gravado', 'Material pronto', 'aguardando edição ou design'],
  ['edicao', 'Em edição', 'editor ou designer trabalhando'],
  ['aprovacao', 'Aprovação do cliente', 'peça final para o cliente aprovar'],
  ['final', 'Aprovado', 'pronto para subir'],
  ['no_ar', 'No ar', 'anúncio rodando'],
]
const FORMATOS_AD = ['Feed 1:1', 'Feed 4:5', 'Stories/Reels 9:16']
const nomeEtapa = (k) => ETAPAS_CR.find(([e]) => e === k)?.[1] || k

export default function Criativos({ c, souCliente }) {
  const { data, erro, carregando, recarregar } = useCarregar(() => api.criativos(c.id), [c.id], 'criativos')
  const arqs = useCarregar(() => api.arquivos(c.id), [c.id], 'fotos')
  const [aberto, setAberto] = useState(null) // criativo, {} = novo
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={/criativos/.test(erro) ? 'falta rodar a atualização do banco (004_criativos.sql) no Supabase' : erro} />
  const lista = data || []
  const esperando = lista.filter((x) => x.etapa === 'aprovacao' && !x.ajuste)
  const colunas = ETAPAS_CR.filter(([k]) => !(souCliente && k === 'ideia'))
  const atualizar = () => { recarregar(); arqs.recarregar() }
  return (
    <>
      {esperando.length > 0 && <section className="card pad box" style={{ borderColor: 'hsl(38 92% 60% / .4)' }}>
        <h3>{souCliente ? 'Criativos esperando sua aprovação' : 'Com o cliente para aprovar'}</h3>
        <div className="chips">{esperando.map((x) => <button key={x.id} className="btn sm" onClick={() => setAberto(x)}>{x.nome}</button>)}</div>
      </section>}
      <section className="card pad box">
        <div className="sec-head">
          <div><span className="lbl">Criativos de anúncio</span><h3 style={{ fontSize: 20 }}>Do pedido ao anúncio no ar</h3>
            <p className="sub">{souCliente ? 'Acompanhe os anúncios em produção e aprove a peça final.' : 'Cada card é um pedido de criativo com briefing, prazo e materiais. O cliente aprova a peça final.'}</p></div>
          {!souCliente && <button className="btn pri sm" onClick={() => setAberto({})}><Icon name="plus" />Novo criativo</button>}
        </div>
        <div className="kanban">{colunas.map(([k, titulo, dica]) => {
          const itens = lista.filter((x) => x.etapa === k)
          return (
            <div key={k} className="kan-col">
              <h4><span>{titulo}</span><span className="sub">{itens.length}</span></h4>
              <small className="sub" style={{ marginTop: -8, padding: '0 4px', fontSize: 12 }}>{dica}</small>
              {itens.map((x) => (
                <button key={x.id} className="kan-card" onClick={() => setAberto(x)}>
                  <small>{[x.campanha, (x.formatos || []).join(', ')].filter(Boolean).join(' · ') || 'Criativo'}</small>
                  <b style={{ fontWeight: 600 }}>{x.nome}</b>
                  {x.prazo && <small>Prazo {fmtData(x.prazo)}</small>}
                  {x.ajuste && <small style={{ color: 'var(--bad)' }}>Ajuste: “{x.ajuste.slice(0, 70)}{x.ajuste.length > 70 ? '…' : ''}”</small>}
                </button>
              ))}
            </div>
          )
        })}</div>
      </section>
      {aberto && <CriativoModal c={c} cr={aberto} souCliente={souCliente} arquivos={(arqs.data || []).filter((a) => aberto.id && a.criativo_id === aberto.id)}
        onClose={() => setAberto(null)} onMudou={atualizar} />}
    </>
  )
}

const VAZIO = { nome: '', campanha: '', formatos: ['Feed 4:5'], briefing: '', titulo_peca: '', texto_apoio: '', botao: '', copy: '', referencia: '', prazo: '', responsavel_id: '', etapa: 'ideia', link_anuncio: '' }

function CriativoModal({ c, cr, souCliente, arquivos, onClose, onMudou }) {
  const { pessoas } = useSocial()
  const novo = !cr.id
  const [d, setD] = useState({ ...VAZIO, ...cr })
  const [editando, setEditando] = useState(novo)
  const [ajuste, setAjuste] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const rodar = async (fn, msg, fechar = false) => {
    setOcupado(true)
    try { const r = await fn(); if (r?.id) setD((x) => ({ ...x, ...r })); onMudou(); if (msg) toast(msg); if (fechar) onClose() } catch (e) { toast(e.message) }
    setOcupado(false)
  }
  const salvar = (e) => {
    e.preventDefault()
    const { ...dados } = d
    ;['prazo', 'responsavel_id'].forEach((k) => { if (!dados[k]) dados[k] = null })
    rodar(async () => { const r = await api.salvarCriativo(c.id, dados); setEditando(false); return r }, novo ? 'Criativo criado' : 'Criativo salvo', novo)
  }
  const mover = (etapa) => rodar(() => api.salvarCriativo(c.id, { id: d.id, etapa, ...(etapa === 'aprovacao' ? { ajuste: '' } : {}) }),
    etapa === 'aprovacao' ? 'Enviado ao cliente para aprovar' : `Movido para ${nomeEtapa(etapa)}`)
  const enviar = (files) => rodar(async () => { for (const f of files) await api.enviarArquivo(c.id, 'Criativos', f, { criativo_id: d.id }) }, 'Arquivo enviado')
  const excluir = () => { if (window.confirm('Excluir este criativo?')) rodar(() => api.excluirCriativo(d.id), 'Criativo excluído', true) }
  const idx = ETAPAS_CR.findIndex(([k]) => k === d.etapa)

  let acoes = null
  if (!novo && d.etapa === 'aprovacao') {
    if (souCliente) acoes = d.ajuste ? <p className="note">Você pediu ajuste. A equipe já está cuidando.</p> : <>
      <div className="actions">
        <button className="btn pri" disabled={ocupado} onClick={() => rodar(() => api.aprovarCriativo(d.id), 'Criativo aprovado', true)}><Icon name="check" />Aprovar criativo</button>
        <button className="btn" disabled={ocupado} onClick={() => setAjuste('')}><Icon name="msg" />Pedir ajuste</button>
      </div>
      {ajuste !== null && <div className="fld"><label className="lbl" htmlFor="ajCr">O que você quer mudar?</label>
        <textarea id="ajCr" autoFocus value={ajuste} onChange={(e) => setAjuste(e.target.value)} />
        <div className="actions" style={{ marginTop: 10 }}><button className="btn pri" disabled={ocupado || !ajuste.trim()} onClick={() => rodar(() => api.ajusteCriativo(d.id, ajuste.trim()), 'Pedido enviado para a equipe', true)}>Enviar pedido</button></div></div>}
    </>
    else acoes = d.ajuste ? <div className="actions"><button className="btn pri" disabled={ocupado} onClick={() => mover('aprovacao')}><Icon name="check" />Ajuste feito, reenviar ao cliente</button></div>
      : <p className="note">Aguardando o cliente aprovar.</p>
  }

  return (
    <Modal titulo={d.nome || 'Novo criativo'} onClose={onClose} largura={680}>
      <div className="side-r">
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}><span className="lbl">{c.nome}{d.campanha ? ' · ' + d.campanha : ''}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{novo ? 'Novo criativo' : d.nome}</h2></div>
          <BotaoFechar onClick={onClose} />
        </div>
        {!novo && <div className="steps">{ETAPAS_CR.filter(([k]) => !(souCliente && k === 'ideia')).map(([k, l]) => {
          const i = ETAPAS_CR.findIndex(([e]) => e === k)
          return <span key={k} className={i < idx ? 'done' : i === idx ? 'cur' : ''}>{i < idx ? '✓ ' : ''}{l}</span>
        })}</div>}
        {d.ajuste && <div className="thread"><div><b>Pedido de ajuste:</b> {d.ajuste}</div></div>}
        {editando ? (
          <form className="side-r" style={{ padding: 0 }} onSubmit={salvar}>
            <label className="fld"><span>Nome do criativo</span><input required value={d.nome} onChange={set('nome')} placeholder="Ex.: Procedimento · prova social · dezembro" /></label>
            <div className="cols" style={{ gap: 12 }}>
              <label className="fld"><span>Campanha (opcional)</span><input value={d.campanha} onChange={set('campanha')} /></label>
              <label className="fld"><span>Prazo</span><input type="date" value={d.prazo || ''} onChange={set('prazo')} /></label>
            </div>
            <fieldset className="fld"><legend>Formatos</legend><div className="chips">{FORMATOS_AD.map((f) => {
              const on = d.formatos.includes(f)
              return <button type="button" key={f} className={`chip ${on ? 'st-agendado' : ''}`} style={{ border: 0 }} onClick={() => setD({ ...d, formatos: on ? d.formatos.filter((x) => x !== f) : [...d.formatos, f] })}>{on ? '✓ ' : ''}{f}</button>
            })}</div></fieldset>
            <label className="fld"><span>Briefing</span><textarea value={d.briefing} onChange={set('briefing')} placeholder="Objetivo, público, mensagem principal, referências, o que não pode faltar" style={{ minHeight: 110 }} /></label>
            <div className="cols" style={{ gap: 12 }}>
              <label className="fld"><span>Título da peça</span><input value={d.titulo_peca} onChange={set('titulo_peca')} /></label>
              <label className="fld"><span>Botão</span><input value={d.botao} onChange={set('botao')} placeholder="Ex.: Agende sua avaliação" /></label>
            </div>
            <label className="fld"><span>Texto de apoio</span><input value={d.texto_apoio} onChange={set('texto_apoio')} /></label>
            <label className="fld"><span>Texto do anúncio / roteiro</span><textarea value={d.copy} onChange={set('copy')} style={{ minHeight: 110 }} /></label>
            <div className="cols" style={{ gap: 12 }}>
              <label className="fld"><span>Referência (link)</span><input type="url" value={d.referencia} onChange={set('referencia')} placeholder="https://" /></label>
              {pessoas.length > 0 && <label className="fld"><span>Quem produz</span><select value={d.responsavel_id || ''} onChange={set('responsavel_id')}><option value="">—</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
            </div>
            {['final', 'no_ar'].includes(d.etapa) && <label className="fld"><span>Link do anúncio no ar</span><input type="url" value={d.link_anuncio} onChange={set('link_anuncio')} placeholder="https://" /></label>}
            <div className="actions"><button className="btn pri" disabled={ocupado}><Icon name="check" />Salvar</button>{!novo && <button type="button" className="btn" onClick={() => setEditando(false)}>Cancelar</button>}</div>
            {!novo && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start', color: 'var(--bad)' }} onClick={excluir}>Excluir criativo</button>}
          </form>
        ) : <>
          <div className="chips">
            <span className="chip st-agendado">{nomeEtapa(d.etapa)}</span>
            {(d.formatos || []).map((f) => <span key={f} className="chip">{f}</span>)}
            {d.prazo && <span className="chip">Prazo {fmtData(d.prazo)}</span>}
            {!souCliente && d.responsavel_id && <span className="chip">{pessoas.find((x) => x.id === d.responsavel_id)?.nome}</span>}
            {d.referencia && <a className="chip" href={d.referencia} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Referência ↗</a>}
            {d.link_anuncio && <a className="chip" href={d.link_anuncio} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Ver anúncio ↗</a>}
          </div>
          {[['Briefing', d.briefing], ['Título da peça', d.titulo_peca], ['Texto de apoio', d.texto_apoio], ['Botão', d.botao], ['Texto do anúncio / roteiro', d.copy]].filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><span className="lbl">{k}</span><div className="caption" style={{ marginTop: 6 }}>{v}</div></div>
          ))}
          <div className="box" style={{ gap: 8 }}>
            <span className="lbl">Materiais e peças ({arquivos.length})</span>
            {arquivos.length > 0 && <div className="thumbs">{arquivos.map((a) => /\.(png|jpe?g|gif|webp)$/i.test(a.nome) && a.url
              ? <a key={a.id} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome} /></a>
              : <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="ph" style={{ background: 'var(--g-cyan)' }}>{a.nome}</a>)}</div>}
            {!souCliente && <label className="btn sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}><Icon name="upload" />Enviar fotos, takes ou peças
              <input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => e.target.files.length && enviar([...e.target.files])} /></label>}
          </div>
          {acoes}
          {!souCliente && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="fld" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><span style={{ margin: 0 }}>Mover para</span>
              <select value={d.etapa} disabled={ocupado} onChange={(e) => mover(e.target.value)} style={{ width: 'auto', padding: '6px 10px' }}>{ETAPAS_CR.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <button className="btn sm ghost" onClick={() => setEditando(true)}>Editar</button>
          </div>}
        </>}
      </div>
    </Modal>
  )
}

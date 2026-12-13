import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, FaltaBanco, useToast, Modal, BotaoFechar } from '../lib/ui.jsx'
import { naGrade, engajamento, fmtData, iso, segundaDe } from '../lib/constants.js'
import { mesDe, mesAnterior, nomeMes, linkWhats, primeiroNome, trimestreDe, pctMeta } from '../lib/crescimento.js'

const n = (v) => (Number(v) || 0).toLocaleString('pt-BR')
const reais = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// relatório do mês: números tirados do portal + textos da equipe, pronto para o WhatsApp
export default function Relatorio({ c, posts, contas, souCliente }) {
  const hoje = new Date()
  const atual = mesDe(hoje)
  const [mes, setMes] = useState(hoje.getDate() <= 10 ? mesAnterior(atual) : atual)
  const [ano, mm] = mes.split('-').map(Number)
  const de = `${mes}-01`, ate = iso(new Date(ano, mm, 0))
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [rel, stories, trafego, resultados, metas, nps, criativos] = await Promise.all([
      api.relatorio(c.id, mes), api.stories(c.id, de, ate).catch(() => []), api.trafego(c.id, de, ate).catch(() => []),
      api.resultados(c.id).catch(() => []), api.metas(c.id).catch(() => []), api.nps(c.id).catch(() => []), api.criativos(c.id).catch(() => []),
    ])
    return { rel, stories, trafego, resultados, metas, nps, criativos }
  }, [c.id, mes], 'relatorio')
  const toast = useToast()
  const [edit, setEdit] = useState(null)

  if (carregando && !data) return <Carregando />
  if (erro) return <FaltaBanco erro={erro} />
  const { rel, stories, trafego, resultados, metas, nps, criativos } = data

  // números do mês
  const doMes = posts.filter((p) => p.data >= de && p.data <= ate && naGrade(p))
  const publicados = doMes.filter((p) => p.etapa === 'publicado')
  const planejados = doMes.length
  const alcance = publicados.reduce((t, p) => t + (Number(p.metricas?.alcance) || 0), 0)
  const eng = publicados.reduce((t, p) => t + engajamento(p.metricas), 0)
  const top = [...publicados].sort((a, b) => engajamento(b.metricas) - engajamento(a.metricas))[0]
  const nStories = stories.reduce((t, s) => t + (s.qtd || 0), 0)
  const seguidores = contas.reduce((t, ct) => t + (Number(ct.seguidores?.[mes]) || 0), 0)
  const temSeg = contas.some((ct) => ct.seguidores?.[mes] != null)
  const investido = trafego.reduce((t, r) => t + (Number(r.investido) || 0), 0)
  const contatos = trafego.reduce((t, r) => t + (r.leads || 0) + (r.conversas || 0), 0)
  const semanas = resultados.filter((r) => r.semana >= iso(segundaDe(new Date(ano, mm - 1, 1))) && r.semana <= ate)
  const vendas = semanas.reduce((t, r) => t + (r.vendas || 0), 0)
  const vendido = semanas.reduce((t, r) => t + (Number(r.valor_vendido) || 0), 0)
  const noAr = criativos.filter((x) => x.etapa === 'no_ar').length
  const tri = trimestreDe(new Date(ano, mm - 1, 1))
  const metasTri = metas.filter((m) => m.trimestre === tri)
  const nota = nps.find((x) => x.mes === mes)

  const linhas = [
    [`${publicados.length} ${publicados.length === 1 ? 'post publicado' : 'posts publicados'}`, `${planejados} planejados no calendário`],
    nStories ? [`${n(nStories)} stories`, 'publicados no mês'] : null,
    alcance ? [`${n(alcance)} de alcance`, 'somando os posts do mês'] : null,
    eng ? [`${n(eng)} interações`, 'curtidas, comentários, salvos e compartilhamentos'] : null,
    temSeg ? [`${seguidores >= 0 ? '+' : ''}${n(seguidores)} seguidores`, 'ganhos no mês'] : null,
    investido ? [`${reais(investido)} em anúncios`, `${n(contatos)} contatos, entre leads e conversas`] : null,
    vendas ? [`${n(vendas)} vendas registradas`, vendido ? `${reais(vendido)} vendidos` : ''] : null,
    noAr ? [`${noAr} ${noAr === 1 ? 'anúncio' : 'anúncios'} no ar`, 'criativos rodando'] : null,
  ].filter(Boolean)

  const nome = primeiroNome(c.contato)
  const texto = [
    `Oi${nome ? ', ' + nome : ''}! 💙 Aqui está o resumo de ${nomeMes(mes).toLowerCase()} da ${c.nome} com a CFLOW:`,
    '',
    '📊 *O que foi entregue*',
    ...linhas.map(([a, b]) => `• ${a}${b ? ` (${b})` : ''}`),
    top && engajamento(top.metricas) ? `\n⭐ *Post destaque:* ${top.titulo} (${n(engajamento(top.metricas))} interações)` : null,
    metasTri.length ? `\n🎯 *Metas do trimestre*\n${metasTri.map((m) => `• ${m.titulo}: ${n(m.atual)} de ${n(m.alvo)}${m.unidade ? ' ' + m.unidade : ''} (${pctMeta(m)}%)`).join('\n')}` : null,
    rel?.destaques ? `\n✨ *Destaques*\n${rel.destaques}` : null,
    rel?.proximo_foco ? `\n🚀 *Próximo foco*\n${rel.proximo_foco}` : null,
    `\nO relatório completo está no portal: ${window.location.origin}/c/${c.id}/relatorio`,
  ].filter((x) => x !== null).join('\n')

  const copiar = () => navigator.clipboard.writeText(texto).then(() => toast('Relatório copiado. É só colar no WhatsApp.')).catch(() => toast('Não deu para copiar. Selecione o texto e copie.'))
  const marcarEnviado = async () => { try { await api.salvarRelatorio(c.id, mes, { destaques: rel?.destaques || '', proximo_foco: rel?.proximo_foco || '', enviado_em: new Date().toISOString() }); recarregar() } catch { /* sem banco novo ainda */ } }
  const meses = Array.from({ length: 6 }, (_, i) => mesDe(new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)))

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Relatório do mês</span><h3 style={{ fontSize: 20 }}>{nomeMes(mes)}</h3>
          {rel?.enviado_em && !souCliente ? <p className="sub">Enviado ao cliente em {new Date(rel.enviado_em).toLocaleDateString('pt-BR')}</p> : null}</div>
        <select aria-label="Mês" value={mes} onChange={(e) => setMes(e.target.value)} className="sel">{meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}</select>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Posts publicados</span><b>{publicados.length}</b><span>{planejados} planejados</span></div>
        <div className="kpi"><span>Stories</span><b>{nStories ? n(nStories) : '—'}</b><span>no mês</span></div>
        <div className="kpi"><span>Alcance dos posts</span><b>{alcance ? n(alcance) : '—'}</b><span>{eng ? `${n(eng)} interações` : 'lançado em Indicadores'}</span></div>
        <div className="kpi"><span>Seguidores ganhos</span><b>{temSeg ? (seguidores >= 0 ? '+' : '') + n(seguidores) : '—'}</b><span>todos os perfis</span></div>
        {investido ? <div className="kpi"><span>Anúncios</span><b>{reais(investido)}</b><span>{n(contatos)} contatos</span></div> : null}
        {vendas ? <div className="kpi"><span>Vendas registradas</span><b>{n(vendas)}</b><span>{vendido ? reais(vendido) : ''}</span></div> : null}
        {nota ? <div className="kpi"><span>Satisfação</span><b>{nota.nota}/10</b><span>nota do mês</span></div> : null}
      </div>

      <div className="cols">
        <section className="card pad box">
          <span className="lbl">Post destaque</span>
          {top && engajamento(top.metricas) ? <><h3>{top.titulo}</h3><p className="sub">{fmtData(top.data)} · {top.tipo} · {n(engajamento(top.metricas))} interações{top.metricas?.alcance ? ` · ${n(top.metricas.alcance)} de alcance` : ''}</p></>
            : <p className="sub">Aparece aqui quando os números dos posts publicados forem lançados em Indicadores e metas.</p>}
        </section>
        <section className="card pad box">
          <span className="lbl">Metas do trimestre</span>
          {metasTri.length ? metasTri.map((m) => (
            <div key={m.id}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontWeight: 600 }}>{m.titulo}</b><span className="sub">{n(m.atual)}/{n(m.alvo)} · {pctMeta(m)}%</span></div>
              <div className="prog" style={{ marginTop: 6 }}><i style={{ width: pctMeta(m) + '%' }} /></div></div>
          )) : <p className="sub">Nenhuma meta cadastrada para este trimestre.</p>}
        </section>
      </div>

      <div className="cols">
        <section className="card pad box">
          <div className="sec-head"><span className="lbl">Destaques do mês</span>{!souCliente && <button className="btn sm" onClick={() => setEdit(rel || { destaques: '', proximo_foco: '' })}><Icon name="spark" />Escrever</button>}</div>
          <p className="prose" style={{ whiteSpace: 'pre-line' }}>{rel?.destaques || <span className="sub">{souCliente ? 'A equipe CFLOW escreve os destaques no fim do mês.' : 'O que deu certo, conquistas e aprendizados.'}</span>}</p>
        </section>
        <section className="card pad box">
          <span className="lbl">Próximo foco</span>
          <p className="prose" style={{ whiteSpace: 'pre-line' }}>{rel?.proximo_foco || <span className="sub">{souCliente ? 'A equipe CFLOW conta aqui o foco do próximo mês.' : 'O que vamos priorizar no próximo mês.'}</span>}</p>
        </section>
      </div>

      {!souCliente && <section className="card pad box">
        <div className="sec-head"><div><span className="lbl">Pronto para o WhatsApp</span><h3>Mensagem do relatório</h3></div></div>
        <textarea readOnly value={texto} rows={12} onFocus={(e) => e.target.select()} className="txt-area" />
        <div className="actions" style={{ justifyContent: 'flex-start' }}>
          <button className="btn sm" onClick={copiar}><Icon name="check" />Copiar</button>
          <a className="btn sm pri" href={linkWhats(c.whatsapp, texto)} target="_blank" rel="noreferrer" onClick={marcarEnviado} style={{ textDecoration: 'none' }}><Icon name="msg" />Abrir no WhatsApp{c.whatsapp ? '' : ' (escolher contato)'}</a>
        </div>
        {!c.whatsapp && <p className="note">Dica: cadastre o WhatsApp do cliente em Configurações para abrir a conversa direto.</p>}
      </section>}

      {edit && <EditarTextos c={c} mes={mes} rel={edit} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
    </>
  )
}

function EditarTextos({ c, mes, rel, onClose, onSalvo }) {
  const [d, setD] = useState({ destaques: rel.destaques || '', proximo_foco: rel.proximo_foco || '' })
  const toast = useToast()
  const salvar = async (e) => {
    e.preventDefault()
    try { await api.salvarRelatorio(c.id, mes, { ...d, enviado_em: rel.enviado_em || null }); toast('Relatório salvo'); onSalvo() } catch (er) { toast(er.message) }
  }
  return (
    <Modal titulo="Textos do relatório" onClose={onClose} largura={640}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome} · {nomeMes(mes)}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Textos do relatório</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>Destaques do mês</span><textarea rows={6} value={d.destaques} onChange={(e) => setD({ ...d, destaques: e.target.value })} placeholder="Ex.: O carrossel de mitos foi o mais salvo do ano. Agenda de dezembro fechou na primeira semana." /></label>
        <label className="fld"><span>Próximo foco</span><textarea rows={5} value={d.proximo_foco} onChange={(e) => setD({ ...d, proximo_foco: e.target.value })} placeholder="Ex.: Série de Reels sobre a avaliação e campanha do pacote de verão." /></label>
        <div className="actions"><button className="btn pri"><Icon name="check" />Salvar</button></div>
      </form>
    </Modal>
  )
}

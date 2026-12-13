import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'
import { FORMATOS } from '../lib/constants.js'

const campo = { background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', width: '100%' }
const LIMITE_MIN = 4 // depois disso, um relatório parado em "gerando" é dado como falho
const parado = (b) => b.status === 'gerando' && Date.now() - new Date(b.criado_em).getTime() > LIMITE_MIN * 60_000
const quando = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// agente de IA que faz o benchmarking do cliente a partir do nicho, da base da marca e dos concorrentes cadastrados (só a equipe vê)
export default function Benchmarking({ c }) {
  const dados = useCarregar(async () => {
    const [lista, refs] = await Promise.all([api.benchmarks(c.id), api.referencias(c.id).catch(() => [])])
    return { lista, refs }
  }, [c.id], 'benchmarking')
  const [aberto, setAberto] = useState(null)
  const lista = dados.data?.lista || []
  const gerando = lista.some((b) => b.status === 'gerando' && !parado(b))

  // enquanto o agente trabalha, confere a cada 6 segundos
  useEffect(() => {
    if (!gerando) return
    const h = setInterval(dados.recarregar, 6000)
    return () => clearInterval(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gerando])

  if (dados.carregando && !dados.data) return <Carregando />
  if (dados.erro) return <Carregando erro={/benchmarks/.test(dados.erro) ? 'falta rodar a atualização do banco (008_benchmarking.sql) no Supabase' : dados.erro} />
  const conc = dados.data.refs.filter((r) => r.tipo === 'concorrente')
  const atual = lista.find((b) => b.id === aberto) || lista.find((b) => b.status === 'pronto') || lista[0]

  return (
    <>
      <div className="sec-head"><div><span className="lbl">Benchmarking</span><h3 style={{ fontSize: 20 }}>Benchmarking de {c.nome}</h3>
        <p className="sub">O agente de IA estuda o mercado de {c.nicho || 'nicho não informado'}: concorrentes, posicionamento, conteúdo, ofertas e oportunidades. Só a equipe CFLOW vê esta aba.</p></div></div>
      <div className="cols">
        <Rodar c={c} conc={conc} gerando={gerando} onIniciado={(id) => { setAberto(id); dados.recarregar() }} />
        <Historico lista={lista} atual={atual} onAbrir={setAberto} onMudou={dados.recarregar} />
      </div>
      {atual && <Relatorio c={c} b={atual} conc={conc} onMudou={dados.recarregar} />}
    </>
  )
}

function Rodar({ c, conc, gerando, onIniciado }) {
  const [foco, setFoco] = useState('')
  const [web, setWeb] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()
  const rodar = async (e) => {
    e.preventDefault(); setOcupado(true)
    try { const r = await api.gerarBenchmark(c.id, { foco, com_web: web }); setFoco(''); toast('O agente começou. Leva de 1 a 3 minutos.'); onIniciado(r.id) } catch (er) { toast(er.message) }
    setOcupado(false)
  }
  return (
    <section className="card pad box">
      <h3>Rodar o agente</h3>
      <p className="sub">Ele usa o nicho, a Base da marca, os perfis e os concorrentes cadastrados em <Link to={`/c/${c.id}/referencias`} style={{ color: 'var(--primary)' }}>Referências</Link>.</p>
      <div className="kpi" style={{ gap: 6 }}>
        <span>Concorrentes cadastrados: <b style={{ fontSize: 15 }}>{conc.length}</b></span>
        {conc.length ? <span>{conc.map((r) => r.nome).join(' · ')}</span>
          : <span>Nenhum ainda. O agente procura concorrentes do mesmo nicho e sugere quais cadastrar.</span>}
      </div>
      <form className="box" onSubmit={rodar}>
        <label className="fld"><span>Foco desta análise (opcional)</span>
          <textarea value={foco} onChange={(e) => setFoco(e.target.value)} placeholder="Ex.: comparar ofertas de fim de ano; ver como os concorrentes falam de preço; só concorrentes de Nova Friburgo." /></label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
          <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} />
          <span>Pesquisar na internet (site, Google, Instagram e Biblioteca de Anúncios dos concorrentes). Mais completo e um pouco mais demorado.</span>
        </label>
        <div className="actions"><button className="btn pri" disabled={ocupado || gerando}><Icon name="spark" />{gerando ? 'O agente está trabalhando…' : ocupado ? 'Iniciando…' : 'Rodar benchmarking'}</button></div>
      </form>
    </section>
  )
}

function Historico({ lista, atual, onAbrir, onMudou }) {
  const toast = useToast()
  const excluir = async (b) => {
    if (!window.confirm('Excluir este relatório?')) return
    try { await api.excluirBenchmark(b.id); toast('Relatório excluído'); onMudou() } catch (e) { toast(e.message) }
  }
  return (
    <section className="card pad box">
      <h3>Relatórios ({lista.length})</h3>
      {!lista.length && <p className="sub">Nenhum benchmarking ainda. Rode o agente ao lado.</p>}
      <div className="box" style={{ gap: 8, maxHeight: 320, overflow: 'auto' }}>{lista.map((b) => {
        const st = parado(b) ? ['Não terminou', 'var(--bad)'] : { gerando: ['Gerando…', 'var(--primary)'], pronto: ['Pronto', 'var(--good)'], erro: ['Deu erro', 'var(--bad)'] }[b.status]
        return (
          <div key={b.id} className="kpi" style={{ gap: 4, borderColor: atual?.id === b.id ? 'hsl(213 89% 81% / .45)' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
              <button className="btn sm ghost" style={{ padding: 0, textAlign: 'left' }} onClick={() => onAbrir(b.id)}>{quando(b.criado_em)}{b.com_web ? ' · com internet' : ''}</button>
              <span style={{ color: st[1], fontSize: 12, fontWeight: 600 }}>{st[0]}</span>
            </div>
            {b.foco && <span>Foco: {b.foco}</span>}
            <button className="btn sm ghost" style={{ alignSelf: 'flex-start', color: 'var(--bad)', padding: 0 }} onClick={() => excluir(b)}>Excluir</button>
          </div>
        )
      })}</div>
    </section>
  )
}

function Lista({ itens }) {
  return itens?.length ? <ul className="prose" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>{itens.map((x, i) => <li key={i}>{x}</li>)}</ul> : null
}

function Relatorio({ c, b, conc, onMudou }) {
  const toast = useToast()
  const [feitos, setFeitos] = useState({})
  if (b.status === 'gerando' && !parado(b)) return <section className="card pad box"><h3>O agente está trabalhando…</h3><p className="sub">Ele está pesquisando e montando o relatório. Pode sair desta tela: o resultado fica salvo aqui quando terminar.</p></section>
  if (b.status !== 'pronto') return <section className="card pad box"><h3>Este benchmarking não terminou</h3><p className="err">{b.erro || 'A pesquisa passou do tempo limite. Tente de novo com um foco mais específico ou sem a busca na internet.'}</p></section>
  const r = b.relatorio || {}
  const marcar = (k) => setFeitos((f) => ({ ...f, [k]: true }))
  const acao = async (k, fn, msg) => { try { await fn(); marcar(k); toast(msg); onMudou() } catch (e) { toast(e.message) } }
  const jaCadastrado = (nome) => conc.some((x) => x.nome.trim().toLowerCase() === nome.trim().toLowerCase())
  const tipoPost = (f = '') => FORMATOS.find((x) => f.toLowerCase().includes(x.toLowerCase())) || (/v[ií]deo|reel/i.test(f) ? 'Reels' : 'Carrossel')

  return (
    <>
      <section className="card pad box">
        <span className="lbl">Resumo · {quando(b.criado_em)}</span>
        <p className="prose" style={{ whiteSpace: 'pre-line' }}>{r.resumo}</p>
      </section>

      {!!r.concorrentes?.length && <section className="card pad box">
        <h3>Concorrentes analisados ({r.concorrentes.length})</h3>
        <div className="cols">{r.concorrentes.map((x, i) => (
          <div key={i} className="kpi" style={{ gap: 8 }}>
            <b style={{ fontSize: 17 }}>{x.nome}</b>
            {x.instagram && <span>{x.instagram}</span>}
            {[['Posicionamento', x.posicionamento], ['Conteúdo', x.conteudo], ['Ofertas', x.ofertas]].filter(([, v]) => v).map(([k, v]) => <div key={k}><span className="lbl">{k}</span><p className="prose" style={{ fontSize: 14 }}>{v}</p></div>)}
            {!!x.pontos_fortes?.length && <div><span className="lbl">Pontos fortes</span><Lista itens={x.pontos_fortes} /></div>}
            {!!x.pontos_fracos?.length && <div><span className="lbl">Pontos fracos</span><Lista itens={x.pontos_fracos} /></div>}
            {x.o_que_aprender && <p className="note">💡 {x.o_que_aprender}</p>}
          </div>
        ))}</div>
      </section>}

      {!!r.comparativo?.length && <section className="card pad box">
        <h3>{c.nome} × concorrentes</h3>
        <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead><tr>{['Critério', c.nome, 'Concorrentes'].map((h) => <th key={h} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid var(--border)', color: 'var(--muted)', fontWeight: 600 }}>{h}</th>)}</tr></thead>
          <tbody>{r.comparativo.map((x, i) => <tr key={i}>{[x.criterio, x.cliente, x.concorrentes].map((v, j) => <td key={j} style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-soft)', verticalAlign: 'top', fontWeight: j ? 400 : 600 }}>{v}</td>)}</tr>)}</tbody>
        </table></div>
      </section>}

      <div className="cols">
        {!!r.padroes_do_nicho?.length && <section className="card pad box"><h3>O que todo mundo faz no nicho</h3><p className="note">Fazer igual não diferencia.</p><Lista itens={r.padroes_do_nicho} /></section>}
        {!!r.oportunidades?.length && <section className="card pad box"><h3>Oportunidades para {c.nome}</h3>
          {r.oportunidades.map((o, i) => <div key={i} className="kpi" style={{ gap: 4 }}><b style={{ fontSize: 15 }}>{o.titulo}</b><span>{o.por_que}</span><p className="prose" style={{ fontSize: 14 }}>👉 {o.como_aplicar}</p></div>)}
        </section>}
      </div>

      <div className="cols">
        {!!r.ideias_conteudo?.length && <section className="card pad box"><h3>Ideias de conteúdo</h3>
          {r.ideias_conteudo.map((x, i) => (
            <div key={i} className="kpi" style={{ gap: 4 }}>
              <b style={{ fontSize: 15 }}>{x.titulo}</b><span>{x.formato}{x.gancho ? ` · Gancho: “${x.gancho}”` : ''}</span>
              <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} disabled={feitos['c' + i]}
                onClick={() => acao('c' + i, () => api.criarPost(c.id, { titulo: x.titulo, tipo: tipoPost(x.formato), etapa: 'ideia', data: null, legenda: x.gancho ? `Gancho: ${x.gancho}` : '' }), 'Ideia guardada na produção')}>
                <Icon name="plus" />{feitos['c' + i] ? 'Guardada' : 'Guardar como ideia'}</button>
            </div>
          ))}
        </section>}
        {!!r.ideias_anuncio?.length && <section className="card pad box"><h3>Ideias de anúncio</h3>
          {r.ideias_anuncio.map((x, i) => (
            <div key={i} className="kpi" style={{ gap: 4 }}>
              <span className="lbl">Ângulo: {x.angulo}</span><b style={{ fontSize: 15 }}>“{x.gancho}”</b><span>{x.por_que}</span>
              <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} disabled={feitos['a' + i]}
                onClick={() => acao('a' + i, () => api.salvarCriativo(c.id, { nome: `Benchmarking: ${x.angulo}`.slice(0, 80), etapa: 'ideia', copy: x.gancho, briefing: `Ângulo: ${x.angulo}\n${x.por_que}`, formatos: [] }), 'Ideia criada na esteira de criativos')}>
                <Icon name="spark" />{feitos['a' + i] ? 'Na esteira' : 'Mandar para a esteira'}</button>
            </div>
          ))}
        </section>}
      </div>

      {!!r.concorrentes_sugeridos?.length && <section className="card pad box"><h3>Concorrentes que valem cadastrar</h3>
        <div className="cols">{r.concorrentes_sugeridos.map((x, i) => {
          const ja = feitos['s' + i] || jaCadastrado(x.nome)
          return (
            <div key={i} className="kpi" style={{ gap: 4 }}>
              <b style={{ fontSize: 15 }}>{x.nome}</b>{x.instagram && <span>{x.instagram}</span>}<span>{x.motivo}</span>
              <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} disabled={ja}
                onClick={() => acao('s' + i, () => api.salvarReferencia(c.id, { tipo: 'concorrente', nome: x.nome, instagram: x.instagram || '', observacoes: x.motivo || '', link: '', no_ar_desde: null }), 'Concorrente cadastrado em Referências')}>
                <Icon name="plus" />{ja ? 'Já cadastrado' : 'Cadastrar concorrente'}</button>
            </div>
          )
        })}</div>
      </section>}

      {(!!r.alertas?.length || !!r.fontes?.length) && <div className="cols">
        {!!r.alertas?.length && <section className="card pad box"><h3>Atenção</h3><p className="note">Confira estes pontos antes de usar o relatório.</p><Lista itens={r.alertas} /></section>}
        {!!r.fontes?.length && <section className="card pad box"><h3>Fontes</h3>
          <ul className="prose" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14 }}>
            {r.fontes.filter((f) => /^https?:\/\//.test(f.url)).map((f, i) => <li key={i}><a href={f.url} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>{f.titulo || f.url}</a></li>)}
          </ul>
        </section>}
      </div>}
    </>
  )
}

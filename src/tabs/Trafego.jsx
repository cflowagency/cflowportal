import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'
import { iso, somarDias, segundaDe, fmtData } from '../lib/constants.js'

// botões da Meta em português
export const BOTOES = {
  LEARN_MORE: 'Saiba mais', WHATSAPP_MESSAGE: 'Enviar mensagem (WhatsApp)', MESSAGE_PAGE: 'Enviar mensagem', BOOK_TRAVEL: 'Reservar', BOOK_NOW: 'Reservar agora',
  SIGN_UP: 'Cadastre-se', APPLY_NOW: 'Candidate-se', SEE_DETAILS: 'Ver detalhes', VIEW_INSTAGRAM_PROFILE: 'Ver perfil do Instagram', SHOP_NOW: 'Comprar agora',
  CONTACT_US: 'Fale conosco', GET_QUOTE: 'Pedir orçamento', SUBSCRIBE: 'Assinar', DOWNLOAD: 'Baixar', CALL_NOW: 'Ligar agora', GET_OFFER: 'Ver oferta',
  INSTAGRAM_MESSAGE: 'Enviar mensagem (Direct)', NO_BUTTON: 'Sem botão',
}
const STATUS = { ACTIVE: 'No ar', PAUSED: 'Pausado', ADSET_PAUSED: 'Conjunto pausado', CAMPAIGN_PAUSED: 'Campanha pausada', DISAPPROVED: 'Reprovado', PENDING_REVIEW: 'Em análise', WITH_ISSUES: 'Com problema', ARCHIVED: 'Arquivado', DELETED: 'Excluído' }
const brl = (v) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v >= 1000 ? 0 : 2 }))
const int = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString('pt-BR'))
const pct = (v, casas = 1) => (v == null || !isFinite(v) ? '—' : (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas }) + '%')
const div = (a, b) => (b ? a / b : null)

const PERIODOS = [['7', '7 dias'], ['15', '15 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['passado', 'Mês passado'], ['90', '90 dias']]
function intervalo(p) {
  const hoje = new Date()
  if (p === 'mes') return [new Date(hoje.getFullYear(), hoje.getMonth(), 1), hoje]
  if (p === 'passado') return [new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1), new Date(hoje.getFullYear(), hoje.getMonth(), 0)]
  return [somarDias(hoje, -(+p) + 1), hoje]
}

// soma as linhas de anúncios por dia
function somar(rows) {
  const t = { investido: 0, impressoes: 0, alcance: 0, cliques: 0, leads: 0, conversas: 0, video3s: 0, thruplays: 0 }
  rows.forEach((r) => Object.keys(t).forEach((k) => { t[k] += Number(r[k]) || 0 }))
  t.contatos = t.leads + t.conversas
  t.cpl = div(t.investido, t.contatos); t.ctr = div(t.cliques, t.impressoes); t.cpm = div(t.investido * 1000, t.impressoes)
  t.hook = div(t.video3s, t.impressoes); t.hold = div(t.thruplays, t.video3s); t.cpc = div(t.investido, t.cliques)
  return t
}
const agrupar = (rows, chave) => {
  const m = new Map(); rows.forEach((r) => { const k = r[chave]; if (!m.has(k)) m.set(k, []); m.get(k).push(r) }); return m
}

export default function Trafego({ c, souCliente, recarregar }) {
  const [per, setPer] = useState('30')
  const [camp, setCamp] = useState('')
  const [sincronizando, setSinc] = useState(false)
  const toast = useToast()
  const nav = useNavigate()
  const [de, ate] = intervalo(per)
  const dias = Math.round((ate - de) / 864e5) + 1
  const antesDe = somarDias(de, -dias), antesAte = somarDias(de, -1)
  const dados = useCarregar(async () => {
    const [rows, anuncios, resultados] = await Promise.all([api.trafego(c.id, iso(antesDe), iso(ate)), api.anuncios(c.id), api.resultados(c.id)])
    return { rows, anuncios, resultados }
  }, [c.id, per], 'trafego')

  const sincronizar = async () => {
    setSinc(true)
    try { await api.sincronizarMeta(c.id, 90); toast('Dados da Meta atualizados'); dados.recarregar(); recarregar() } catch (e) { toast(e.message) }
    setSinc(false)
  }

  if (!c.meta_conta_id) return <Conectar c={c} souCliente={souCliente} onSalvo={recarregar} />
  if (dados.carregando && !dados.data) return <Carregando />
  if (dados.erro) return <Carregando erro={/anuncios/.test(dados.erro) ? 'falta rodar a atualização do banco (005_trafego_e_ia.sql) no Supabase' : dados.erro} />
  const { rows: todas, anuncios, resultados } = dados.data
  const campanhas = [...new Set(todas.map((r) => r.campanha))].sort()
  const filtro = (r) => !camp || r.campanha === camp
  const agora = todas.filter((r) => r.data >= iso(de) && r.data <= iso(ate) && filtro(r))
  const antes = todas.filter((r) => r.data >= iso(antesDe) && r.data <= iso(antesAte) && filtro(r))
  const T = somar(agora), A = somar(antes)
  const adInfo = Object.fromEntries(anuncios.map((a) => [a.ad_id, a]))

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Tráfego pago · Meta Ads</span><h3 style={{ fontSize: 20 }}>Do clique à venda</h3>
          <p className="sub">{fmtData(iso(de))} a {fmtData(iso(ate))} · comparado aos {dias} dias anteriores{c.meta_sync_em ? ` · Meta atualizada ${new Date(c.meta_sync_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</p></div>
        {!souCliente && <button className="btn sm" disabled={sincronizando} onClick={sincronizar}><Icon name="upload" />{sincronizando ? 'Buscando na Meta…' : 'Atualizar dados da Meta'}</button>}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="tabs">{PERIODOS.map(([k, l]) => <button key={k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}</div>
        {campanhas.length > 1 && <select aria-label="Campanha" value={camp} onChange={(e) => setCamp(e.target.value)} style={{ background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px', maxWidth: 320 }}>
          <option value="">Todas as campanhas</option>{campanhas.map((x) => <option key={x}>{x}</option>)}</select>}
      </div>
      {!todas.length ? <section className="card pad"><div className="empty"><div className="ic"><Icon name="chart" /></div><b>Ainda sem dados da Meta</b>
        <p className="sub">{souCliente ? 'A equipe CFLOW ainda não trouxe os números dos anúncios.' : 'Clique em "Atualizar dados da Meta" para trazer os últimos 90 dias.'}</p></div></section> : <>
        <Saldo c={c} rows={todas} />
        <div className="kpis">
          <Kpi rotulo="Investido" v={brl(T.investido)} a={T.investido} b={A.investido} extra={`${brl(T.investido / dias)}/dia`} neutro />
          <Kpi rotulo="Contatos" v={int(T.contatos)} a={T.contatos} b={A.contatos} extra={`${int(T.leads)} formulários · ${int(T.conversas)} conversas`} />
          <Kpi rotulo="Custo por contato" v={brl(T.cpl)} a={T.cpl} b={A.cpl} inverso />
          <Kpi rotulo="CTR (cliques no link)" v={pct(T.ctr, 2)} a={T.ctr} b={A.ctr} extra="ideal acima de 1%" />
          <Kpi rotulo="CPM" v={brl(T.cpm)} a={T.cpm} b={A.cpm} inverso />
          <Kpi rotulo="Hook rate" v={pct(T.hook)} a={T.hook} b={A.hook} extra="viu 3 s ÷ exibições · meta 30%+" />
          <Kpi rotulo="Retenção" v={pct(T.hold)} a={T.hold} b={A.hold} extra="assistiu 15 s ÷ viu 3 s" />
        </div>
        <Alertas rows={agora} T={T} A={A} c={c} />
        <Funil T={T} de={de} ate={ate} resultados={resultados} />
        <Grafico rows={agora} de={de} dias={dias} />
        <Campanhas rows={agora} T={T} />
        <Ranking rows={agora} adInfo={adInfo} T={T} souCliente={souCliente}
          onIdeia={async (ad) => { try { await api.salvarCriativo(c.id, { nome: `Variação de ${ad.nome}`, etapa: 'ideia', campanha: ad.campanha, briefing: `Criativo que está performando: ${ad.nome}. Custo por contato ${brl(ad.cpl)}, ${int(ad.contatos)} contatos.\n\nTexto do anúncio:\n${adInfo[ad.ad_id]?.texto || '—'}`, formatos: [], copy: '' }); toast('Ideia criada na esteira de criativos') } catch (e) { toast(e.message) } }}
          onVariacoes={(ad) => nav(`/c/${c.id}/textos?base=${encodeURIComponent(ad.ad_id)}`)} />
        {!souCliente && <Resultados c={c} rows={todas.filter(filtro)} resultados={resultados} onSalvo={dados.recarregar} />}
      </>}
    </>
  )
}

function Conectar({ c, souCliente, onSalvo }) {
  const [id, setId] = useState('')
  const toast = useToast()
  const salvar = async (e) => {
    e.preventDefault()
    const n = id.replace(/\D/g, ''); if (!n) return
    try { await api.editarCliente(c.id, { meta_conta_id: n }); toast('Conta de anúncios ligada'); onSalvo() } catch (er) { toast(/meta_conta_id/.test(er.message) ? 'Falta rodar a atualização do banco (005_trafego_e_ia.sql) no Supabase' : er.message) }
  }
  return (
    <section className="card pad box">
      <span className="lbl">Tráfego pago · Meta Ads</span>
      <h3>{souCliente ? 'Os números dos seus anúncios vão aparecer aqui' : 'Ligue a conta de anúncios deste cliente'}</h3>
      {souCliente ? <p className="sub">A equipe CFLOW ainda não ligou a conta de anúncios.</p> : <>
        <p className="sub">No Gerenciador de Anúncios do cliente, copie o número da conta (aparece como act_123456789 ou só os números). A conta precisa estar compartilhada com o Business Manager da CFLOW.</p>
        <form onSubmit={salvar} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input aria-label="Número da conta de anúncios" value={id} onChange={(e) => setId(e.target.value)} placeholder="act_123456789" style={{ flex: 1, minWidth: 200, background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px' }} />
          <button className="btn pri">Ligar conta</button>
        </form>
      </>}
    </section>
  )
}

function Kpi({ rotulo, v, a, b, extra, inverso, neutro }) {
  const d = a != null && b ? (a - b) / b : null
  const bom = d == null || neutro ? null : inverso ? d < 0 : d > 0
  return (
    <div className="kpi">
      <span>{rotulo}</span><b>{v}</b>
      {d != null && isFinite(d) && <span className="up" style={{ color: bom == null ? 'var(--muted)' : bom ? 'var(--good)' : 'var(--bad)' }}>{d >= 0 ? '↑' : '↓'} {Math.abs(Math.round(d * 100))}% vs antes</span>}
      {extra && <span style={{ fontSize: 12 }}>{extra}</span>}
    </div>
  )
}

function Saldo({ c, rows }) {
  const m = c.meta_conta || {}
  const ult7 = rows.filter((r) => r.data >= iso(somarDias(new Date(), -6)))
  const porDia = somar(ult7).investido / 7
  const prePago = m.saldo != null && m.saldo > 0 && porDia > 0
  const duraDias = prePago ? m.saldo / porDia : null
  return (
    <section className="card pad" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center', ...(duraDias != null && duraDias < 3 ? { borderColor: 'hsl(0 84% 66% / .5)' } : {}) }}>
      <div><span className="lbl">Conta de anúncios</span><div><b>{m.nome || 'act_' + c.meta_conta_id}</b></div>{m.pagamento && <span className="sub" style={{ fontSize: 13 }}>{m.pagamento}</span>}</div>
      <div><span className="lbl">Gasta por dia</span><div><b>~{brl(porDia)}</b></div><span className="sub" style={{ fontSize: 13 }}>média dos últimos 7 dias</span></div>
      {m.saldo != null && <div><span className="lbl">Saldo informado pela Meta</span><div><b>{brl(m.saldo)}</b></div>
        {duraDias != null && <span style={{ fontSize: 13, color: duraDias < 3 ? 'var(--bad)' : 'var(--muted)' }}>{duraDias < 3 ? '⚠ Recarregar: ' : ''}dura ~{Math.floor(duraDias)} dia(s)</span>}</div>}
    </section>
  )
}

function Alertas({ rows, T, A, c }) {
  const lista = []
  if (T.cpl && A.cpl) {
    const d = (T.cpl - A.cpl) / A.cpl
    if (Math.abs(d) >= 0.15) lista.push([d < 0 ? 'bom' : 'ruim', `Custo por contato ${d < 0 ? 'caiu' : 'subiu'} ${Math.abs(Math.round(d * 100))}% em relação ao período anterior (${brl(A.cpl)} → ${brl(T.cpl)}).`])
  }
  for (const [nome, rs] of agrupar(rows, 'campanha')) {
    const s = somar(rs)
    if (s.investido > Math.max(100, T.investido * 0.1) && s.contatos === 0 && s.cliques > 0) lista.push(['ruim', `"${nome}" investiu ${brl(s.investido)} e não gerou nenhum contato na Meta. Se o contato acontece fora (site, formulário externo), lance os resultados do CRM abaixo.`])
    else if (s.cpl && T.cpl && s.cpl > T.cpl * 2 && s.investido > T.investido * 0.05) lista.push(['ruim', `"${nome}" tem custo por contato de ${brl(s.cpl)}, ${(s.cpl / T.cpl).toFixed(1).replace('.', ',')}x a média da conta.`])
  }
  if (T.hook != null && T.hook < 0.2 && T.video3s > 0) lista.push(['ruim', `Hook rate de ${pct(T.hook)}: os primeiros 3 segundos dos vídeos estão segurando pouca gente (meta 30%+). Teste ganchos novos.`])
  if (T.ctr != null && T.ctr < 0.008) lista.push(['ruim', `CTR de ${pct(T.ctr, 2)}, abaixo de 1%: o anúncio chama pouco clique. Revise a oferta e o botão.`])
  const m = c.meta_conta || {}
  if (m.saldo > 0) {
    const porDia = somar(rows.filter((r) => r.data >= iso(somarDias(new Date(), -6)))).investido / 7
    if (porDia && m.saldo / porDia < 3) lista.push(['ruim', `O saldo da conta dura ~${Math.floor(m.saldo / porDia)} dia(s). Recarregue para os anúncios não pararem.`])
  }
  if (!lista.length) return null
  return (
    <section className="card pad box">
      <h3>Alertas</h3>
      <ul className="list">{lista.map(([t, txt], i) => <li key={i} style={{ color: t === 'bom' ? 'var(--good)' : undefined }}>{txt}</li>)}</ul>
    </section>
  )
}

function Funil({ T, de, ate, resultados }) {
  // resultados do CRM: semanas que começam dentro do período
  const sem = resultados.filter((r) => r.semana >= iso(segundaDe(de)) && r.semana <= iso(ate))
  const soma = (k) => (sem.some((r) => r[k] != null) ? sem.reduce((t, r) => t + (Number(r[k]) || 0), 0) : null)
  const crm = { leads: soma('leads_crm'), agend: soma('agendados'), comp: soma('compareceram'), vendas: soma('vendas'), valor: soma('valor_vendido') }
  const etapas = [
    ['Exibições', T.impressoes, `CPM ${brl(T.cpm)}`], ['Cliques no link', T.cliques, `CTR ${pct(T.ctr, 2)}`],
    ['Contatos na Meta', T.contatos, `${brl(T.cpl)} cada`],
    ['Leads no CRM', crm.leads], ['Agendados', crm.agend], ['Compareceram', crm.comp], ['Vendas', crm.vendas],
  ].map(([n, v, x], i, arr) => ({ n, v, x: x || (v ? `${brl(div(T.investido, v))} cada` : ''), passa: i < arr.length - 1 && v && arr[i + 1][1] != null ? arr[i + 1][1] / v : null }))
  const manuais = etapas.slice(3, 6).filter((e) => e.passa != null)
  const gargalo = manuais.length ? manuais.reduce((a, b) => (b.passa < a.passa ? b : a)).n : null
  const roas = crm.valor != null && T.investido ? crm.valor / T.investido : null
  return (
    <section className="card pad box">
      <div className="sec-head"><div><h3>Funil do clique à venda</h3>
        <p className="sub">As 3 primeiras etapas vêm da Meta. As outras vêm do CRM do cliente, lançadas por semana no fim desta página.</p></div>
        {roas != null && <div className="kpi" style={{ minWidth: 200 }}><span>Retorno (ROAS)</span><b>{roas.toFixed(1).replace('.', ',')}x</b><span>{brl(crm.valor)} vendidos · CAC {brl(div(T.investido, crm.vendas))}</span></div>}
      </div>
      <div className="bars">{etapas.map((e) => (
        <div key={e.n} className="bar-row" style={{ gridTemplateColumns: '150px 1fr 220px' }}>
          <span>{e.n}</span>
          <div className="track"><div className="fill" style={{ width: e.v ? Math.max(2, Math.sqrt(e.v / (etapas[0].v || 1)) * 100) + '%' : 0 }} /></div>
          <span className="val" style={{ color: e.n === gargalo ? 'var(--bad)' : undefined }}>{int(e.v)} {e.v != null && e.x ? '· ' + e.x : ''}{e.passa != null ? ` → ${pct(e.passa)}` : ''}{e.n === gargalo ? ' · GARGALO' : ''}</span>
        </div>
      ))}</div>
      <p className="note">Barras em escala de raiz quadrada, para as etapas pequenas aparecerem.</p>
    </section>
  )
}

function Grafico({ rows, de, dias }) {
  const porDia = agrupar(rows, 'data')
  const serie = Array.from({ length: dias }, (_, i) => { const d = iso(somarDias(de, i)); const s = somar(porDia.get(d) || []); return { d, inv: s.investido, ct: s.contatos } })
  const maxI = Math.max(1, ...serie.map((s) => s.inv)), maxC = Math.max(1, ...serie.map((s) => s.ct))
  const W = 760, H = 160, bw = W / serie.length
  const linha = serie.map((s, i) => `${i * bw + bw / 2},${H - (s.ct / maxC) * (H - 10)}`).join(' ')
  return (
    <section className="card pad box">
      <div className="sec-head"><h3>Investimento por dia</h3>
        <div className="legend"><span className="chip" style={{ background: 'hsl(213 89% 81% / .25)' }}>Investido (barras)</span><span className="chip" style={{ color: 'var(--good)' }}>— Contatos (linha)</span></div></div>
      <svg viewBox={`0 0 ${W} ${H + 18}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Investimento e contatos por dia">
        {serie.map((s, i) => <rect key={s.d} x={i * bw + 1} y={H - (s.inv / maxI) * (H - 10)} width={Math.max(1, bw - 2)} height={(s.inv / maxI) * (H - 10)} rx="2" fill="hsl(213 89% 81% / .35)"><title>{fmtData(s.d)}: {brl(s.inv)} · {s.ct} contatos</title></rect>)}
        <polyline points={linha} fill="none" stroke="hsl(142 70% 55%)" strokeWidth="2" />
        {[0, Math.floor(serie.length / 2), serie.length - 1].map((i) => serie[i] && <text key={i} x={i * bw + bw / 2} y={H + 14} fontSize="11" fill="hsl(215 20% 65%)" textAnchor="middle">{fmtData(serie[i].d)}</text>)}
      </svg>
    </section>
  )
}

function Campanhas({ rows, T }) {
  const lista = [...agrupar(rows, 'campanha')].map(([nome, rs]) => ({ nome, ...somar(rs), anuncios: new Set(rs.map((r) => r.ad_id)).size })).sort((a, b) => b.investido - a.investido)
  return (
    <section className="card pad box">
      <h3>Campanhas</h3>
      <div className="tbl-wrap"><table>
        <thead><tr><th>Campanha</th><th>Investido</th><th>%</th><th>Contatos</th><th>Custo/contato</th><th>CTR</th><th>Hook</th><th>Anúncios</th></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.nome}><td><b>{x.nome}</b></td><td>{brl(x.investido)}</td><td>{pct(div(x.investido, T.investido), 0)}</td><td>{int(x.contatos)}</td><td>{brl(x.cpl)}</td><td>{pct(x.ctr, 2)}</td><td>{pct(x.hook)}</td><td>{x.anuncios}</td></tr>)}</tbody>
      </table></div>
    </section>
  )
}

const ORDENS = [['cpl', 'Menor custo por contato'], ['investido', 'Mais investimento'], ['contatos', 'Mais contatos'], ['hook', 'Maior hook rate'], ['ctr', 'Maior CTR']]
function Ranking({ rows, adInfo, T, souCliente, onIdeia, onVariacoes }) {
  const [ordem, setOrdem] = useState('cpl')
  const [minimo, setMinimo] = useState(3)
  const [aberto, setAberto] = useState(null)
  const sete = iso(somarDias(new Date(), -6))
  const lista = useMemo(() => [...agrupar(rows, 'ad_id')].map(([ad_id, rs]) => {
    const s = somar(rs), rec = somar(rs.filter((r) => r.data >= sete)), velho = somar(rs.filter((r) => r.data < sete))
    const cansaco = rec.cpl && velho.cpl && rec.contatos >= 2 && rec.cpl > velho.cpl * 1.5
    return { ad_id, nome: rs[rs.length - 1].ad_nome, campanha: rs[rs.length - 1].campanha, dias: new Set(rs.filter((r) => r.investido > 0).map((r) => r.data)).size, ...s, cansaco, cplRec: rec.cpl, cplVelho: velho.cpl }
  }).filter((a) => ordem === 'investido' || a.contatos >= minimo || ordem === 'hook' || ordem === 'ctr')
    .sort((a, b) => (ordem === 'cpl' ? (a.cpl ?? 1e9) - (b.cpl ?? 1e9) : (b[ordem] ?? -1) - (a[ordem] ?? -1))), [rows, ordem, minimo, sete])
  return (
    <section className="card pad box">
      <div className="sec-head"><div><h3>Ranking de criativos</h3><p className="sub">Os anúncios do período, do melhor para o pior no critério escolhido.</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select aria-label="Ordenar" value={ordem} onChange={(e) => setOrdem(e.target.value)} style={{ background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '7px 10px' }}>{ORDENS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {(ordem === 'cpl' || ordem === 'contatos') && <label className="sub" style={{ fontSize: 13 }}>mínimo de <input inputMode="numeric" value={minimo} onChange={(e) => setMinimo(+e.target.value.replace(/\D/g, '') || 0)} style={{ width: 44, textAlign: 'center', background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 8, padding: 4 }} /> contatos</label>}
        </div>
      </div>
      {!lista.length && <p className="sub">Nenhum anúncio com esse mínimo de contatos.</p>}
      <div className="box" style={{ gap: 10 }}>{lista.slice(0, 30).map((a, i) => {
        const info = adInfo[a.ad_id] || {}
        const bom = a.cpl && T.cpl && a.cpl <= T.cpl * 0.8
        return (
          <div key={a.ad_id} className="kpi" style={{ gap: 8 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              {info.imagem ? <img src={info.imagem} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, flex: 'none' }} /> : <div className="avatar" style={{ width: 56, height: 56, flex: 'none' }}>{i + 1}</div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 15 }}>{i + 1}. {a.nome}</b>
                <div className="chips" style={{ marginTop: 4 }}>
                  <span className="chip">{a.campanha}</span>
                  {info.status && <span className={`chip ${info.status === 'ACTIVE' ? 'st-aprovado' : ''}`}>{STATUS[info.status] || info.status}</span>}
                  {bom && <span className="chip st-agendado">Custo 20% abaixo da média</span>}
                  {a.cansaco && <span className="chip st-ajuste" title={`Últimos 7 dias ${brl(a.cplRec)} · antes ${brl(a.cplVelho)}`}>Sinal de cansaço</span>}
                </div>
              </div>
            </div>
            <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))', gap: 8 }}>
              {[['Custo/contato', brl(a.cpl)], ['Contatos', int(a.contatos)], ['Investido', brl(a.investido)], ['CTR', pct(a.ctr, 2)], ['Hook', pct(a.hook)], ['Retenção', pct(a.hold)], ['Dias no ar', a.dias]].map(([k, v]) => (
                <div key={k}><span style={{ fontSize: 12 }}>{k}</span><div><b style={{ fontSize: 16 }}>{v}</b></div></div>
              ))}
            </div>
            {a.cansaco && <span style={{ fontSize: 12 }}>Custo por contato nos últimos 7 dias {brl(a.cplRec)} contra {brl(a.cplVelho)} antes.</span>}
            {aberto === a.ad_id && <div className="caption" style={{ fontSize: 13 }}>{info.texto || 'Sem texto salvo.'}{info.botao ? `\n\nBotão: ${BOTOES[info.botao] || info.botao}` : ''}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn sm ghost" onClick={() => setAberto(aberto === a.ad_id ? null : a.ad_id)}>{aberto === a.ad_id ? 'Esconder texto' : 'Texto do anúncio'}</button>
              {info.link && <a className="btn sm ghost" style={{ textDecoration: 'none' }} href={info.link} target="_blank" rel="noreferrer">Ver anúncio ↗</a>}
              {!souCliente && <button className="btn sm ghost" onClick={() => onIdeia(a)}><Icon name="spark" />Virar ideia de criativo</button>}
              {!souCliente && <button className="btn sm ghost" onClick={() => onVariacoes(a)}>Gerar variações de texto</button>}
            </div>
          </div>
        )
      })}</div>
    </section>
  )
}

// lançamento semanal do CRM + safra: quanto o investimento de cada semana virou
function Resultados({ c, rows, resultados, onSalvo }) {
  const toast = useToast()
  const semanas = Array.from({ length: 8 }, (_, i) => iso(somarDias(segundaDe(new Date()), -7 * i)))
  const porSemana = (s) => somar(rows.filter((r) => r.data >= s && r.data <= iso(somarDias(new Date(s + 'T12:00'), 6))))
  const campos = [['leads_crm', 'Leads no CRM'], ['agendados', 'Agendados'], ['compareceram', 'Compareceram'], ['vendas', 'Vendas'], ['valor_vendido', 'Valor vendido (R$)']]
  const salvar = async (semana, k, v) => {
    const atual = resultados.find((r) => r.semana === semana) || {}
    const n = v.trim() === '' ? null : Number(v.replace(/\./g, '').replace(',', '.'))
    if ((atual[k] ?? null) === n) return
    try { await api.salvarResultado(c.id, semana, { ...Object.fromEntries(campos.map(([x]) => [x, atual[x] ?? null])), [k]: n }); onSalvo() } catch (e) { toast(e.message) }
  }
  return (
    <section className="card pad box">
      <h3>Resultados do CRM por semana (safra)</h3>
      <p className="sub">Lance o que aconteceu com os leads de cada semana: quantos chegaram ao CRM, agendaram, compareceram e compraram. Isso fecha o funil até a venda e calcula o retorno.</p>
      <div className="tbl-wrap"><table className="semana">
        <thead><tr><th>Semana</th><th>Investido</th><th>Contatos Meta</th>{campos.map(([, l]) => <th key={l}>{l}</th>)}<th>ROAS</th></tr></thead>
        <tbody>{semanas.map((s) => {
          const r = resultados.find((x) => x.semana === s) || {}, t = porSemana(s)
          return (
            <tr key={s}><td>{fmtData(s)}</td><td>{brl(t.investido)}</td><td>{int(t.contatos)}</td>
              {campos.map(([k]) => <td key={k}><input aria-label={`${k} ${s}`} defaultValue={r[k] ?? ''} inputMode="decimal" style={{ width: k === 'valor_vendido' ? 90 : 60 }} onBlur={(e) => salvar(s, k, e.target.value)} /></td>)}
              <td>{r.valor_vendido && t.investido ? (r.valor_vendido / t.investido).toFixed(1).replace('.', ',') + 'x' : '—'}</td></tr>
          )
        })}</tbody>
      </table></div>
    </section>
  )
}

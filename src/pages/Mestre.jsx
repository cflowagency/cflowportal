import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando } from '../lib/ui.jsx'
import { resumoMes, reais as reaisCentavos } from './Financeiro.jsx'
import { ETAPAS_CR } from '../tabs/Criativos.jsx'
import Lembretes from '../components/Lembretes.jsx'
import { paradosDoCliente, onboardingInfo, saudeCliente, upsellCliente, proximasDatas, temPostDaData, AVISO_DIAS, mesAnterior, corNota, nomeMes } from '../lib/crescimento.js'
import { grad, iniciais, baseInfo, fmtData, iso, segundaDe, somarDias, naGrade, ORDEM, ETAPAS, MESES } from '../lib/constants.js'

const reais = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0)

// painel do login mestre da CFLOW: números e pendências de todos os clientes
export default function Mestre() {
  const agora = new Date()
  const hoje = iso(agora)
  const seg = segundaDe(agora)
  const dias = Array.from({ length: 7 }, (_, i) => iso(somarDias(seg, i)))
  const mes = hoje.slice(0, 7)
  const de30 = iso(somarDias(agora, -29))

  const { data, erro, carregando } = useCarregar(async () => {
    const [clientes, posts, pend, bases, contas, stories, criativos, trafego, fin] = await Promise.all([
      api.clientes(), api.todosPosts(), api.todasPendencias(), api.todasBases(),
      api.todasContas().catch(() => []), api.todosStories(dias[0], dias[6]).catch(() => []),
      api.todosCriativos().catch(() => []), api.trafegoGeral(de30, hoje).catch(() => []),
      api.lancamentos().catch(() => null),
    ])
    const [nps, onb, comFotos, comAcesso, metas, contratos, datasCli, ideias] = await Promise.all([
      api.todosNps().catch(() => []), api.todoOnboarding().catch(() => []), api.clientesComFotos().catch(() => []),
      api.clientesComAcesso().catch(() => []), api.todasMetas().catch(() => []), api.contratos().catch(() => []),
      api.todasDatasCliente().catch(() => []), api.todasIdeias().catch(() => []),
    ])
    return { clientes, posts, pend, bases, contas, stories, criativos, trafego, lanc: fin, nps, onb, comFotos, comAcesso, metas, contratos, datasCli, ideias }
  }, [hoje], 'mestre')
  const [filtro, setFiltro] = useState('')
  const [tudo, setTudo] = useState(false)

  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const { clientes, posts, pend, bases, contas, stories, criativos, trafego, lanc, nps, onb, comFotos, comAcesso, metas, contratos, datasCli, ideias } = data
  const fin = lanc ? resumoMes(lanc, mes, hoje) : null
  const cli = (cid) => clientes.find((c) => c.id === cid)

  // números de cada cliente
  const linhas = [...clientes].sort((x, y) => (x.interno ? 1 : 0) - (y.interno ? 1 : 0) || x.nome.localeCompare(y.nome)).map((c) => {
    const ps = posts.filter((p) => p.cliente_id === c.id && p.data)
    const grade = ps.filter(naGrade)
    const cts = contas.filter((x) => x.cliente_id === c.id)
    const metaSemana = cts.reduce((t, x) => t + (x.meta_posts_semana || 0), 0)
    const noMes = grade.filter((p) => p.data.startsWith(mes))
    const storiesOk = cts.length ? dias.filter((d) => d <= hoje).reduce((t, d) => t + cts.filter((ct) => ct.meta_stories_dia > 0 &&
      (stories.find((s) => s.conta_id === ct.id && s.dia === d)?.qtd || 0) >= ct.meta_stories_dia).length, 0) : null
    const diasStories = dias.filter((d) => d <= hoje).length * cts.filter((ct) => ct.meta_stories_dia > 0).length
    const crs = criativos.filter((x) => x.cliente_id === c.id)
    const tr = trafego.filter((r) => r.cliente_id === c.id)
    const base = Object.fromEntries(bases.filter((b) => b.cliente_id === c.id).map((b) => [b.bloco, b.campos]))
    const bi = baseInfo(base)
    const parados = paradosDoCliente(c.id, posts, criativos)
    const notas = nps.filter((x) => x.cliente_id === c.id)
    const ob = onboardingInfo({ marcados: Object.fromEntries(onb.filter((o) => o.cliente_id === c.id).map((o) => [o.item, o.feito])), base, contas: cts, posts: ps,
      temFotos: comFotos.includes(c.id), temAcesso: comAcesso.includes(c.id), temMetas: metas.some((m) => m.cliente_id === c.id) })
    const pubMes = noMes.filter((p) => p.etapa === 'publicado').length
    const contatos30 = tr.reduce((t, r) => t + (r.leads || 0) + (r.conversas || 0), 0)
    const saude = saudeCliente({ c, parados, ajustes: ps.filter((p) => p.ajuste).length + crs.filter((x) => x.ajuste).length,
      atrasoPagamento: fin ? fin.atrasadas.filter((l) => l.cliente_id === c.id).length : 0, notas, publicados: pubMes, metaMes: metaSemana * 4,
      pendAtrasadasCflow: pend.filter((p) => p.cliente_id === c.id && !p.feito && p.com_quem === 'CFLOW' && p.prazo && p.prazo < hoje).length, onboarding: ob })
    const upsell = upsellCliente({ c, contrato: contratos.find((x) => x.cliente_id === c.id), notas, publicados: pubMes, metaMes: metaSemana * 4,
      temTrafego: tr.length > 0 || !!c.meta_conta_id, criativosNoAr: crs.filter((x) => x.etapa === 'no_ar').length, contatos30, contas: cts })
    return {
      c, bi, temContas: cts.length > 0, parados, notas, ob, saude, upsell,
      planejados: noMes.length,
      publicados: noMes.filter((p) => p.etapa === 'publicado').length,
      metaMes: metaSemana * 4,
      semana: grade.filter((p) => p.data >= dias[0] && p.data <= dias[6]).length,
      metaSemana, storiesOk, diasStories,
      esperando: ps.filter((p) => !p.ajuste && ['texto', 'arte'].includes(p.etapa)).length + crs.filter((x) => !x.ajuste && x.etapa === 'aprovacao').length,
      ajustes: ps.filter((p) => p.ajuste).length + crs.filter((x) => x.ajuste).length,
      pendencias: pend.filter((p) => p.cliente_id === c.id && !p.feito).length,
      criativos: crs.filter((x) => !['ideia', 'no_ar'].includes(x.etapa)).length,
      noAr: crs.filter((x) => x.etapa === 'no_ar').length,
      investido: tr.reduce((t, r) => t + (Number(r.investido) || 0), 0),
      contatos: tr.reduce((t, r) => t + (r.leads || 0) + (r.conversas || 0), 0),
    }
  })
  const soma = (k) => linhas.reduce((t, l) => t + (l[k] || 0), 0)
  const abertas = pend.filter((p) => !p.feito)
  const atrasadas = abertas.filter((p) => p.prazo && p.prazo < hoje)

  // pendências de toda a operação, da mais urgente para a menos
  const em3 = iso(somarDias(agora, 3))
  const itens = []
  const add = (o, quem, cid, titulo, detalhe, link, tag) => itens.push({ o, quem, c: cli(cid), titulo, detalhe, link, tag })
  posts.forEach((p) => {
    const lk = `/c/${p.cliente_id}/calendario?post=${p.id}`
    const d = p.data ? ` · ${fmtData(p.data)}` : ''
    if (p.ajuste) add(0, 'CFLOW', p.cliente_id, p.titulo, `Ajuste pedido pelo cliente no post${d}`, lk)
    else if (p.data && p.data < hoje && !['agendado', 'publicado'].includes(p.etapa)) add(1, ['texto', 'arte'].includes(p.etapa) ? 'Cliente' : 'CFLOW', p.cliente_id, p.titulo, `Post atrasado${d} · ${ETAPAS[p.etapa]}`, lk)
    else if (p.etapa === 'aprovado') add(2, 'CFLOW', p.cliente_id, p.titulo, `Aprovado, falta agendar${d}`, lk)
    else if (['texto', 'arte'].includes(p.etapa) && p.data && p.data <= em3) add(3, 'Cliente', p.cliente_id, p.titulo, `Sai em breve e ainda espera aprovação${d}`, lk)
  })
  criativos.forEach((x) => {
    const lk = `/c/${x.cliente_id}/criativos`
    if (x.ajuste) add(0, 'CFLOW', x.cliente_id, x.nome, 'Ajuste pedido pelo cliente no criativo', lk)
    else if (x.etapa === 'final') add(2, 'CFLOW', x.cliente_id, x.nome, 'Criativo aprovado, falta subir o anúncio', lk)
    else if (x.prazo && x.prazo < hoje && !['final', 'no_ar'].includes(x.etapa)) add(1, x.etapa === 'aprovacao' ? 'Cliente' : 'CFLOW', x.cliente_id, x.nome, `Criativo com prazo vencido (${fmtData(x.prazo)})`, lk)
  })
  abertas.forEach((p) => {
    const lk = `/c/${p.cliente_id}/pendencias`
    if (p.prazo && p.prazo < hoje) add(1, p.com_quem, p.cliente_id, p.texto, `Pendência atrasada · prazo ${fmtData(p.prazo)}`, lk)
    else if (p.prazo && p.prazo <= em3) add(3, p.com_quem, p.cliente_id, p.texto, `Pendência vence ${p.prazo === hoje ? 'hoje' : fmtData(p.prazo)}`, lk)
    else add(5, p.com_quem, p.cliente_id, p.texto, p.prazo ? `Pendência · prazo ${fmtData(p.prazo)}` : 'Pendência sem prazo', lk)
  })
  fin?.atrasadas.forEach((l) => add(1, 'Cliente', l.cliente_id, `Pagamento atrasado · ${reaisCentavos(l.valor)}`, `${l.descricao} · venceu ${fmtData(l.vencimento)}`, '/financeiro'))
  fin?.contasVencidas.forEach((l) => add(1, 'CFLOW', null, `Conta vencida · ${reaisCentavos(l.valor)}`, `${l.descricao} · venceu ${fmtData(l.vencimento)}`, '/financeiro'))
  linhas.forEach((l) => {
    if (l.temContas && l.semana < l.metaSemana) add(4, 'CFLOW', l.c.id, 'Frequência da semana abaixo da meta', `${l.semana} de ${l.metaSemana} posts planejados nesta semana`, `/c/${l.c.id}/frequencia`)
    if (!l.c.interno && !l.bi.pronta) add(6, 'CFLOW', l.c.id, 'Base da marca incompleta', `${l.bi.ok} de ${l.bi.total} blocos preenchidos`, `/c/${l.c.id}/base`)
  })
  linhas.forEach((l) => {
    const [ult, ant] = [...l.notas].sort((a, b) => b.mes.localeCompare(a.mes))
    if (ult && ult.mes >= mesAnterior(mes) && (ult.nota <= 6 || (ant && ant.nota - ult.nota >= 2)))
      add(0, 'CFLOW', l.c.id, `Satisfação ${ult.nota <= 6 ? 'baixa' : 'caiu'}: nota ${ult.nota}${ant ? ` (antes ${ant.nota})` : ''}`, ult.comentario ? `“${ult.comentario}”` : `Resposta de ${nomeMes(ult.mes).toLowerCase()}`, `/c/${l.c.id}/inicio`, 'Satisfação')
    if (l.c.interno) return
    proximasDatas(l.c, datasCli.filter((d) => d.cliente_id === l.c.id), AVISO_DIAS)
      .filter((d) => !temPostDaData([...posts, ...ideias].filter((p) => p.cliente_id === l.c.id), d))
      .forEach((d) => add(4, 'CFLOW', l.c.id, `Data chegando: ${d.titulo}`, `${fmtData(d.data)} · faltam ${d.faltam} dias e ainda não tem post`, `/c/${l.c.id}/datas`, 'Data'))
  })
  itens.sort((a, b) => a.o - b.o || (a.c?.nome || '').localeCompare(b.c?.nome || ''))
  const vis = itens.filter((i) => !filtro || i.quem === filtro)
  const COR = ['st-ajuste', 'st-ajuste', 'st-aprovado', 'st-texto', 'st-design', 'st-publicado', 'st-publicado']
  const URG = ['Ajuste', 'Atrasado', 'Fazer', 'Em breve', 'Frequência', 'Aberta', 'Base']

  // etapas dos posts do mês e dos criativos
  const postsMes = posts.filter((p) => p.data?.startsWith(mes) && naGrade(p))
  const porEtapa = ORDEM.map((e) => [ETAPAS[e], postsMes.filter((p) => p.etapa === e && !p.ajuste).length]).concat([['Ajuste pedido', postsMes.filter((p) => p.ajuste).length]])
  const porEtapaCr = ETAPAS_CR.map(([k, l]) => [l, criativos.filter((x) => x.etapa === k).length])
  const temTrafego = trafego.length > 0

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Só você vê esta página</span><h1 className="h1">Painel mestre</h1>
          <p className="sub">Números e pendências de toda a operação da CFLOW · {MESES[agora.getMonth()]} · semana de {fmtData(dias[0])} a {fmtData(dias[6])}</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn sm" to="/capacidade"><Icon name="users" />Capacidade da equipe</Link>
          <Link className="btn sm pri" to="/proposta"><Icon name="spark" />Gerar proposta</Link>
        </div>
      </div>

      <Link to="/financeiro" className="kpis" style={{ textDecoration: 'none', color: 'inherit' }} aria-label="Abrir o financeiro">
        {fin ? <>
          <div className="kpi"><span>Faturamento do mês</span><b>{reais(fin.faturamento)}</b><span>{reais(fin.recebido)} já recebido</span></div>
          <div className="kpi"><span>A receber no mês</span><b>{reais(fin.aReceber)}</b><span>abrir o financeiro</span></div>
          <div className="kpi"><span>Em atraso</span><b style={{ color: fin.atraso ? 'var(--bad)' : undefined }}>{reais(fin.atraso)}</b><span>{fin.atrasadas.length} {fin.atrasadas.length === 1 ? 'cobrança vencida' : 'cobranças vencidas'}</span></div>
          <div className="kpi"><span>Lucro do mês</span><b style={{ color: fin.lucro >= 0 ? 'var(--good)' : 'var(--bad)' }}>{reais(fin.lucro)}</b><span>{reais(fin.despesas)} em despesas</span></div>
        </> : <div className="kpi"><span>Financeiro</span><b style={{ fontSize: 16 }}>Falta preparar o banco</b><span>Abra para ver como</span></div>}
      </Link>

      <div className="kpis">
        <div className="kpi"><span>Clientes ativos</span><b>{clientes.filter((c) => !c.interno).length}</b><span>+ a CFLOW (nossa marca)</span></div>
        <div className="kpi"><span>Posts publicados no mês</span><b>{soma('publicados')}<small style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 500 }}>/{soma('metaMes') || '—'}</small></b>
          <div className="prog"><i style={{ width: pct(soma('publicados'), soma('metaMes')) + '%' }} /></div><span>{soma('planejados')} planejados no calendário</span></div>
        <div className="kpi"><span>Esperando o cliente aprovar</span><b style={{ color: soma('esperando') ? 'var(--warn)' : undefined }}>{soma('esperando')}</b><span>posts e criativos</span></div>
        <div className="kpi"><span>Ajustes pedidos</span><b style={{ color: soma('ajustes') ? 'var(--bad)' : undefined }}>{soma('ajustes')}</b><span>a equipe precisa corrigir</span></div>
        <div className="kpi"><span>Pendências abertas</span><b>{abertas.length}</b><span style={{ color: atrasadas.length ? 'var(--bad)' : undefined }}>{atrasadas.length} atrasadas</span></div>
        <div className="kpi"><span>Anúncios · últimos 30 dias</span><b>{temTrafego ? reais(soma('investido')) : '—'}</b><span>{temTrafego ? `${soma('contatos')} leads e conversas` : 'nenhum dado da Meta ainda'}</span></div>
      </div>

      <section className="card pad today">
        <div className="sec-head">
          <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Pendências de toda a operação</h2><p className="sub">Da mais urgente para a menos urgente, de todos os clientes.</p></div>
          <span className="pill">{vis.length} itens</span>
        </div>
        <div className="tabs" role="group" aria-label="Filtrar pendências">
          {[['', 'Tudo'], ['CFLOW', 'Com a CFLOW'], ['Cliente', 'Com o cliente']].map(([k, l]) => (
            <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{l} ({itens.filter((i) => !k || i.quem === k).length})</button>
          ))}
        </div>
        {vis.length ? (tudo ? vis : vis.slice(0, 12)).map((i, n) => (
          <div className="today-row" key={n}>
            <div style={{ ...grad(i.c?.cor), width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 14, flex: 'none', overflow: 'hidden' }}>
              {i.c?.logo_url ? <img src={i.c.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : iniciais(i.c?.nome)}</div>
            <div className="txt"><b>{i.titulo}</b><span>{i.c?.nome || 'CFLOW'} · {i.detalhe} · com {i.quem === 'CFLOW' ? 'a CFLOW' : 'o cliente'}</span></div>
            <span className={`chip ${COR[i.o]}`}>{i.tag || URG[i.o]}</span>
            <Link className="btn sm" to={i.link}>Abrir</Link>
          </div>
        )) : <div className="empty"><div className="ic"><Icon name="check" /></div><b>Tudo em dia</b><p className="sub">Nada pendente aqui.</p></div>}
        {vis.length > 12 && <button className="btn sm" style={{ alignSelf: 'center' }} onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver todas (${vis.length})`}</button>}
      </section>

      <section className="card pad box">
        <div className="sec-head"><div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Saúde dos clientes</h2>
          <p className="sub">Nota de 0 a 100 que junta aprovações paradas, ajustes, pagamentos, satisfação, ritmo de entregas e primeiros passos. Quanto menor, maior o risco de cancelamento.</p></div></div>
        <div className="tbl-wrap"><table>
          <thead><tr><th>Cliente</th><th>Saúde</th><th>O que pesou</th><th>Satisfação</th><th>Primeiros passos</th></tr></thead>
          <tbody>{linhas.filter((l) => !l.c.interno).sort((a, b) => a.saude.nota - b.saude.nota).map((l) => {
            const [ult] = [...l.notas].sort((a, b) => b.mes.localeCompare(a.mes))
            return (
              <tr key={l.c.id}>
                <td><Link to={`/c/${l.c.id}/inicio`} style={{ color: 'var(--fg)', fontWeight: 600 }}>{l.c.nome}</Link></td>
                <td style={{ whiteSpace: 'nowrap' }}><b style={{ color: l.saude.cor, fontSize: 18 }}>{l.saude.nota}</b> <span className={`chip ${l.saude.cls}`}>{l.saude.nivel}</span></td>
                <td className="sub" style={{ fontSize: 13 }}>{l.saude.motivos.length ? l.saude.motivos.join(' · ') : 'Nada preocupante'}</td>
                <td>{ult ? <b style={{ color: corNota(ult.nota) }}>{ult.nota}</b> : '—'}{ult ? <div className="sub" style={{ fontSize: 12 }}>{nomeMes(ult.mes).toLowerCase()}</div> : null}</td>
                <td style={{ minWidth: 110 }}>{l.ob.pct}%<div className="prog" style={{ marginTop: 6 }}><i style={{ width: l.ob.pct + '%' }} /></div></td>
              </tr>
            )
          })}</tbody>
        </table></div>
      </section>

      <Lembretes clientes={clientes} posts={posts} criativos={criativos} />

      <section className="card pad box">
        <div className="sec-head"><div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Oportunidades de upsell</h2>
          <p className="sub">Clientes prontos para um pacote maior, uma indicação ou uma renovação. Os serviços e o início do contrato vêm do Financeiro.</p></div>
          <span className="pill">{linhas.reduce((t, l) => t + l.upsell.length, 0)}</span></div>
        {linhas.some((l) => l.upsell.length) ? <div className="cols">{linhas.filter((l) => l.upsell.length).map((l) => (
          <div key={l.c.id} className="kpi" style={{ gap: 10 }}>
            <Link to={`/c/${l.c.id}/inicio`} style={{ color: 'var(--fg)', fontWeight: 700 }}>{l.c.nome}</Link>
            {l.upsell.map((u) => <div key={u.t}><b style={{ fontSize: 15, color: 'var(--primary)' }}>{u.t}</b><span style={{ display: 'block' }}>{u.p}</span></div>)}
            <Link className="btn sm" to={`/proposta?para=${encodeURIComponent(l.c.nome)}&nicho=${encodeURIComponent(l.c.nicho || '')}`} style={{ alignSelf: 'flex-start' }}>Gerar proposta</Link>
          </div>
        ))}</div> : <p className="sub">Nenhuma oportunidade clara agora. Elas aparecem quando o orgânico vai bem sem tráfego, a meta é batida ou a satisfação está alta.</p>}
      </section>

      <section className="card pad">
        <div className="sec-head"><div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Cliente por cliente</h2><p className="sub">Mês atual, semana atual e anúncios dos últimos 30 dias. Toque no nome para abrir o espaço do cliente.</p></div></div>
        <div className="tbl-wrap"><table>
          <thead><tr><th>Cliente</th><th>Posts no mês</th><th>Semana</th><th>Stories na meta</th><th>Esperando cliente</th><th>Ajustes</th><th>Pendências</th><th>Criativos</th><th>Anúncios 30 dias</th><th>Base</th></tr></thead>
          <tbody>{linhas.map((l) => (
            <tr key={l.c.id}>
              <td><Link to={`/c/${l.c.id}/inicio`} style={{ color: 'var(--fg)', fontWeight: 600 }}>{l.c.nome}</Link>{l.c.interno && <div className="sub" style={{ fontSize: 12 }}>nossa marca</div>}</td>
              <td>{l.publicados}/{l.metaMes || '—'} publicados<div className="sub" style={{ fontSize: 12 }}>{l.planejados} planejados</div>
                {l.metaMes ? <div className="prog" style={{ marginTop: 6, minWidth: 80 }}><i style={{ width: pct(l.publicados, l.metaMes) + '%' }} /></div> : null}</td>
              <td style={{ color: l.temContas ? (l.semana >= l.metaSemana ? 'var(--good)' : 'var(--warn)') : undefined }}>{l.temContas ? `${l.semana}/${l.metaSemana}` : <span className="sub">sem perfil</span>}</td>
              <td>{l.diasStories ? `${l.storiesOk}/${l.diasStories}` : '—'}</td>
              <td style={{ color: l.esperando ? 'var(--warn)' : undefined }}>{l.esperando}</td>
              <td style={{ color: l.ajustes ? 'var(--bad)' : undefined }}>{l.ajustes}</td>
              <td>{l.pendencias}</td>
              <td>{l.criativos} em produção<div className="sub" style={{ fontSize: 12 }}>{l.noAr} no ar</div></td>
              <td>{l.investido ? reais(l.investido) : '—'}{l.investido ? <div className="sub" style={{ fontSize: 12 }}>{l.contatos} leads e conversas</div> : null}</td>
              <td>{l.c.interno ? '—' : l.bi.pronta ? <span style={{ color: 'var(--good)' }}>✓ completa</span> : `${l.bi.ok}/${l.bi.total}`}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>

      <div className="cols">
        <Barras titulo={`Posts de ${MESES[agora.getMonth()].toLowerCase()} por etapa`} sub="Todos os clientes, sem contar stories" linhas={porEtapa} />
        <Barras titulo="Criativos de anúncio por etapa" sub="Todos os clientes" linhas={porEtapaCr} />
      </div>
    </>
  )
}

function Barras({ titulo, sub, linhas }) {
  const max = Math.max(1, ...linhas.map(([, n]) => n))
  return (
    <section className="card pad box">
      <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>{titulo}</h2><p className="sub">{sub}</p></div>
      <div className="bars" style={{ marginTop: 14 }}>{linhas.map(([l, n]) => (
        <div className="bar-row" key={l} style={{ gridTemplateColumns: '150px 1fr 36px' }}>
          <span>{l}</span><div className="track"><div className="fill" style={{ width: (n / max) * 100 + '%' }} /></div><span className="val">{n}</span>
        </div>
      ))}</div>
    </section>
  )
}

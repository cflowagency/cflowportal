import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { fmtData, iso, MESES } from '../lib/constants.js'

export const reais = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
// aceita 1.500,50 ou 1500.5
const numero = (v) => { const t = String(v ?? '').trim(); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) || 0 }
const CAT_DESPESA = ['Equipe', 'Ferramentas', 'Anúncios da CFLOW', 'Impostos', 'Escritório', 'Pró-labore', 'Outros']
const CAT_RECEITA = ['Mensalidade', 'Projeto avulso', 'Setup / implantação', 'Outros']
const nomeMes = (m) => `${MESES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`
const mover = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return iso(d).slice(0, 7) }
const vencNoMes = (m, dia) => { const ult = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return `${m}-${String(Math.min(dia || 10, ult)).padStart(2, '0')}` }

// resumo de um mês (usado também no painel mestre)
export function resumoMes(lanc, m, hoje = iso(new Date())) {
  const doMes = lanc.filter((l) => l.competencia === m)
  const rec = doMes.filter((l) => l.tipo === 'receita'), desp = doMes.filter((l) => l.tipo === 'despesa')
  const s = (xs) => xs.reduce((t, l) => t + (Number(l.valor) || 0), 0)
  const atrasadas = lanc.filter((l) => l.tipo === 'receita' && !l.pago && l.vencimento < hoje)
  return {
    faturamento: s(rec), recebido: s(rec.filter((l) => l.pago)), aReceber: s(rec.filter((l) => !l.pago)),
    despesas: s(desp), pagas: s(desp.filter((l) => l.pago)), aPagar: s(desp.filter((l) => !l.pago)),
    lucro: s(rec) - s(desp), atraso: s(atrasadas), atrasadas,
    contasVencidas: lanc.filter((l) => l.tipo === 'despesa' && !l.pago && l.vencimento < hoje),
  }
}

export default function Financeiro() {
  const hoje = iso(new Date())
  const [mes, setMes] = useState(hoje.slice(0, 7))
  const [edit, setEdit] = useState(null) // lançamento sendo editado
  const [contrato, setContrato] = useState(null)
  const toast = useToast()
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [clientes, contratos, lanc] = await Promise.all([api.clientes(), api.contratos(), api.lancamentos()])
    return { clientes, contratos, lanc }
  }, [], 'financeiro')

  if (carregando && !data) return <Carregando />
  if (erro) return (
    <section className="card pad"><div className="empty"><div className="ic"><Icon name="money" /></div><b>Falta preparar o banco para o financeiro</b>
      <p className="sub">Rode o arquivo supabase/migracoes/007_financeiro.sql no SQL Editor do Supabase e abra esta página de novo.</p><p className="sub" style={{ fontSize: 12 }}>{erro}</p></div></section>
  )
  const { clientes, contratos, lanc } = data
  const nome = (cid) => clientes.find((c) => c.id === cid)?.nome || ''
  const r = resumoMes(lanc, mes, hoje)
  const ativos = contratos.filter((c) => c.ativo && clientes.some((x) => x.id === c.cliente_id))
  const recorrente = ativos.reduce((t, c) => t + (Number(c.valor_mensal) || 0), 0)
  const doMes = lanc.filter((l) => l.competencia === mes)
  const faltam = ativos.filter((c) => Number(c.valor_mensal) > 0 && !doMes.some((l) => l.tipo === 'receita' && l.cliente_id === c.cliente_id && l.categoria === 'Mensalidade'))
  const ano = mes.slice(0, 4)
  const doAno = lanc.filter((l) => l.competencia.startsWith(ano) && l.tipo === 'receita').reduce((t, l) => t + (Number(l.valor) || 0), 0)
  const seis = Array.from({ length: 6 }, (_, i) => mover(mes, i - 5)).map((m) => [m, resumoMes(lanc, m, hoje)])
  const maxSeis = Math.max(1, ...seis.map(([, x]) => Math.max(x.faturamento, x.despesas)))

  const gerar = async () => {
    try {
      await api.criarLancamentos(faltam.map((c) => ({ tipo: 'receita', cliente_id: c.cliente_id, descricao: 'Mensalidade', categoria: 'Mensalidade', valor: Number(c.valor_mensal), competencia: mes, vencimento: vencNoMes(mes, c.dia_vencimento), pago: false })))
      toast(`${faltam.length} mensalidades criadas`); recarregar()
    } catch (e) { toast(e.message) }
  }
  const pagar = async (l) => {
    try { await api.salvarLancamento({ id: l.id, pago: !l.pago, pago_em: l.pago ? null : hoje }); recarregar() } catch (e) { toast(e.message) }
  }

  const Lista = ({ tipo }) => {
    const xs = doMes.filter((l) => l.tipo === tipo)
    return xs.length ? <div className="tbl-wrap"><table>
      <thead><tr><th>{tipo === 'receita' ? 'De quem' : 'O quê'}</th><th>Valor</th><th>Vence</th><th>Situação</th><th style={{ width: 60 }}>{tipo === 'receita' ? 'Recebido' : 'Pago'}</th><th style={{ width: 50 }}></th></tr></thead>
      <tbody>{xs.map((l) => {
        const vencido = !l.pago && l.vencimento < hoje
        return (
          <tr key={l.id}>
            <td><b style={{ fontWeight: 600 }}>{l.cliente_id ? nome(l.cliente_id) : l.descricao}</b><div className="sub" style={{ fontSize: 12 }}>{l.cliente_id ? l.descricao : l.categoria}</div></td>
            <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{reais(l.valor)}</td>
            <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtData(l.vencimento)}</td>
            <td>{l.pago ? <span className="chip st-aprovado">{tipo === 'receita' ? 'Recebido' : 'Pago'}{l.pago_em ? ` ${fmtData(l.pago_em)}` : ''}</span>
              : vencido ? <span className="chip st-ajuste">Atrasado</span> : <span className="chip st-texto">{tipo === 'receita' ? 'A receber' : 'A pagar'}</span>}</td>
            <td><button className={`chk ${l.pago ? 'on' : ''}`} onClick={() => pagar(l)} aria-label={tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago'}>{l.pago && <Icon name="check" />}</button></td>
            <td><button className="icon-only" onClick={() => setEdit(l)} aria-label="Editar"><Icon name="settings" /></button></td>
          </tr>
        )
      })}</tbody></table></div> : <p className="sub">Nada lançado neste mês.</p>
  }

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Só você vê esta página</span><h1 className="h1">Financeiro</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <button className="icon-only" onClick={() => setMes(mover(mes, -1))} aria-label="Mês anterior"><Icon name="back" /></button>
            <b style={{ minWidth: 170, textAlign: 'center' }}>{nomeMes(mes)}</b>
            <button className="icon-only" onClick={() => setMes(mover(mes, 1))} aria-label="Próximo mês" style={{ transform: 'scaleX(-1)' }}><Icon name="back" /></button>
          </div></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setEdit({ tipo: 'despesa' })}><Icon name="plus" />Despesa</button>
          <button className="btn pri" onClick={() => setEdit({ tipo: 'receita' })}><Icon name="plus" />Receita</button>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Faturamento do mês</span><b>{reais(r.faturamento)}</b><span>{reais(doAno)} no ano de {ano}</span></div>
        <div className="kpi"><span>Recebido</span><b style={{ color: 'var(--good)' }}>{reais(r.recebido)}</b><div className="prog"><i style={{ width: (r.faturamento ? Math.round((r.recebido / r.faturamento) * 100) : 0) + '%' }} /></div></div>
        <div className="kpi"><span>A receber</span><b>{reais(r.aReceber)}</b><span>deste mês</span></div>
        <div className="kpi"><span>Em atraso (inadimplência)</span><b style={{ color: r.atraso ? 'var(--bad)' : undefined }}>{reais(r.atraso)}</b><span>{r.atrasadas.length} {r.atrasadas.length === 1 ? 'cobrança vencida' : 'cobranças vencidas'}</span></div>
        <div className="kpi"><span>Despesas do mês</span><b>{reais(r.despesas)}</b><span>{reais(r.aPagar)} ainda a pagar</span></div>
        <div className="kpi"><span>Lucro do mês</span><b style={{ color: r.lucro >= 0 ? 'var(--good)' : 'var(--bad)' }}>{reais(r.lucro)}</b><span>margem {r.faturamento ? Math.round((r.lucro / r.faturamento) * 100) : 0}%</span></div>
        <div className="kpi"><span>Receita recorrente</span><b>{reais(recorrente)}</b><span>{ativos.length} contratos ativos</span></div>
      </div>

      {faltam.length > 0 && (
        <section className="card pad" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}><b>{faltam.length} mensalidades de {nomeMes(mes).toLowerCase()} ainda não foram lançadas</b><p className="sub">{faltam.map((c) => nome(c.cliente_id)).join(', ')}</p></div>
          <button className="btn pri" onClick={gerar}><Icon name="plus" />Lançar mensalidades do mês</button>
        </section>
      )}

      {r.atrasadas.length > 0 && (
        <section className="card pad box">
          <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Pagamentos atrasados</h2><p className="sub">Cobranças vencidas e não recebidas, de qualquer mês.</p></div>
          {r.atrasadas.map((l) => {
            const d = Math.round((new Date(hoje) - new Date(l.vencimento)) / 864e5)
            return (
              <div className="today-row" key={l.id}>
                <div className="txt"><b>{nome(l.cliente_id) || l.descricao} · {reais(l.valor)}</b><span>{l.descricao} de {nomeMes(l.competencia).toLowerCase()} · venceu {fmtData(l.vencimento)} · {d} {d === 1 ? 'dia' : 'dias'} de atraso</span></div>
                <button className="btn sm" onClick={() => pagar(l)}><Icon name="check" />Recebido</button>
              </div>
            )
          })}
        </section>
      )}

      <>
        <section className="card pad box"><div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Receitas</h2><p className="sub">{reais(r.recebido)} recebido de {reais(r.faturamento)}</p></div><Lista tipo="receita" /></section>
        <section className="card pad box"><div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Despesas</h2><p className="sub">{reais(r.pagas)} pago de {reais(r.despesas)}</p></div><Lista tipo="despesa" /></section>
      </>

      <section className="card pad box">
        <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Últimos 6 meses</h2><p className="sub">Faturamento, despesas e lucro de cada mês.</p></div>
        <div className="tbl-wrap"><table>
          <thead><tr><th>Mês</th><th>Faturamento</th><th>Despesas</th><th>Lucro</th><th style={{ width: '35%' }}></th></tr></thead>
          <tbody>{seis.map(([m, x]) => (
            <tr key={m}>
              <td>{MESES[+m.slice(5, 7) - 1]}</td>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{reais(x.faturamento)}</td>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{reais(x.despesas)}</td>
              <td style={{ fontVariantNumeric: 'tabular-nums', color: x.lucro >= 0 ? 'var(--good)' : 'var(--bad)' }}>{reais(x.lucro)}</td>
              <td><div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div className="prog"><i style={{ width: (x.faturamento / maxSeis) * 100 + '%' }} /></div>
                <div className="prog"><i style={{ width: (x.despesas / maxSeis) * 100 + '%', background: 'var(--bad)' }} /></div>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="sub" style={{ fontSize: 12 }}>Barra azul: faturamento · barra vermelha: despesas</p>
      </section>

      <section className="card pad box">
        <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Contratos</h2><p className="sub">Valor mensal de cada cliente. Usado para lançar as mensalidades.</p></div>
        <div className="tbl-wrap"><table>
          <thead><tr><th>Cliente</th><th>Valor mensal</th><th>Vence todo dia</th><th>Serviços</th><th>Situação</th><th style={{ width: 50 }}></th></tr></thead>
          <tbody>{clientes.filter((c) => !c.interno).map((c) => {
            const k = contratos.find((x) => x.cliente_id === c.id)
            return (
              <tr key={c.id}>
                <td><b style={{ fontWeight: 600 }}>{c.nome}</b></td>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>{k ? reais(k.valor_mensal) : <span className="sub">não cadastrado</span>}</td>
                <td>{k ? k.dia_vencimento : '—'}</td>
                <td>{k?.servicos || '—'}</td>
                <td>{k ? (k.ativo ? <span className="chip st-aprovado">Ativo</span> : <span className="chip st-publicado">Pausado</span>) : '—'}</td>
                <td><button className="icon-only" onClick={() => setContrato({ c, k })} aria-label={`Editar contrato de ${c.nome}`}><Icon name="settings" /></button></td>
              </tr>
            )
          })}</tbody>
        </table></div>
      </section>

      {edit && <Lancamento l={edit} mes={mes} clientes={clientes} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
      {contrato && <Contrato {...contrato} onClose={() => setContrato(null)} onSalvo={() => { setContrato(null); recarregar() }} />}
    </>
  )
}

function Lancamento({ l, mes, clientes, onClose, onSalvo }) {
  const receita = l.tipo === 'receita'
  const [d, setD] = useState({ descricao: receita ? 'Mensalidade' : '', categoria: receita ? 'Mensalidade' : 'Ferramentas', cliente_id: '', valor: '', competencia: mes, vencimento: vencNoMes(mes, 10), pago: false, ...l, valor: l.valor ?? '' })
  const [erro, setErro] = useState('')
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const salvar = async (e) => {
    e.preventDefault()
    try {
      const { id, tipo, descricao, categoria, cliente_id, valor, competencia, vencimento, pago, pago_em } = d
      await api.salvarLancamento({ id, tipo, descricao: descricao || categoria, categoria, cliente_id: cliente_id || null, valor: numero(valor),
        competencia: vencimento && !id ? vencimento.slice(0, 7) : competencia, vencimento, pago, pago_em: pago ? pago_em || iso(new Date()) : null })
      onSalvo()
    } catch (er) { setErro(er.message) }
  }
  const excluir = async () => { try { await api.excluirLancamento(l.id); onSalvo() } catch (er) { setErro(er.message) } }
  return (
    <Modal titulo={receita ? 'Receita' : 'Despesa'} onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Financeiro</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{l.id ? 'Editar' : 'Nova'} {receita ? 'receita' : 'despesa'}</h2></div><BotaoFechar onClick={onClose} /></div>
        {receita && <label className="fld"><span>Cliente</span><select value={d.cliente_id || ''} onChange={set('cliente_id')}><option value="">Sem cliente</option>{clientes.filter((c) => !c.interno).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
        <label className="fld"><span>Categoria</span><select value={d.categoria} onChange={set('categoria')}>{(receita ? CAT_RECEITA : CAT_DESPESA).map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="fld"><span>Descrição</span><input value={d.descricao} onChange={set('descricao')} placeholder={receita ? 'Ex.: Mensalidade' : 'Ex.: Assinatura do Canva'} required={!receita} /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Valor (R$)</span><input inputMode="decimal" required value={d.valor} onChange={set('valor')} placeholder="0,00" /></label>
          <label className="fld"><span>Vencimento</span><input type="date" required value={d.vencimento} onChange={set('vencimento')} /></label>
        </div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={!!d.pago} onChange={(e) => setD({ ...d, pago: e.target.checked })} style={{ width: 'auto' }} />{receita ? 'Já recebido' : 'Já pago'}</label>
        {erro && <p className="err">{erro}</p>}
        <div className="actions">
          {l.id && <button type="button" className="btn" onClick={excluir}><Icon name="x" />Excluir</button>}
          <button className="btn pri"><Icon name="check" />Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

function Contrato({ c, k, onClose, onSalvo }) {
  const [d, setD] = useState({ valor_mensal: k?.valor_mensal ?? '', dia_vencimento: k?.dia_vencimento ?? 10, servicos: k?.servicos ?? '', inicio: k?.inicio ?? '', ativo: k?.ativo ?? true, observacoes: k?.observacoes ?? '' })
  const [erro, setErro] = useState('')
  const set = (x) => (e) => setD({ ...d, [x]: e.target.value })
  const salvar = async (e) => {
    e.preventDefault()
    try {
      await api.salvarContrato(c.id, { ...d, valor_mensal: numero(d.valor_mensal), dia_vencimento: Math.min(31, Math.max(1, +d.dia_vencimento || 10)), inicio: d.inicio || null })
      onSalvo()
    } catch (er) { setErro(er.message) }
  }
  return (
    <Modal titulo="Contrato" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Contrato</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{c.nome}</h2></div><BotaoFechar onClick={onClose} /></div>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Valor mensal (R$)</span><input inputMode="decimal" required value={d.valor_mensal} onChange={set('valor_mensal')} placeholder="0,00" /></label>
          <label className="fld"><span>Vence todo dia</span><input inputMode="numeric" value={d.dia_vencimento} onChange={set('dia_vencimento')} /></label>
        </div>
        <label className="fld"><span>Serviços contratados</span><input value={d.servicos} onChange={set('servicos')} placeholder="Ex.: Social media + tráfego pago" /></label>
        <label className="fld"><span>Início do contrato</span><input type="date" value={d.inicio} onChange={set('inicio')} /></label>
        <label className="fld"><span>Observações</span><textarea rows={3} value={d.observacoes} onChange={set('observacoes')} /></label>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={d.ativo} onChange={(e) => setD({ ...d, ativo: e.target.checked })} style={{ width: 'auto' }} />Contrato ativo</label>
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri"><Icon name="check" />Salvar contrato</button></div>
      </form>
    </Modal>
  )
}

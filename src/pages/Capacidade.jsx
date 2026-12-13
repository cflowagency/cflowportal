import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Avatar, useToast } from '../lib/ui.jsx'
import { iso, segundaDe, somarDias, fmtData } from '../lib/constants.js'
import { pecasDaSemana } from '../lib/crescimento.js'

const PADRAO = 15 // peças por semana quando ninguém definiu

// capacidade da equipe: quantas peças cada pessoa tem na semana e se dá para pegar cliente novo
export default function Capacidade({ perfil }) {
  const [sem, setSem] = useState(0)
  const toast = useToast()
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [equipe, posts, criativos, cap, clientes] = await Promise.all([
      api.equipe(), api.todosPosts(), api.todosCriativos().catch(() => []), api.capacidade().catch(() => null), api.clientes(),
    ])
    return { equipe, posts, criativos, cap, clientes }
  }, [], 'capacidade')
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const { equipe, posts, criativos, cap, clientes } = data
  const seg = somarDias(segundaDe(new Date()), sem * 7)
  const de = iso(seg), ate = iso(somarDias(seg, 6))
  const semana = pecasDaSemana(posts, criativos, de, ate)
  const nomeCli = (cid) => clientes.find((c) => c.id === cid)?.nome || ''

  const pessoas = equipe.map((p) => {
    const ps = semana.posts.filter((x) => x.responsavel_id === p.id)
    const cr = semana.criativos.filter((x) => x.responsavel_id === p.id)
    const capacidade = cap?.[p.id] ?? PADRAO
    const carga = ps.length + cr.length
    return { p, ps, cr, carga, capacidade, pct: capacidade ? Math.round((carga / capacidade) * 100) : 0, clientes: [...new Set([...ps, ...cr].map((x) => x.cliente_id))] }
  }).sort((a, b) => b.pct - a.pct)
  const semDono = semana.posts.filter((x) => !x.responsavel_id).length + semana.criativos.filter((x) => !x.responsavel_id).length
  const total = pessoas.reduce((t, x) => t + x.capacidade, 0)
  const carga = pessoas.reduce((t, x) => t + x.carga, 0) + semDono
  const livre = Math.max(0, total - carga)
  const ativos = clientes.filter((c) => !c.interno)
  const porCliente = ativos.length ? (semana.posts.filter((x) => ativos.some((c) => c.id === x.cliente_id)).length + semana.criativos.length) / ativos.length : 0
  const cabem = porCliente ? Math.floor(livre / porCliente) : 0
  const ocup = total ? Math.round((carga / total) * 100) : 0
  const cor = (pct) => (pct > 100 ? 'var(--bad)' : pct >= 85 ? 'var(--warn)' : 'var(--good)')

  const salvarCap = async (pid, v) => {
    const nnum = Math.max(0, parseInt(v, 10) || 0)
    if (nnum === (cap?.[pid] ?? PADRAO)) return
    try { await api.salvarCapacidade(pid, nnum); toast('Capacidade salva'); recarregar() } catch (e) { toast(e.message) }
  }

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Operação</span><h1 className="h1">Capacidade da equipe</h1>
          <p className="sub">Semana de {fmtData(de)} a {fmtData(ate)}. Conta os posts do calendário (sem stories) e os criativos com prazo na semana, pelo responsável de cada peça.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[['Esta semana', 0], ['Próxima', 1], ['Daqui a 2', 2]].map(([l, k]) => <button key={k} className={`btn sm ${sem === k ? 'pri' : ''}`} onClick={() => setSem(k)}>{l}</button>)}
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Ocupação da equipe</span><b style={{ color: cor(ocup) }}>{ocup}%</b><div className="prog"><i style={{ width: Math.min(100, ocup) + '%' }} /></div><span>{carga} de {total} peças</span></div>
        <div className="kpi"><span>Peças livres</span><b>{livre}</b><span>na semana</span></div>
        <div className="kpi"><span>Média por cliente</span><b>{porCliente ? porCliente.toFixed(1).replace('.', ',') : '—'}</b><span>peças por semana</span></div>
        <div className="kpi"><span>Cliente novo?</span><b style={{ color: cabem ? 'var(--good)' : 'var(--warn)', fontSize: 20 }}>{cabem ? `Cabe${cabem > 1 ? 'm' : ''} ${cabem}` : 'Agora não'}</b><span>{cabem ? 'do tamanho médio atual' : 'a equipe está cheia'}</span></div>
      </div>
      {cap === null && <div className="thread"><div><b>Falta atualizar o banco de dados</b> para salvar a capacidade de cada pessoa. Enquanto isso, o portal usa {PADRAO} peças por semana. Rode supabase/migracoes/rodar_agora_tudo.sql.</div></div>}
      {semDono > 0 && <div className="thread"><div><b>{semDono} {semDono === 1 ? 'peça sem responsável' : 'peças sem responsável'}</b> nesta semana. Defina quem faz cada post em Produção para a conta ficar certa.</div></div>}

      <section className="card pad">
        <div className="tbl-wrap"><table>
          <thead><tr><th>Pessoa</th><th>Peças na semana</th><th style={{ minWidth: 160 }}>Ocupação</th><th>Capacidade (peças/semana)</th><th>Clientes</th></tr></thead>
          <tbody>{pessoas.map(({ p, ps, cr, carga: c, capacidade, pct, clientes: cs }) => (
            <tr key={p.id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar nome={p.nome} foto={p.foto_url} size={32} /><div><b>{p.nome}</b><div className="sub" style={{ fontSize: 12 }}>{p.funcao || (p.papel === 'admin' ? 'Admin' : 'Equipe')}</div></div></div></td>
              <td>{c}<div className="sub" style={{ fontSize: 12 }}>{ps.length} posts · {cr.length} criativos</div></td>
              <td><b style={{ color: cor(pct) }}>{pct}%</b><div className="prog" style={{ marginTop: 6 }}><i style={{ width: Math.min(100, pct) + '%', background: pct > 100 ? 'var(--bad)' : undefined }} /></div></td>
              <td>{perfil.papel === 'admin' && cap !== null
                ? <input aria-label={`Capacidade de ${p.nome}`} type="number" min="0" defaultValue={capacidade} onBlur={(e) => salvarCap(p.id, e.target.value)} className="num-in" />
                : capacidade}</td>
              <td className="sub" style={{ fontSize: 13 }}>{cs.map(nomeCli).join(', ') || '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!pessoas.length && <div className="empty"><div className="ic"><Icon name="users" /></div><b>Ninguém na equipe ainda</b></div>}
      </section>
    </>
  )
}

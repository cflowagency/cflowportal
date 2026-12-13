// peças comuns das abas de social media
export function FiltroConta({ contas, valor, onChange, todos = true }) {
  if (contas.length < 2) return null
  return (
    <div className="tabs">
      {todos && <button className={!valor ? 'on' : ''} onClick={() => onChange('')}>Todos os perfis</button>}
      {contas.map((x) => <button key={x.id} className={valor === x.id ? 'on' : ''} onClick={() => onChange(x.id)}>{x.nome}</button>)}
    </div>
  )
}

// número com barra de meta
export function Medidor({ feito, meta, rotulo }) {
  const pct = meta ? Math.min(100, Math.round((feito / meta) * 100)) : 0
  const ok = meta && feito >= meta
  return (
    <div className="kpi">
      <span>{rotulo}</span>
      <b style={{ color: ok ? 'var(--good)' : undefined }}>{feito}<small style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 500 }}>/{meta || '—'}</small></b>
      <div className="prog"><i style={{ width: pct + '%' }} /></div>
    </div>
  )
}

import { useState } from 'react'
import { api } from '../lib/api.js'
import { useCarregar, useToast } from '../lib/ui.jsx'
import { mesDe, nomeMes, corNota } from '../lib/crescimento.js'

// termômetro de satisfação: o cliente dá uma nota por mês; a equipe vê o histórico
export default function Satisfacao({ c, souCliente }) {
  const mes = mesDe()
  const { data, recarregar } = useCarregar(() => api.nps(c.id).catch(() => null), [c.id], 'nps')
  const [nota, setNota] = useState(null)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  if (!data) return null // carregando ou banco sem a tabela
  const doMes = data.find((x) => x.mes === mes)

  if (!souCliente) {
    const [ult, ant] = data
    return (
      <section className="card pad box"><span className="lbl">Satisfação do cliente</span>
        {ult ? <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><b style={{ fontSize: 28, color: corNota(ult.nota) }}>{ult.nota}</b><span className="sub">/10 em {nomeMes(ult.mes).toLowerCase()}{ant ? ` · antes ${ant.nota}` : ''}</span></div>
          {ult.comentario ? <p className="sub">“{ult.comentario}”</p> : null}
          {!doMes && <p className="note">O cliente ainda não respondeu este mês. A pergunta aparece no Início dele.</p>}
        </> : <p className="sub">O cliente ainda não deu nenhuma nota. A pergunta aparece no Início dele uma vez por mês.</p>}
      </section>
    )
  }
  if (doMes) return null // já respondeu este mês

  const enviar = async () => {
    if (nota === null) return
    setEnviando(true)
    try { await api.darNota(c.id, mes, nota, comentario.trim()); toast('Obrigada! Sua resposta ajuda a gente a melhorar.'); recarregar() } catch (e) { toast(e.message) }
    setEnviando(false)
  }
  return (
    <section className="card pad box" style={{ borderColor: 'hsl(213 89% 81% / .35)' }}>
      <span className="lbl">Uma pergunta rápida · {nomeMes(mes)}</span>
      <h3>De 0 a 10, o quanto você indicaria a CFLOW para um amigo?</h3>
      <div className="nps" role="group" aria-label="Nota de 0 a 10">
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} type="button" className={nota === i ? 'on' : ''} onClick={() => setNota(i)} style={nota === i ? { background: corNota(i), borderColor: corNota(i) } : undefined}>{i}</button>
        ))}
      </div>
      {nota !== null && <>
        <label className="fld"><span>{nota >= 9 ? 'Que bom! O que você mais gosta?' : 'O que a gente pode melhorar?'} (opcional)</span>
          <textarea rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} /></label>
        <button className="btn pri sm" style={{ alignSelf: 'flex-start' }} disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar resposta'}</button>
      </>}
    </section>
  )
}

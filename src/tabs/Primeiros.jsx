import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, FaltaBanco, useToast } from '../lib/ui.jsx'
import { onboardingInfo } from '../lib/crescimento.js'

// carrega o que o checklist precisa (usado aqui e no Início)
export function useOnboarding(c, posts, base, contas, souCliente) {
  const r = useCarregar(async () => {
    const [marcados, temFotos, metas, acessos] = await Promise.all([
      api.onboarding(c.id), api.temFotos(c.id).catch(() => false), api.metas(c.id).catch(() => []),
      souCliente ? [1] : api.acessosDoCliente(c.id).catch(() => []),
    ])
    return { marcados, temFotos, temMetas: metas.length > 0, temAcesso: acessos.length > 0 }
  }, [c.id], 'onboarding')
  const info = r.data ? onboardingInfo({ ...r.data, base, contas, posts }) : null
  return { ...r, info }
}

export default function Primeiros({ c, posts, base, contas, souCliente }) {
  const { info, erro, carregando, recarregar } = useOnboarding(c, posts, base, contas, souCliente)
  const toast = useToast()
  if (carregando && !info) return <Carregando />
  if (erro) return <FaltaBanco erro={erro} />
  const marcar = async (i) => {
    if (i.auto) { toast('Este item é marcado sozinho quando a informação chega ao portal.'); return }
    try { await api.marcarOnboarding(c.id, i.k, !i.feito); recarregar() } catch (e) { toast(e.message) }
  }
  return (
    <>
      <section className="card pad box">
        <div className="sec-head">
          <div><span className="lbl">Primeiros passos</span><h3>{info.pct === 100 ? 'Tudo pronto para começar' : souCliente ? 'Vamos começar juntos' : `Começo de ${c.nome}`}</h3>
            <p className="sub">{info.ok} de {info.total} passos concluídos. Alguns são marcados sozinhos pelo portal.</p></div>
          <b style={{ fontSize: 28, color: info.pct === 100 ? 'var(--good)' : 'var(--primary)' }}>{info.pct}%</b>
        </div>
        <div className="prog" style={{ height: 10 }}><i style={{ width: info.pct + '%' }} /></div>
        <div className="tbl-wrap"><table><tbody>
          {info.itens.map((i) => (
            <tr key={i.k} className={i.feito ? 'done' : ''}>
              <td style={{ width: 44 }}><button className={`chk ${i.feito ? 'on' : ''}`} onClick={() => marcar(i)} aria-label={`Marcar ${i.t}`}>{i.feito && <Icon name="check" />}</button></td>
              <td><b style={{ fontWeight: 600 }}>{i.t}</b>{i.auto ? <div className="sub" style={{ fontSize: 12 }}>marcado sozinho pelo portal</div> : null}</td>
              <td><span className={`chip ${i.quem === 'Cliente' ? 'st-texto' : 'st-agendado'}`}>{i.quem === 'Cliente' ? (souCliente ? 'Com você' : 'Com o cliente') : 'Com a CFLOW'}</span></td>
              <td style={{ textAlign: 'right' }}>{i.link && !i.feito ? <Link className="btn sm" to={`/c/${c.id}/${i.link}`}>Abrir</Link> : null}</td>
            </tr>
          ))}
        </tbody></table></div>
      </section>
    </>
  )
}

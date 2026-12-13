import { useState } from 'react'
import { Icon } from './Icon.jsx'

// Campo de senha com botão de olho para mostrar/ocultar o que foi digitado
export function SenhaInput(props) {
  const [ver, setVer] = useState(false)
  return (
    <div className="senha-wrap">
      <input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} type={ver ? 'text' : 'password'} />
      <button type="button" className="senha-olho" onClick={() => setVer(!ver)}
        aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} title={ver ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={ver}>
        <Icon name={ver ? 'eyeOff' : 'eye'} />
      </button>
    </div>
  )
}

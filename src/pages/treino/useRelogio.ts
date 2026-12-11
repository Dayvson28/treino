import { useEffect, useState } from 'react'

/** Devolve o horário atual (ms), atualizado a cada `intervalo` ms enquanto `ativo`. */
export function useRelogio(ativo: boolean, intervalo = 250): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ativo) return
    setAgora(Date.now())
    const timer = setInterval(() => setAgora(Date.now()), intervalo)
    return () => clearInterval(timer)
  }, [ativo, intervalo])
  return agora
}

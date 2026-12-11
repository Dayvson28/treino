import type { SessaoBike, FaseBike } from './tipos'

/** Frequência cardíaca máxima estimada (fórmula de Tanaka: 208 − 0,7 × idade). */
export const fcMaxima = (idade: number): number => Math.round(208 - 0.7 * idade)

const faixa = (idade: number, min: number, max: number): [number, number] => {
  const fc = fcMaxima(idade)
  return [Math.round(fc * min), Math.round(fc * max)]
}

/** Converte uma intensidade (0..1) para o nível do painel da bike (1..niveis). */
const nivel = (niveis: number, intensidade: number, teto: number): number =>
  Math.max(1, Math.min(Math.round(niveis * Math.min(intensidade, teto)), niveis))

export interface OpcoesBike {
  idade: number
  niveis: number
  minutos: number
  /** Limita a carga (ex.: joelho em reabilitação ou semáforo amarelo). 0..1 */
  tetoIntensidade?: number
}

export function montarSessaoBike(tipo: SessaoBike['tipo'], o: OpcoesBike): SessaoBike {
  const teto = o.tetoIntensidade ?? 1
  const leve = (segundos: number, rotulo = 'Leve'): FaseBike => ({
    rotulo, segundos, nivel: nivel(o.niveis, 0.3, teto), pse: 'Esforço 3–4 de 10: conversa fácil',
  })

  switch (tipo) {
    case 'aquecimento':
      return { tipo, fcAlvo: faixa(o.idade, 0.5, 0.6), fases: [leve(o.minutos * 60, 'Aquecimento')] }

    case 'recuperacao':
      return {
        tipo, fcAlvo: faixa(o.idade, 0.5, 0.6),
        fases: [{ rotulo: 'Giro solto', segundos: o.minutos * 60, nivel: nivel(o.niveis, 0.2, teto), pse: 'Esforço 2–3: giro leve e rápido' }],
      }

    case 'continuo': {
      const meio = Math.max(1, o.minutos - 4) * 60
      return {
        tipo, fcAlvo: faixa(o.idade, 0.6, 0.7),
        fases: [
          leve(120, 'Aquecimento'),
          { rotulo: 'Moderado', segundos: meio, nivel: nivel(o.niveis, 0.5, teto), pse: 'Esforço 5–6: fala frases curtas' },
          leve(120, 'Volta à calma'),
        ],
      }
    }

    case 'intervalado': {
      const tiros = Math.max(4, Math.min(10, Math.round((o.minutos - 5) / 2)))
      const fases: FaseBike[] = [leve(180, 'Aquecimento')]
      for (let i = 1; i <= tiros; i++) {
        fases.push({ rotulo: `Tiro ${i}/${tiros}`, segundos: 30, nivel: nivel(o.niveis, 0.8, teto), pse: 'Esforço 8: forte, sem conversa' })
        fases.push(leve(90, 'Recupera'))
      }
      fases.push(leve(120, 'Volta à calma'))
      return { tipo, fcAlvo: faixa(o.idade, 0.75, 0.85), fases }
    }
  }
}

export const duracaoBike = (s: SessaoBike): number => s.fases.reduce((t, f) => t + f.segundos, 0)

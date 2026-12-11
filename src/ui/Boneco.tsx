import { useEffect, useState } from 'react'
import type { Animacao, Cena, Pose } from '../domain/tipos'

// Boneco visto de lado, desenhado por "cinemática direta": a partir do quadril
// e dos ângulos de cada segmento calculamos onde ficam joelho, pé, ombro, mão…
// Animar = interpolar entre a pose A e a pose B ao longo do tempo.

type Ponto = [number, number]
const COMPR = { tronco: 50, braco: 28, antebraco: 26, coxa: 40, canela: 40 }
const CHAO = 180

const dir = (graus: number): Ponto => {
  const r = (graus * Math.PI) / 180
  return [Math.sin(r), Math.cos(r)]
}
const soma = (p: Ponto, d: Ponto, k: number): Ponto => [p[0] + d[0] * k, p[1] + d[1] * k]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpP = (a: Ponto, b: Ponto, t: number): Ponto => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]

interface Esqueleto {
  quadril: Ponto; pescoco: Ponto; cabeca: Ponto
  cotovelo: Ponto; mao: Ponto; cotovelo2: Ponto; mao2: Ponto
  joelho: Ponto; tornozelo: Ponto; joelho2: Ponto; tornozelo2: Ponto
}

function esqueleto(p: Pose): Esqueleto {
  const quadril: Ponto = [p.x, p.y]
  const pescoco = soma(quadril, dir(p.tronco), COMPR.tronco)
  const cabeca = soma(pescoco, dir(p.tronco), 11)
  const ombro = soma(quadril, dir(p.tronco), COMPR.tronco - 3)
  const cotovelo = soma(ombro, dir(p.braco), COMPR.braco)
  const mao = soma(cotovelo, dir(p.antebraco), COMPR.antebraco)
  const cotovelo2 = soma(ombro, dir(p.braco2 ?? p.braco), COMPR.braco)
  const mao2 = soma(cotovelo2, dir(p.antebraco2 ?? p.antebraco), COMPR.antebraco)
  const joelho = soma(quadril, dir(p.coxa), COMPR.coxa)
  const tornozelo = soma(joelho, dir(p.canela), COMPR.canela)
  const joelho2 = soma(quadril, dir(p.coxa2 ?? p.coxa), COMPR.coxa)
  const tornozelo2 = soma(joelho2, dir(p.canela2 ?? p.canela), COMPR.canela)
  return { quadril, pescoco, cabeca, cotovelo, mao, cotovelo2, mao2, joelho, tornozelo, joelho2, tornozelo2 }
}

function poseInterpolada(anim: Animacao, t: number): Esqueleto {
  const { a, b } = anim
  if (anim.interp === 'posicao') {
    const ea = esqueleto(a)
    const eb = esqueleto(b)
    const r = {} as Esqueleto
    for (const k of Object.keys(ea) as (keyof Esqueleto)[]) r[k] = lerpP(ea[k], eb[k], t)
    return r
  }
  const chaves: (keyof Pose)[] = ['x', 'y', 'tronco', 'braco', 'antebraco', 'coxa', 'canela', 'braco2', 'antebraco2', 'coxa2', 'canela2']
  const pose = {} as Pose
  for (const k of chaves) {
    const va = a[k] ?? (k.endsWith('2') ? a[k.slice(0, -1) as keyof Pose] : undefined)
    const vb = b[k] ?? (k.endsWith('2') ? b[k.slice(0, -1) as keyof Pose] : undefined)
    if (va !== undefined && vb !== undefined) (pose as unknown as Record<string, number>)[k] = lerp(va, vb, t)
  }
  return esqueleto(pose)
}

/** Pernas pedalando: o pé gira no pedal e o joelho é achado por cinemática inversa (2 ossos). */
function pernasNaBike(quadril: Ponto, angulo: number): { joelho: Ponto; pe: Ponto }[] {
  const centro: Ponto = [quadril[0] + 32, 160]
  const raio = 14
  return [angulo, angulo + Math.PI].map((th) => {
    const pe: Ponto = [centro[0] + raio * Math.cos(th), centro[1] + raio * Math.sin(th)]
    const dx = pe[0] - quadril[0]
    const dy = pe[1] - quadril[1]
    const d = Math.min(Math.hypot(dx, dy), COMPR.coxa + COMPR.canela - 1)
    const phi = Math.atan2(dy, dx)
    const alfa = Math.acos(d / (2 * COMPR.coxa))
    const joelho: Ponto = [quadril[0] + COMPR.coxa * Math.cos(phi - alfa), quadril[1] + COMPR.coxa * Math.sin(phi - alfa)]
    return { joelho, pe }
  })
}

const cenasEmPe: Cena[] = ['em_pe', 'parede', 'parede_frente']

function ponta(tornozelo: Ponto, canela: number, cena: Cena): Ponto {
  if (cenasEmPe.includes(cena) && Math.abs(canela) < 30) return [tornozelo[0] + 11, Math.max(tornozelo[1], CHAO)]
  return soma(tornozelo, dir(canela + 90), 11)
}

function Cenario({ cena, quadril }: { cena: Cena; quadril: Ponto }) {
  const cor = 'var(--cenario)'
  switch (cena) {
    case 'banco':
    case 'extensora':
      return (
        <g fill={cor}>
          <rect x={quadril[0] - 22} y={quadril[1] + 5} width={44} height={8} rx={3} />
          <rect x={quadril[0] - 20} y={quadril[1] - 56} width={8} height={62} rx={3} />
          <rect x={quadril[0] - 4} y={quadril[1] + 13} width={6} height={CHAO - quadril[1] - 13} />
        </g>
      )
    case 'parede':
      return <rect x={70} y={20} width={6} height={CHAO - 20} fill={cor} />
    case 'parede_frente':
      return <rect x={132} y={0} width={6} height={CHAO} fill={cor} />
    case 'chao':
      return <rect x={20} y={CHAO} width={170} height={4} rx={2} fill={cor} />
    case 'bike':
      return (
        <g stroke={cor} strokeWidth={5} fill="none" strokeLinecap="round">
          <line x1={quadril[0] - 8} y1={quadril[1] + 6} x2={quadril[0] + 10} y2={quadril[1] + 6} />
          <line x1={quadril[0]} y1={quadril[1] + 6} x2={quadril[0] + 32} y2={160} />
          <line x1={quadril[0] + 32} y1={160} x2={quadril[0] + 75} y2={95} />
          <line x1={quadril[0] + 68} y1={92} x2={quadril[0] + 82} y2={92} />
          <circle cx={quadril[0] + 72} cy={150} r={20} />
          <line x1={quadril[0] + 5} y1={CHAO} x2={quadril[0] + 100} y2={CHAO} />
        </g>
      )
    default:
      return null
  }
}

function polia(cena: Cena, cabo: NonNullable<Animacao['cabo']>, quadril: Ponto): Ponto {
  if (cabo === 'alto') return cena === 'banco' ? [quadril[0] + 22, 6] : [150, 6]
  if (cabo === 'meio') return [172, 150]
  return [150, 174]
}

interface Props {
  animacao: Animacao
  cor?: string
  tamanho?: number
  animar?: boolean
  /** duração de um ciclo completo (A → B → A) em segundos */
  ciclo?: number
}

export function Boneco({ animacao, cor = 'var(--destaque)', tamanho = 220, animar = true, ciclo }: Props) {
  const [t, setT] = useState(0.5)
  const ehBike = animacao.cena === 'bike'
  const duracao = ciclo ?? (ehBike ? 1.3 : 3)

  useEffect(() => {
    if (!animar || animacao.isometria) return
    let quadro = 0
    const inicio = performance.now()
    const tick = (agora: number) => {
      setT(((agora - inicio) / 1000 / duracao) % 1)
      quadro = requestAnimationFrame(tick)
    }
    quadro = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(quadro)
  }, [animar, animacao, duracao])

  // vai e volta suave (cosseno): 0 → 1 → 0
  const fase = animacao.isometria ? 0 : ehBike ? 0 : (1 - Math.cos(2 * Math.PI * t)) / 2
  const tVisivel = animar || animacao.isometria ? fase : 0.85 // parado: mostra perto do fim do movimento
  const e = poseInterpolada(animacao, tVisivel)
  const corFraca = 'var(--membro-fundo)'

  let perna = { joelho: e.joelho, pe: e.tornozelo, joelho2: e.joelho2, pe2: e.tornozelo2 }
  if (ehBike) {
    const [l1, l2] = pernasNaBike(e.quadril, 2 * Math.PI * t)
    perna = { joelho: l1.joelho, pe: l1.pe, joelho2: l2.joelho, pe2: l2.pe }
  }
  const pontaPe = ehBike ? soma(perna.pe, [1, 0], 9) : ponta(e.tornozelo, interpCanela(animacao, tVisivel), animacao.cena)
  const pontaPe2 = ehBike ? soma(perna.pe2, [1, 0], 9) : ponta(e.tornozelo2, interpCanela(animacao, tVisivel, true), animacao.cena)

  const linha = (a: Ponto, b: Ponto, c: string, w = 7) => (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />
  )
  const ombro = soma(e.quadril, [(e.pescoco[0] - e.quadril[0]) / COMPR.tronco, (e.pescoco[1] - e.quadril[1]) / COMPR.tronco], COMPR.tronco - 3)

  return (
    <svg viewBox="0 -12 200 200" width={tamanho} height={tamanho} role="img" aria-label="Demonstração do exercício" className="boneco">
      {animacao.cabo && (
        <g>
          <rect x={146} y={-12} width={22} height={CHAO + 12} rx={3} fill="var(--cenario)" opacity={0.55} />
          {(() => {
            const pp = polia(animacao.cena, animacao.cabo, e.quadril)
            const preso = animacao.cabo === 'tornozelo' ? e.tornozelo : e.mao
            return (
              <>
                <circle cx={pp[0]} cy={pp[1]} r={5} fill="var(--cenario)" />
                <line x1={pp[0]} y1={pp[1]} x2={preso[0]} y2={preso[1]} stroke="var(--cabo)" strokeWidth={1.6} />
              </>
            )
          })()}
        </g>
      )}
      {/* o cenário fica parado: usa o quadril da pose inicial */}
      <Cenario cena={animacao.cena} quadril={[animacao.a.x, animacao.a.y]} />
      {!['chao', 'bike'].includes(animacao.cena) && <rect x={10} y={CHAO} width={180} height={3} fill="var(--cenario)" />}

      {/* membros do lado de lá (mais apagados) */}
      {linha(e.quadril, perna.joelho2, corFraca)}
      {linha(perna.joelho2, perna.pe2, corFraca)}
      {linha(perna.pe2, pontaPe2, corFraca, 5)}
      {linha(ombro, e.cotovelo2, corFraca)}
      {linha(e.cotovelo2, e.mao2, corFraca)}

      {/* corpo */}
      {linha(e.quadril, e.pescoco, cor, 9)}
      <circle cx={e.cabeca[0]} cy={e.cabeca[1]} r={9} fill={cor} />
      {linha(e.quadril, perna.joelho, cor)}
      {linha(perna.joelho, perna.pe, cor)}
      {linha(perna.pe, pontaPe, cor, 5)}
      {linha(ombro, e.cotovelo, cor)}
      {linha(e.cotovelo, e.mao, cor)}

      {animacao.cena === 'extensora' && <circle cx={e.tornozelo[0] + 5} cy={e.tornozelo[1] - 2} r={6} fill="var(--cenario)" />}

      {animacao.isometria && animar && (
        <g>
          <circle cx={e.quadril[0]} cy={e.quadril[1] - 20} r={30} fill="none" stroke={cor} strokeWidth={2} className="pulso" />
          <text x={100} y={-1} textAnchor="middle" fontSize={11} fontWeight={700} fill={cor}>SEGURE</text>
        </g>
      )}
    </svg>
  )
}

function interpCanela(anim: Animacao, t: number, lado2 = false): number {
  const a = lado2 ? anim.a.canela2 ?? anim.a.canela : anim.a.canela
  const b = lado2 ? anim.b.canela2 ?? anim.b.canela : anim.b.canela
  return lerp(a, b, t)
}

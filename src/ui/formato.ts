import type { Lado, Nivel, Objetivo } from '../domain/tipos'

export const NOME_OBJETIVO: Record<Objetivo, string> = {
  emagrecer: 'Emagrecer', hipertrofia: 'Ganhar massa muscular', forca: 'Ganhar força',
  condicionamento: 'Condicionamento físico', saude: 'Saúde e bem-estar', reabilitacao: 'Reabilitação',
}

export const DESCRICAO_OBJETIVO: Record<Objetivo, string> = {
  emagrecer: 'Musculação em ritmo ágil + bike no final de cada treino.',
  hipertrofia: 'Séries de 8–12 repetições, carga progressiva.',
  forca: 'Menos repetições, mais carga e descanso maior.',
  condicionamento: 'Circuitos e bike intervalada para fôlego.',
  saude: 'Treino equilibrado e curto, para manter o corpo ativo.',
  reabilitacao: 'Foco total em recuperar articulações com segurança.',
}

export const EMOJI_OBJETIVO: Record<Objetivo, string> = {
  emagrecer: '🔥', hipertrofia: '💪', forca: '🏋️', condicionamento: '🫀', saude: '🌿', reabilitacao: '🩹',
}

export const NOME_NIVEL: Record<Nivel, string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' }
export const NOME_LADO: Record<Lado, string> = { direito: 'direito', esquerdo: 'esquerdo', ambos: 'ambos os lados' }

export const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
export const dataLonga = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })

export const mmss = (segundos: number) => {
  const s = Math.max(0, Math.round(segundos))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const minutos = (segundos: number) => `${Math.round(segundos / 60)} min`

export const AVATARES = ['🧔', '👩', '👨', '👧', '👦', '👵', '👴', '🧑', '👩‍🦱', '👨‍🦲', '🦸', '🐯', '🦊', '🐻', '🐼', '⚡']
export const CORES = ['#ff7a00', '#2dd4bf', '#a78bfa', '#f472b6', '#60a5fa', '#facc15', '#4ade80', '#f87171']

import type { Exercicio, Perfil } from './tipos'

export const idadeDe = (perfil: Pick<Perfil, 'anoNascimento'>, hoje = new Date()): number =>
  hoje.getFullYear() - perfil.anoNascimento

/** Soma do peso das primeiras `placas` placas da torre. */
export function kgDePlacas(placasKg: number[], placas: number): number {
  return placasKg.slice(0, Math.max(0, placas)).reduce((soma, kg) => soma + kg, 0)
}

/** Converte kg para o número de placas mais próximo (mínimo 1, máximo o total da torre). */
export function placasParaKg(placasKg: number[], kg: number): number {
  let melhor = 1
  let menorDiferenca = Infinity
  for (let n = 1; n <= placasKg.length; n++) {
    const diferenca = Math.abs(kgDePlacas(placasKg, n) - kg)
    if (diferenca < menorDiferenca) {
      menorDiferenca = diferenca
      melhor = n
    }
  }
  return melhor
}

/**
 * Estimativa conservadora da carga inicial de um exercício da estação.
 * É só um ponto de partida: a progressão automática corrige depois de 1–2 treinos.
 */
export function cargaInicialKg(ex: Exercicio, perfil: Perfil, fatorExtra = 1): number {
  if (ex.equipamento !== 'estacao' || !ex.coefCarga) return 0
  const fatorNivel = { iniciante: 0.6, intermediario: 1, avancado: 1.3 }[perfil.nivel]
  const membroInferior = ['quadriceps', 'posterior', 'gluteo', 'panturrilha'].includes(ex.grupo)
  const fatorSexo = perfil.sexo === 'F' ? (membroInferior ? 0.8 : 0.65) : 1
  const fatorIdade = idadeDe(perfil) >= 60 ? 0.8 : idadeDe(perfil) < 16 ? 0.6 : 1
  return ex.coefCarga * perfil.pesoKg * fatorNivel * fatorSexo * fatorIdade * fatorExtra
}

// Recursos do próprio navegador: voz (Web Speech API), bipe (Web Audio) e tela sempre ligada (Wake Lock).

let vozPtBr: SpeechSynthesisVoice | undefined
let config = { ativa: true, velocidade: 1.05 }

export function configurarVoz(ativa: boolean, velocidade: number) {
  config = { ativa, velocidade }
}

function escolherVoz() {
  if (!('speechSynthesis' in window)) return
  const vozes = speechSynthesis.getVoices()
  vozPtBr = vozes.find((v) => v.lang === 'pt-BR') ?? vozes.find((v) => v.lang.startsWith('pt'))
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  escolherVoz()
  speechSynthesis.addEventListener('voiceschanged', escolherVoz)
}

export function falar(texto: string, interromper = true) {
  if (!config.ativa || !('speechSynthesis' in window)) return
  if (interromper) speechSynthesis.cancel()
  const fala = new SpeechSynthesisUtterance(texto)
  fala.lang = 'pt-BR'
  fala.rate = config.velocidade
  if (vozPtBr) fala.voice = vozPtBr
  speechSynthesis.speak(fala)
}

let audio: AudioContext | undefined
export function bipe(frequencia = 880, duracaoMs = 160) {
  try {
    audio ??= new AudioContext()
    const osc = audio.createOscillator()
    const ganho = audio.createGain()
    osc.frequency.value = frequencia
    ganho.gain.value = 0.15
    osc.connect(ganho).connect(audio.destination)
    osc.start()
    osc.stop(audio.currentTime + duracaoMs / 1000)
  } catch {
    // sem áudio disponível: segue sem bipe
  }
}

let trava: WakeLockSentinel | undefined
export async function manterTelaLigada(ligar: boolean) {
  try {
    if (ligar && 'wakeLock' in navigator) trava = await navigator.wakeLock.request('screen')
    else { await trava?.release(); trava = undefined }
  } catch {
    // navegador não suporta ou negou: não é crítico
  }
}

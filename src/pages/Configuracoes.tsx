import { useEffect, useState, type ChangeEvent } from 'react'
import { db } from '../data/db'
import { exportarBackup, importarBackup, lerConfig, regenerarPlano, salvarConfig } from '../data/repositorio'
import type { ConfigEquipamento } from '../domain/tipos'
import { Carregando, Topo } from '../ui/comum'
import { configurarVoz, falar } from '../ui/voz'

export function Configuracoes() {
  const [config, setConfig] = useState<ConfigEquipamento>()
  const [placasTexto, setPlacasTexto] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [confirmarImport, setConfirmarImport] = useState<string | null>(null)

  useEffect(() => {
    lerConfig().then((c) => { setConfig(c); setPlacasTexto(c.placasKg.join(', ')) })
  }, [])

  if (!config) return <Carregando />

  const total = config.placasKg.reduce((s, x) => s + x, 0)

  async function salvar(nova: ConfigEquipamento, aviso = 'Ajustes salvos.') {
    setConfig(nova)
    await salvarConfig(nova)
    configurarVoz(nova.voz, nova.velocidadeVoz)
    setMensagem(aviso)
  }

  async function salvarPlacas() {
    const lista = placasTexto.split(/[,;\s]+/).map((x) => Number(x.replace(',', '.'))).filter((x) => x > 0 && x <= 50)
    if (lista.length < 3 || lista.length > 40) return setMensagem('Informe entre 3 e 40 placas (ex.: 5, 5, 5…).')
    await salvar({ ...config!, placasKg: lista }, `Torre salva: ${lista.length} placas, ${lista.reduce((s, x) => s + x, 0)} kg.`)
  }

  async function salvarNiveis(niveis: number) {
    await salvar({ ...config!, niveisBike: niveis })
    // os planos guardam os níveis da bike: refaz para todos
    for (const p of await db.perfis.toArray()) await regenerarPlano(p.id!)
  }

  async function baixarBackup() {
    const blob = await exportarBackup()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `treino-familia-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMensagem('Backup baixado. Guarde o arquivo no Drive ou WhatsApp.')
  }

  async function lerArquivo(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (arquivo.size > 20 * 1024 * 1024) return setMensagem('Arquivo grande demais para ser um backup.')
    setConfirmarImport(await arquivo.text())
    e.target.value = ''
  }

  async function importar() {
    try {
      await importarBackup(confirmarImport!)
      const c = await lerConfig()
      setConfig(c); setPlacasTexto(c.placasKg.join(', '))
      setMensagem('Backup restaurado!')
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : 'Não foi possível ler o backup.')
    }
    setConfirmarImport(null)
  }

  return (
    <>
      <Topo titulo="Ajustes" voltar={false} />
      {mensagem && <div className="aviso info">{mensagem}</div>}

      <div className="cartao">
        <h2>🏋️ Torre de pesos da estação</h2>
        <p className="pequeno">Peso de cada placa, de cima para baixo, separado por vírgula. Padrão: 13 placas de 5 kg (65 kg). Confira no manual da sua Gallant.</p>
        <label className="campo">Placas (kg)
          <input value={placasTexto} onChange={(e) => setPlacasTexto(e.target.value)} inputMode="decimal" />
        </label>
        <div className="linha entre">
          <span className="mudo pequeno">Atual: {config.placasKg.length} placas · {total} kg</span>
          <button className="botao primario" onClick={salvarPlacas}>Salvar torre</button>
        </div>
      </div>

      <div className="cartao">
        <h2>🚴 Bicicleta ergométrica</h2>
        <label className="campo">Quantos níveis de carga tem o painel?
          <select value={config.niveisBike} onChange={(e) => salvarNiveis(Number(e.target.value))}>
            {[4, 6, 8, 10, 12, 16, 20, 24, 32].map((n) => <option key={n} value={n}>{n} níveis</option>)}
          </select>
        </label>
      </div>

      <div className="cartao">
        <h2>🔊 Voz do treinador</h2>
        <label className="linha" style={{ marginBottom: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={config.voz} onChange={(e) => salvar({ ...config, voz: e.target.checked })} style={{ width: 22, minHeight: 22 }} />
          Falar as séries, descansos e fases da bike
        </label>
        <label className="campo">Velocidade da fala: {config.velocidadeVoz.toFixed(2)}×
          <input type="range" min={0.7} max={1.5} step={0.05} value={config.velocidadeVoz}
            onChange={(e) => salvar({ ...config, velocidadeVoz: Number(e.target.value) })} />
        </label>
        <button className="botao" onClick={() => falar('Supino sentado. Série 1 de 3. Doze repetições, quatro placas.')}>▶ Testar voz</button>
      </div>

      <div className="cartao">
        <h2>💾 Backup</h2>
        <p className="pequeno">Os dados ficam só neste aparelho. Faça backup de vez em quando, ou para passar tudo para outro celular. (Vídeos não entram no backup.)</p>
        <div className="linha">
          <button className="botao" onClick={baixarBackup}>⬇️ Baixar backup</button>
          <label className="botao">⬆️ Restaurar backup<input type="file" accept="application/json,.json" onChange={lerArquivo} hidden /></label>
        </div>
        {confirmarImport && (
          <div className="aviso" style={{ marginTop: 12 }}>
            Restaurar <strong>substitui</strong> todos os dados atuais deste aparelho. Continuar?
            <div className="linha" style={{ marginTop: 8 }}>
              <button className="botao perigo" onClick={importar}>Sim, restaurar</button>
              <button className="botao" onClick={() => setConfirmarImport(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </div>

      <div className="cartao">
        <h2>ℹ️ Sobre</h2>
        <p className="pequeno">
          Treino da Família — app pessoal, funciona sem internet. O plano é gerado por regras fixas (sem IA), com base no objetivo,
          no nível, nas lesões e no equipamento de casa. É educativo e não substitui médico ou fisioterapeuta:
          leve o relatório nas consultas.
        </p>
      </div>
    </>
  )
}

import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Inicio } from './pages/Inicio'
import { PerfilForm } from './pages/PerfilForm'
import { Painel } from './pages/Painel'
import { PlanoView } from './pages/PlanoView'
import { Catalogo } from './pages/Catalogo'
import { ComoFazer } from './pages/ComoFazer'
import { TreinoPage } from './pages/treino/TreinoPage'
import { Historico } from './pages/Historico'
import { Relatorio } from './pages/Relatorio'
import { Configuracoes } from './pages/Configuracoes'
import { lerConfig } from './data/repositorio'
import { configurarVoz } from './ui/voz'

// HashRouter (#/rota) funciona em qualquer hospedagem estática e offline, sem configurar servidor.

function Navegacao() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/treino') || pathname.endsWith('/relatorio')) return null
  return (
    <nav className="rodape-nav">
      <NavLink to="/" end><span>🏠</span>Família</NavLink>
      <NavLink to="/exercicios"><span>📖</span>Exercícios</NavLink>
      <NavLink to="/config"><span>⚙️</span>Ajustes</NavLink>
    </nav>
  )
}

export default function App() {
  useEffect(() => {
    lerConfig().then((c) => configurarVoz(c.voz, c.velocidadeVoz))
  }, [])

  return (
    <HashRouter>
      <div className="app">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/perfil/novo" element={<PerfilForm />} />
          <Route path="/perfil/:id/editar" element={<PerfilForm />} />
          <Route path="/p/:id" element={<Painel />} />
          <Route path="/p/:id/plano" element={<PlanoView />} />
          <Route path="/p/:id/historico" element={<Historico />} />
          <Route path="/p/:id/relatorio" element={<Relatorio />} />
          <Route path="/exercicios" element={<Catalogo />} />
          <Route path="/exercicio/:id" element={<ComoFazer />} />
          <Route path="/treino" element={<TreinoPage />} />
          <Route path="/config" element={<Configuracoes />} />
          <Route path="*" element={<Inicio />} />
        </Routes>
      </div>
      <Navegacao />
    </HashRouter>
  )
}

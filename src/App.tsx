import { useState } from 'react'
import MultiChannelLeniaCanvas from './components/MultiChannelLeniaCanvas'

function App() {
  const [fps, setFps] = useState(0)
  const [generation, setGeneration] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [cellCount, setCellCount] = useState(0)
  const [species, setSpecies] = useState(7)

  return (
    <div className="app">
      <header className="header">
        <h1>LENIA LAB</h1>
        <p className="subtitle">ARTIFICIAL LIFE SIMULATION SYSTEM</p>
      </header>

      <div className="main-container">
        <aside className="panel left-panel">
          <h2>Species Selection</h2>

          <div className="control-group">
            <label>Species</label>
            <select
              value={species}
              onChange={(e) => setSpecies(parseInt(e.target.value))}
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '14px',
                background: 'rgba(0, 0, 0, 0.3)',
                color: '#0ff',
                border: '1px solid rgba(0, 255, 255, 0.3)',
                borderRadius: '4px'
              }}
            >
              <option value={0}>Species 0 - VT049W Tessellatium (highly reproductive)</option>
              <option value={1}>Species 1 - Z18A9R Tessellatium (moderately reproductive)</option>
              <option value={2}>Species 2 - G6G6CR Ciliatium</option>
              <option value={3}>Species 3 - Tri-color ghosts</option>
              <option value={4}>Species 4 - KH97WU Tessellatium (slightly reproductive)</option>
              <option value={5}>Species 5 - XEH4YR Tessellatium (explosive)</option>
              <option value={6}>Species 6 - HAESRE Tessellatium (zigzaging)</option>
              <option value={7}>Species 7 - GDNQYX Tessellatium (stable)</option>
              <option value={8}>Species 8 - 5N7KKM Tessellatium (stable)</option>
              <option value={9}>Species 9 - Y3CS55 fast emitter</option>
            </select>
          </div>

          <button onClick={() => setIsRunning(!isRunning)}>
            {isRunning ? '⏸ PAUSE' : '▶ START'}
          </button>

          <button className="secondary" onClick={() => (window as any).__leniaReset?.()}>
            ⟲ RESET
          </button>
          <button className="secondary" onClick={() => (window as any).__leniaRandomize?.()}>
            🎲 RANDOMIZE
          </button>

          <h2 style={{marginTop: '30px'}}>Quick Species</h2>
          <button className="preset-button" onClick={() => setSpecies(7)}>
            Stable (Default)
          </button>
          <button className="preset-button" onClick={() => setSpecies(3)}>
            Ghosts
          </button>
          <button className="preset-button" onClick={() => setSpecies(5)}>
            Explosive
          </button>
          <button className="preset-button" onClick={() => setSpecies(9)}>
            Fast Emitter
          </button>
        </aside>

        <main className="canvas-container">
          <MultiChannelLeniaCanvas
            width={800}
            height={800}
            isRunning={isRunning}
            species={species}
            onFpsUpdate={setFps}
            onGenerationUpdate={setGeneration}
            onCellCountUpdate={setCellCount}
          />
        </main>

        <aside className="panel right-panel">
          <h2>Statistics</h2>

          <div className="stat-item">
            <span className="stat-label">FPS</span>
            <span className="stat-value">{fps.toFixed(1)}</span>
          </div>

          <div className="stat-item">
            <span className="stat-label">Generation</span>
            <span className="stat-value">{generation}</span>
          </div>

          <div className="stat-item">
            <span className="stat-label">Active Cells</span>
            <span className="stat-value">{cellCount}</span>
          </div>

          <div className="stat-item">
            <span className="stat-label">Status</span>
            <span className="stat-value">{isRunning ? 'ACTIVE' : 'PAUSED'}</span>
          </div>

          <h2 style={{marginTop: '30px'}}>Info</h2>
          <p className="info-text">
            Multi-channel Lenia with RGB channels. Each species has unique
            behaviors and patterns. This implementation features 10 different
            species with complex multi-ring kernels and inter-channel interactions.
          </p>

          <h2 style={{marginTop: '30px'}}>Controls</h2>
          <ul className="controls-list">
            <li>Click to spawn patterns</li>
            <li>Drag to paint life</li>
            <li>Select different species</li>
            <li>Watch interactions evolve</li>
          </ul>
        </aside>
      </div>
    </div>
  )
}

export default App

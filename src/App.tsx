import { useState } from 'react'
import LeniaCanvas from './components/LeniaCanvas'

function App() {
  const [fps, setFps] = useState(0)
  const [generation, setGeneration] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [cellCount, setCellCount] = useState(0)

  const [growthMu, setGrowthMu] = useState(0.14)
  const [growthSigma, setGrowthSigma] = useState(0.015)
  const [kernelRadius, setKernelRadius] = useState(13)
  const [dt, setDt] = useState(0.1)  // dt = 1/T where T is time resolution

  return (
    <div className="app">
      <header className="header">
        <h1>LENIA LAB</h1>
        <p className="subtitle">ARTIFICIAL LIFE SIMULATION SYSTEM</p>
      </header>

      <div className="main-container">
        <aside className="panel left-panel">
          <h2>Parameters</h2>

          <div className="control-group">
            <label>Growth μ (mu)</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.001"
              value={growthMu}
              onChange={(e) => setGrowthMu(parseFloat(e.target.value))}
            />
            <div className="value-display">{growthMu.toFixed(3)}</div>
          </div>

          <div className="control-group">
            <label>Growth σ (sigma)</label>
            <input
              type="range"
              min="0.001"
              max="0.1"
              step="0.001"
              value={growthSigma}
              onChange={(e) => setGrowthSigma(parseFloat(e.target.value))}
            />
            <div className="value-display">{growthSigma.toFixed(3)}</div>
          </div>

          <div className="control-group">
            <label>Kernel Radius</label>
            <input
              type="range"
              min="3"
              max="30"
              step="1"
              value={kernelRadius}
              onChange={(e) => setKernelRadius(parseInt(e.target.value))}
            />
            <div className="value-display">{kernelRadius}</div>
          </div>

          <div className="control-group">
            <label>Time Step (dt)</label>
            <input
              type="range"
              min="0.01"
              max="0.3"
              step="0.01"
              value={dt}
              onChange={(e) => setDt(parseFloat(e.target.value))}
            />
            <div className="value-display">{dt.toFixed(2)}</div>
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

          <h2 style={{marginTop: '30px'}}>Presets</h2>
          <button className="preset-button" onClick={() => {
            setGrowthMu(0.15)
            setGrowthSigma(0.014)
            setKernelRadius(13)
            setDt(0.1)
          }}>Orbium Unicaudatus</button>
          <button className="preset-button" onClick={() => {
            setGrowthMu(0.14)
            setGrowthSigma(0.015)
            setKernelRadius(13)
            setDt(0.1)
          }}>Classic</button>
          <button className="preset-button" onClick={() => {
            setGrowthMu(0.135)
            setGrowthSigma(0.0175)
            setKernelRadius(13)
            setDt(0.1)
          }}>Smooth</button>
        </aside>

        <main className="canvas-container">
          <LeniaCanvas
            width={800}
            height={800}
            isRunning={isRunning}
            growthMu={growthMu}
            growthSigma={growthSigma}
            kernelRadius={kernelRadius}
            dt={dt}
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
            Lenia is a continuous cellular automaton that creates beautiful,
            life-like patterns and behaviors. This implementation uses the
            official Lenia kernel and growth functions.
          </p>

          <h2 style={{marginTop: '30px'}}>Controls</h2>
          <ul className="controls-list">
            <li>Click to spawn creatures</li>
            <li>Drag to paint life</li>
            <li>Adjust μ and σ carefully</li>
            <li>Try presets first</li>
          </ul>
        </aside>
      </div>
    </div>
  )
}

export default App

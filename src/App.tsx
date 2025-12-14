import { useState, useEffect } from 'react'
import MultiChannelLeniaCanvas from './components/MultiChannelLeniaCanvas'
import './App.css'

const SPECIES_DATA = [
  { id: 0, name: 'VT049W', desc: 'Tessellatium (highly reproductive)' },
  { id: 1, name: 'Z18A9R', desc: 'Tessellatium (moderately reproductive)' },
  { id: 2, name: 'G6G6CR', desc: 'Ciliatium' },
  { id: 3, name: 'Ghosts', desc: 'Tri-color ghosts' },
  { id: 4, name: 'KH97WU', desc: 'Tessellatium (slightly reproductive)' },
  { id: 5, name: 'XEH4YR', desc: 'Tessellatium (explosive)' },
  { id: 6, name: 'HAESRE', desc: 'Tessellatium (zigzaging)' },
  { id: 7, name: 'GDNQYX', desc: 'Tessellatium (stable)' },
  { id: 8, name: '5N7KKM', desc: 'Tessellatium (stable)' },
  { id: 9, name: 'Y3CS55', desc: 'Fast emitter' },
]

const SIDEBAR_WIDTH = 320
const TOP_BAR_HEIGHT = 40
const MOBILE_BREAKPOINT = 768

function App() {
  const [fps, setFps] = useState(0)
  const [generation, setGeneration] = useState(0)
  const [isRunning, setIsRunning] = useState(true)
  const [species, setSpecies] = useState(7)
  const [showParams, setShowParams] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 800 })

  useEffect(() => {
    const updateLayout = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT
      setIsMobile(mobile)
      
      if (mobile) {
        // Full screen on mobile
        setCanvasSize({
          width: window.innerWidth,
          height: window.innerHeight - TOP_BAR_HEIGHT
        })
      } else {
        // Desktop with sidebar
        const availableWidth = window.innerWidth - SIDEBAR_WIDTH
        const availableHeight = window.innerHeight - TOP_BAR_HEIGHT
        setCanvasSize({
          width: Math.max(400, availableWidth),
          height: Math.max(300, availableHeight)
        })
      }
    }

    updateLayout()
    window.addEventListener('resize', updateLayout)
    return () => window.removeEventListener('resize', updateLayout)
  }, [])

  const handleReset = () => {
    (window as any).__leniaReset?.()
  }

  const handleRandomize = () => {
    (window as any).__leniaRandomize?.()
  }

  const handleSpeciesChange = (id: number) => {
    setSpecies(id)
    setShowDropdown(false)
  }

  const currentSpecies = SPECIES_DATA.find(s => s.id === species)

  return (
    <div className="app">
      <div className="top-bar">
        <div className="title">LENIA</div>
        
        {isMobile ? (
          <div className="species-dropdown">
            <button 
              className="dropdown-toggle"
              onClick={() => setShowDropdown(!showDropdown)}
            >
              {currentSpecies?.name} ▼
            </button>
            {showDropdown && (
              <div className="dropdown-menu">
                {SPECIES_DATA.map(s => (
                  <div
                    key={s.id}
                    className={`dropdown-item ${species === s.id ? 'active' : ''}`}
                    onClick={() => handleSpeciesChange(s.id)}
                  >
                    <span className="dropdown-name">{s.name}</span>
                    <span className="dropdown-desc">{s.desc}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        <div className="controls">
          <button
            className={isRunning ? 'btn-active' : ''}
            onClick={() => setIsRunning(!isRunning)}
            title={isRunning ? 'Pause simulation' : 'Run simulation'}
          >
            {isRunning ? '❚❚' : '▶'}
          </button>
          <button onClick={handleReset} title="Reset to initial state">
            ⟲
          </button>
          {!isMobile && (
            <button onClick={handleRandomize}>[RAND]</button>
          )}
        </div>

        {!isMobile && (
          <div className="stats">
            <span>FPS: {fps.toFixed(0)}</span>
            <span>GEN: {generation}</span>
          </div>
        )}
      </div>

      <div className="main-content">
        <div className="canvas-area">
          <MultiChannelLeniaCanvas
            width={canvasSize.width}
            height={canvasSize.height}
            isRunning={isRunning}
            species={species}
            isMobile={isMobile}
            onFpsUpdate={setFps}
            onGenerationUpdate={setGeneration}
            onCellCountUpdate={() => {}}
          />
          {!isMobile && (
            <div className="canvas-hint">
              SHIFT+DRAG: PAN | SCROLL: ZOOM | CLICK: ADD
            </div>
          )}
        </div>

        {!isMobile && (
          <div className="sidebar">
            <div className="section">
              <div className="section-title">SPECIES</div>
              <div className="species-list">
                {SPECIES_DATA.map(s => (
                  <div
                    key={s.id}
                    className={`species-item ${species === s.id ? 'active' : ''}`}
                    onClick={() => setSpecies(s.id)}
                  >
                    <span className="species-id">{s.id}</span>
                    <div className="species-info">
                      <div className="species-name">{s.name}</div>
                      <div className="species-desc">{s.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="section">
              <div
                className="section-title clickable"
                onClick={() => setShowParams(!showParams)}
              >
                PARAMETERS {showParams ? '[-]' : '[+]'}
              </div>
              {showParams && (
                <div className="params-info">
                  <div className="param-note">
                    Species parameters are pre-configured in the shader.
                    Each species has 15 unique kernels with:
                  </div>
                  <div className="param-list">
                    <div className="param-item">
                      <strong>R</strong>: Kernel radius ({species === 3 ? '10' : '12'})
                    </div>
                    <div className="param-item">
                      <strong>T</strong>: Time resolution ({species === 3 ? '10' : '2'})
                    </div>
                    <div className="param-item">
                      <strong>betaLen</strong>: Kernel ring count (1-3)
                    </div>
                    <div className="param-item">
                      <strong>beta0-2</strong>: Ring heights
                    </div>
                    <div className="param-item">
                      <strong>μ</strong>: Growth center (15 kernels)
                    </div>
                    <div className="param-item">
                      <strong>σ</strong>: Growth width (15 kernels)
                    </div>
                    <div className="param-item">
                      <strong>η</strong>: Growth strength (15 kernels)
                    </div>
                    <div className="param-item">
                      <strong>relR</strong>: Relative radius (15 kernels)
                    </div>
                    <div className="param-item">
                      <strong>src/dst</strong>: Channel routing (RGB)
                    </div>
                  </div>
                  <div className="param-note" style={{marginTop: '12px'}}>
                    All parameters are stored as mat4 (4×4 matrices)
                    in the GLSL shader for each species.
                  </div>
                </div>
              )}
            </div>

            <div className="section">
              <div className="section-title">INFO</div>
              <div className="info-text">
                Multi-channel Lenia is a continuous
                cellular automaton with RGB channels.

                Each species exhibits unique behaviors
                through inter-channel interactions and
                multi-ring kernel convolutions.

                Based on the work of Bert Wang-Chak Chan.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App

import { useEffect, useRef, useState } from 'react'
import { LeniaSim } from '../lenia/LeniaSim'

interface LeniaCanvasProps {
  width: number
  height: number
  isRunning: boolean
  growthMu: number
  growthSigma: number
  kernelRadius: number
  dt: number
  onFpsUpdate: (fps: number) => void
  onGenerationUpdate: (gen: number) => void
  onCellCountUpdate: (count: number) => void
  onReset?: () => void
  onRandomize?: () => void
}

function LeniaCanvas({
  width,
  height,
  isRunning,
  growthMu,
  growthSigma,
  kernelRadius,
  dt,
  onFpsUpdate,
  onGenerationUpdate,
  onCellCountUpdate,
  onReset: _onReset,
  onRandomize: _onRandomize
}: LeniaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simulationRef = useRef<LeniaSim | null>(null)
  const [isMouseDown, setIsMouseDown] = useState(false)

  // Initialize simulation
  useEffect(() => {
    if (!canvasRef.current) return

    const simulation = new LeniaSim(canvasRef.current, 512)

    try {
      simulation.init()
      simulation.onFpsUpdate(onFpsUpdate)
      simulation.onGenerationUpdate(onGenerationUpdate)
    } catch (error) {
      console.error('Failed to initialize Lenia simulation:', error)
      return
    }

    simulationRef.current = simulation as LeniaSim

    // Expose reset and randomize functions to window for button access
    const simInstance: LeniaSim = simulation
    ;(window as any).__leniaReset = () => simInstance.reset()
    ;(window as any).__leniaRandomize = () => simInstance.randomize()

    return () => {
      simulation.destroy()
      simulationRef.current = null
    }
  }, [])

  // Update parameters with debouncing to prevent slider blocking
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (simulationRef.current) {
        simulationRef.current.setParams({
          dt,
          growthMu,
          growthSigma,
          kernelRadius
        })
      }
    }, 50) // 50ms debounce

    return () => clearTimeout(timeoutId)
  }, [dt, growthMu, growthSigma, kernelRadius])

  // Control running state
  useEffect(() => {
    if (simulationRef.current) {
      if (isRunning) {
        simulationRef.current.start()
      } else {
        simulationRef.current.stop()
      }
    }
  }, [isRunning])

  // Mouse interaction - add creatures
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsMouseDown(true)
    addCreatureAtMouse(e)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isMouseDown) {
      addCreatureAtMouse(e)
    }
  }

  const handleMouseUp = () => {
    setIsMouseDown(false)
  }

  const handleMouseLeave = () => {
    setIsMouseDown(false)
  }

  const addCreatureAtMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !simulationRef.current) return

    const rect = canvasRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    simulationRef.current.addCreatureAt(x, y)
  }

  // Mock cell count (WebGL doesn't easily report this without readback)
  useEffect(() => {
    onCellCountUpdate(0) // Could implement GPU readback if needed
  }, [])

  return (
    <canvas
      ref={canvasRef}
      id="lenia-canvas"
      width={width}
      height={height}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        cursor: 'crosshair'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    />
  )
}

export default LeniaCanvas

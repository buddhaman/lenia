import { useEffect, useRef, useState } from 'react'
import { MultiChannelLeniaSim } from '../lenia/MultiChannelLeniaSim'

interface MultiChannelLeniaCanvasProps {
  width: number
  height: number
  isRunning: boolean
  species: number
  onFpsUpdate: (fps: number) => void
  onGenerationUpdate: (gen: number) => void
  onCellCountUpdate: (count: number) => void
}

function MultiChannelLeniaCanvas({
  width,
  height,
  isRunning,
  species,
  onFpsUpdate,
  onGenerationUpdate,
  onCellCountUpdate
}: MultiChannelLeniaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simulationRef = useRef<MultiChannelLeniaSim | null>(null)
  const [isMouseDown, setIsMouseDown] = useState(false)

  useEffect(() => {
    if (!canvasRef.current) return

    const simulation = new MultiChannelLeniaSim(canvasRef.current, 512)

    try {
      simulation.init()
      simulation.onFpsUpdate(onFpsUpdate)
      simulation.onGenerationUpdate(onGenerationUpdate)
    } catch (error) {
      console.error('Failed to initialize Multi-Channel Lenia simulation:', error)
      return
    }

    simulationRef.current = simulation as MultiChannelLeniaSim

    const simInstance: MultiChannelLeniaSim = simulation
    ;(window as any).__leniaReset = () => simInstance.reset()
    ;(window as any).__leniaRandomize = () => simInstance.randomize()

    return () => {
      simulation.destroy()
      simulationRef.current = null
    }
  }, [])

  useEffect(() => {
    if (simulationRef.current) {
      simulationRef.current.setParams({ species })
    }
  }, [species])

  useEffect(() => {
    if (simulationRef.current) {
      if (isRunning) {
        simulationRef.current.start()
      } else {
        simulationRef.current.stop()
      }
    }
  }, [isRunning])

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

  useEffect(() => {
    onCellCountUpdate(0)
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

export default MultiChannelLeniaCanvas

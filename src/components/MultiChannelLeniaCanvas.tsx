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
  const [isPanning, setIsPanning] = useState(false)
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 })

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
    ;(window as any).__leniaShowBounds = () => simInstance.showCameraBounds()

    // Add wheel listener with {passive: false} to allow preventDefault
    const canvas = canvasRef.current
    const wheelHandler = (e: WheelEvent) => {
      e.preventDefault()
      if (!simulationRef.current) return

      const camera = simulationRef.current.getCamera()
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1
      const newZoom = Math.max(0.1, Math.min(10, camera.zoom * zoomFactor))
      simulationRef.current.setCamera({ zoom: newZoom })
    }
    canvas.addEventListener('wheel', wheelHandler, { passive: false })

    return () => {
      canvas.removeEventListener('wheel', wheelHandler)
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
    if (e.shiftKey || e.button === 1) {
      // Pan mode with shift or middle mouse
      setIsPanning(true)
      setLastMousePos({ x: e.clientX, y: e.clientY })
    } else {
      // Add creature mode
      setIsMouseDown(true)
      addCreatureAtMouse(e)
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanning && simulationRef.current) {
      // Calculate mouse movement in screen space
      const dx = (e.clientX - lastMousePos.x) / width
      const dy = (e.clientY - lastMousePos.y) / height

      // Standard map dragging: drag right reveals left, drag down reveals above
      // Drag right (dx > 0) → see left → camera.x decreases
      // Drag down (dy > 0) → see above → camera.y increases
      const camera = simulationRef.current.getCamera()
      simulationRef.current.setCamera({
        x: camera.x - dx / camera.zoom,
        y: camera.y + dy / camera.zoom
      })
      setLastMousePos({ x: e.clientX, y: e.clientY })
    } else if (isMouseDown) {
      addCreatureAtMouse(e)
    }
  }

  const handleMouseUp = () => {
    setIsMouseDown(false)
    setIsPanning(false)
  }

  const handleMouseLeave = () => {
    setIsMouseDown(false)
    setIsPanning(false)
  }


  const addCreatureAtMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !simulationRef.current) return

    const rect = canvasRef.current.getBoundingClientRect()

    // Get mouse position in canvas pixels
    const canvasX = e.clientX - rect.left
    const canvasY = e.clientY - rect.top

    // Convert to world coordinates [0, 1]
    console.log('Canvas click:', canvasX, canvasY);
    const world = simulationRef.current.screenToWorld(canvasX, canvasY, rect.width, rect.height)

    // Convert world coordinates to grid coordinates (512x512)
    const gridSize = 512
    const gridX = world.x * gridSize
    const gridY = world.y * gridSize

    console.log('Grid coords:', gridX, gridY);

    simulationRef.current.addCreatureAt(gridX, gridY)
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
        cursor: isPanning ? 'grabbing' : isMouseDown ? 'crosshair' : 'default'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    />
  )
}

export default MultiChannelLeniaCanvas

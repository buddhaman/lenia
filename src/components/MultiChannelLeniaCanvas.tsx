import { useEffect, useRef, useState, useCallback } from 'react'
import { MultiChannelLeniaSim } from '../lenia/MultiChannelLeniaSim'

interface MultiChannelLeniaCanvasProps {
  width: number
  height: number
  isRunning: boolean
  species: number
  isMobile: boolean
  onFpsUpdate: (fps: number) => void
  onGenerationUpdate: (gen: number) => void
  onCellCountUpdate: (count: number) => void
}

function MultiChannelLeniaCanvas({
  width,
  height,
  isRunning,
  species,
  isMobile,
  onFpsUpdate,
  onGenerationUpdate,
  onCellCountUpdate
}: MultiChannelLeniaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simulationRef = useRef<MultiChannelLeniaSim | null>(null)
  const [isMouseDown, setIsMouseDown] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 })
  
  // Touch state
  const touchStateRef = useRef({
    lastTouches: [] as { x: number; y: number }[],
    lastPinchDist: 0,
    isPinching: false,
    isTouchPanning: false,
    touchStartTime: 0,
    touchStartPos: { x: 0, y: 0 }
  })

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

  // Calculate distance between two touch points
  const getTouchDistance = (touches: React.TouchList | { x: number; y: number }[]) => {
    if (Array.isArray(touches)) {
      if (touches.length < 2) return 0
      const dx = touches[1].x - touches[0].x
      const dy = touches[1].y - touches[0].y
      return Math.sqrt(dx * dx + dy * dy)
    }
    if (touches.length < 2) return 0
    const dx = touches[1].clientX - touches[0].clientX
    const dy = touches[1].clientY - touches[0].clientY
    return Math.sqrt(dx * dx + dy * dy)
  }

  // Get center point of touches
  const getTouchCenter = (touches: React.TouchList) => {
    if (touches.length === 1) {
      return { x: touches[0].clientX, y: touches[0].clientY }
    }
    return {
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2
    }
  }

  // Touch handlers
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const state = touchStateRef.current
    
    if (e.touches.length === 1) {
      // Single touch - could be tap to add creature or start of pan
      state.touchStartTime = Date.now()
      state.touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      state.lastTouches = [{ x: e.touches[0].clientX, y: e.touches[0].clientY }]
      state.isTouchPanning = false
      state.isPinching = false
    } else if (e.touches.length === 2) {
      // Two fingers - pinch/zoom or pan
      state.isPinching = true
      state.isTouchPanning = true
      state.lastPinchDist = getTouchDistance(e.touches)
      state.lastTouches = [
        { x: e.touches[0].clientX, y: e.touches[0].clientY },
        { x: e.touches[1].clientX, y: e.touches[1].clientY }
      ]
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    if (!simulationRef.current || !canvasRef.current) return
    
    const state = touchStateRef.current
    const camera = simulationRef.current.getCamera()

    if (e.touches.length === 1 && !state.isPinching) {
      // Single finger drag - pan
      const dx = e.touches[0].clientX - state.lastTouches[0].x
      const dy = e.touches[0].clientY - state.lastTouches[0].y
      
      // Check if we've moved enough to count as panning (not a tap)
      const totalDx = e.touches[0].clientX - state.touchStartPos.x
      const totalDy = e.touches[0].clientY - state.touchStartPos.y
      if (Math.abs(totalDx) > 10 || Math.abs(totalDy) > 10) {
        state.isTouchPanning = true
      }

      if (state.isTouchPanning) {
        simulationRef.current.setCamera({
          x: camera.x - (dx / width) / camera.zoom,
          y: camera.y + (dy / height) / camera.zoom
        })
      }

      state.lastTouches = [{ x: e.touches[0].clientX, y: e.touches[0].clientY }]
    } else if (e.touches.length === 2) {
      // Two finger gesture - pinch zoom + pan
      state.isPinching = true
      
      // Handle zoom
      const currentDist = getTouchDistance(e.touches)
      if (state.lastPinchDist > 0) {
        const zoomFactor = currentDist / state.lastPinchDist
        const newZoom = Math.max(0.1, Math.min(10, camera.zoom * zoomFactor))
        simulationRef.current.setCamera({ zoom: newZoom })
      }
      state.lastPinchDist = currentDist

      // Handle pan (move based on center point)
      const currentCenter = getTouchCenter(e.touches)
      if (state.lastTouches.length === 2) {
        const lastCenter = {
          x: (state.lastTouches[0].x + state.lastTouches[1].x) / 2,
          y: (state.lastTouches[0].y + state.lastTouches[1].y) / 2
        }
        const dx = currentCenter.x - lastCenter.x
        const dy = currentCenter.y - lastCenter.y
        
        simulationRef.current.setCamera({
          x: camera.x - (dx / width) / camera.zoom,
          y: camera.y + (dy / height) / camera.zoom
        })
      }

      state.lastTouches = [
        { x: e.touches[0].clientX, y: e.touches[0].clientY },
        { x: e.touches[1].clientX, y: e.touches[1].clientY }
      ]
    }
  }, [width, height])

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const state = touchStateRef.current

    // Check if it was a quick tap (not a pan/pinch)
    if (e.touches.length === 0 && !state.isTouchPanning && !state.isPinching) {
      const tapDuration = Date.now() - state.touchStartTime
      if (tapDuration < 300) {
        // It's a tap - add creature
        addCreatureAtPosition(state.touchStartPos.x, state.touchStartPos.y)
      }
    }

    // Reset state when all fingers lifted
    if (e.touches.length === 0) {
      state.isPinching = false
      state.isTouchPanning = false
      state.lastPinchDist = 0
      state.lastTouches = []
    } else if (e.touches.length === 1) {
      // Went from 2 fingers to 1
      state.isPinching = false
      state.lastTouches = [{ x: e.touches[0].clientX, y: e.touches[0].clientY }]
    }
  }, [])

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.shiftKey || e.button === 1) {
      setIsPanning(true)
      setLastMousePos({ x: e.clientX, y: e.clientY })
    } else {
      setIsMouseDown(true)
      addCreatureAtMouse(e)
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanning && simulationRef.current) {
      const dx = (e.clientX - lastMousePos.x) / width
      const dy = (e.clientY - lastMousePos.y) / height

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

  const addCreatureAtPosition = (clientX: number, clientY: number) => {
    if (!canvasRef.current || !simulationRef.current) return

    const rect = canvasRef.current.getBoundingClientRect()
    const canvasX = clientX - rect.left
    const canvasY = clientY - rect.top

    const world = simulationRef.current.screenToWorld(canvasX, canvasY, rect.width, rect.height)
    const gridSize = 512
    const gridX = world.x * gridSize
    const gridY = world.y * gridSize

    simulationRef.current.addCreatureAt(gridX, gridY)
  }

  const addCreatureAtMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    addCreatureAtPosition(e.clientX, e.clientY)
  }

  useEffect(() => {
    onCellCountUpdate(0)
  }, [])

  // Prevent default touch behaviors on the canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const preventDefaults = (e: TouchEvent) => {
      e.preventDefault()
    }

    canvas.addEventListener('touchstart', preventDefaults, { passive: false })
    canvas.addEventListener('touchmove', preventDefaults, { passive: false })
    canvas.addEventListener('touchend', preventDefaults, { passive: false })

    return () => {
      canvas.removeEventListener('touchstart', preventDefaults)
      canvas.removeEventListener('touchmove', preventDefaults)
      canvas.removeEventListener('touchend', preventDefaults)
    }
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
        cursor: isPanning ? 'grabbing' : isMouseDown ? 'crosshair' : 'default',
        touchAction: 'none'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    />
  )
}

export default MultiChannelLeniaCanvas

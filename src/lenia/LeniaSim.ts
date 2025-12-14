// Shader sources inlined to avoid import issues
const vertexShaderSource = `
attribute vec2 position;
varying vec2 vUV;

void main() {
  vUV = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`

const updateShaderSource = `
precision highp float;

uniform sampler2D uState;
uniform float uDt;
uniform float uGrowthMu;
uniform float uGrowthSigma;
uniform int uKernelRadius;
uniform vec2 uResolution;

varying vec2 vUV;

void main() {
  vec2 texelSize = 1.0 / uResolution;
  vec2 p = vUV;

  float sum = 0.0;
  float kernelSum = 0.0;

  // Convolve with kernel
  int radius = uKernelRadius;
  for (int dy = -32; dy <= 32; dy++) {
    if (dy < -radius || dy > radius) continue;

    for (int dx = -32; dx <= 32; dx++) {
      if (dx < -radius || dx > radius) continue;

      // Calculate distance for radial kernel
      float dist = sqrt(float(dx * dx + dy * dy));

      // Smooth polynomial kernel (works well for Lenia)
      float normalizedDist = dist / float(radius);
      float kernelValue = 0.0;

      if (normalizedDist <= 1.0) {
        // Polynomial kernel: K(r) = (4r(1-r))^4 for Lenia
        // This is the standard kernel shape used in Lenia research
        float temp = 4.0 * normalizedDist * (1.0 - normalizedDist);
        kernelValue = temp * temp * temp * temp; // raise to power of 4
      }

      // Sample with wrapping
      vec2 samplePos = p + vec2(float(dx), float(dy)) * texelSize;
      samplePos = fract(samplePos); // Wrap around edges

      float cellValue = texture2D(uState, samplePos).r;
      sum += cellValue * kernelValue;
      kernelSum += kernelValue;
    }
  }

  // Normalize convolution
  if (kernelSum > 0.0) {
    sum /= kernelSum;
  }

  // Growth function: G(u) = 2 * exp(-r^2 / k) - 1, where k = 2 * sigma^2
  // This matches the official Lenia implementation
  float r = abs(sum - uGrowthMu);
  float k = 2.0 * uGrowthSigma * uGrowthSigma;
  float growth = 2.0 * exp(-(r * r) / k) - 1.0;

  // Get current state
  float current = texture2D(uState, p).r;

  // Update: A(t+1) = clip(A(t) + G(U) * dt, 0, 1)
  // Official Lenia: field = field + growth / T, where T=10 (time resolution)
  // Our dt = 1/T, so dt=0.1 means T=10
  float next = clamp(current + growth * uDt, 0.0, 1.0);

  gl_FragColor = vec4(next, next, next, 1.0);
}
`

const displayShaderSource = `
precision highp float;

uniform sampler2D uState;
varying vec2 vUV;

void main() {
  float value = texture2D(uState, vUV).r;

  // Cyan to magenta gradient coloring
  vec3 color;
  if (value < 0.001) {
    color = vec3(0.02, 0.02, 0.05); // Dark background
  } else {
    // Create a vibrant color gradient
    float t = value;
    color = mix(
      vec3(0.0, 0.8, 1.0),  // Cyan
      vec3(1.0, 0.0, 1.0),  // Magenta
      t
    );

    // Add some glow
    color += vec3(0.1, 0.1, 0.2) * value;
  }

  gl_FragColor = vec4(color, 1.0);
}
`

export interface LeniaParams {
  dt: number
  growthMu: number
  growthSigma: number
  kernelRadius: number
}

export class LeniaSim {
  private gl: WebGL2RenderingContext
  private canvas: HTMLCanvasElement
  private gridSize: number

  // Textures for ping-pong
  private stateTextures: WebGLTexture[] = []
  private framebuffers: WebGLFramebuffer[] = []
  private currentIndex = 0

  // Shader programs
  private updateProgram: WebGLProgram | null = null
  private displayProgram: WebGLProgram | null = null

  // Vertex buffer for fullscreen quad
  private quadBuffer: WebGLBuffer | null = null

  // Parameters
  private params: LeniaParams = {
    dt: 0.1,
    growthMu: 0.15,
    growthSigma: 0.015,
    kernelRadius: 13
  }

  private animationId: number | null = null
  private isRunning = false

  // FPS tracking
  private lastFrameTime = 0
  private fpsCallback?: (fps: number) => void
  private generationCallback?: (gen: number) => void
  private generation = 0

  constructor(canvas: HTMLCanvasElement, gridSize = 512) {
    this.canvas = canvas
    this.gridSize = gridSize

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: false
    })

    if (!gl) {
      throw new Error('WebGL2 not supported')
    }

    this.gl = gl
  }

  private compileShader(source: string, type: number): WebGLShader {
    const shader = this.gl.createShader(type)!
    this.gl.shaderSource(shader, source)
    this.gl.compileShader(shader)

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader)
      throw new Error(`Shader compilation failed: ${info}`)
    }

    return shader
  }

  private createProgram(vertSource: string, fragSource: string): WebGLProgram {
    const vertShader = this.compileShader(vertSource, this.gl.VERTEX_SHADER)
    const fragShader = this.compileShader(fragSource, this.gl.FRAGMENT_SHADER)

    const program = this.gl.createProgram()!
    this.gl.attachShader(program, vertShader)
    this.gl.attachShader(program, fragShader)
    this.gl.linkProgram(program)

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(program)
      throw new Error(`Program linking failed: ${info}`)
    }

    return program
  }

  private createTexture(): WebGLTexture {
    const gl = this.gl
    const texture = gl.createTexture()!

    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      this.gridSize,
      this.gridSize,
      0,
      gl.RGBA,
      gl.FLOAT,
      null
    )

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)

    return texture
  }

  private createFramebuffer(texture: WebGLTexture): WebGLFramebuffer {
    const gl = this.gl
    const framebuffer = gl.createFramebuffer()!

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    )

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer is not complete')
    }

    return framebuffer
  }

  init(): void {
    const gl = this.gl

    // Check for required extensions
    const ext = gl.getExtension('EXT_color_buffer_float')
    if (!ext) {
      throw new Error('EXT_color_buffer_float not supported')
    }

    // Create shader programs
    this.updateProgram = this.createProgram(vertexShaderSource, updateShaderSource)
    this.displayProgram = this.createProgram(vertexShaderSource, displayShaderSource)

    // Create fullscreen quad
    const quadVertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1
    ])

    this.quadBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW)

    // Create ping-pong textures and framebuffers
    for (let i = 0; i < 2; i++) {
      const texture = this.createTexture()
      this.stateTextures.push(texture)
      this.framebuffers.push(this.createFramebuffer(texture))
    }

    // Initialize with a creature pattern
    this.initializeWithCreature()

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private initializeWithCreature(): void {
    const gl = this.gl
    const data = new Float32Array(this.gridSize * this.gridSize * 4)

    // Create "Orbium" - a simple circular creature
    // Use radius that's proportional to kernel radius
    const cx = this.gridSize / 2
    const cy = this.gridSize / 2
    const radius = this.params.kernelRadius * 1.2  // Slightly larger than kernel

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const dx = x - cx
        const dy = y - cy
        const dist = Math.sqrt(dx * dx + dy * dy)

        const idx = (y * this.gridSize + x) * 4

        if (dist < radius) {
          // Smooth circular blob
          const value = Math.max(0, 1 - dist / radius)
          data[idx] = value
          data[idx + 1] = value
          data[idx + 2] = value
          data[idx + 3] = 1
        } else {
          data[idx] = 0
          data[idx + 1] = 0
          data[idx + 2] = 0
          data[idx + 3] = 1
        }
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[0])
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      this.gridSize,
      this.gridSize,
      0,
      gl.RGBA,
      gl.FLOAT,
      data
    )
  }

  addCreatureAt(x: number, y: number): void {
    const gl = this.gl

    // Read current texture
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[this.currentIndex])
    const data = new Float32Array(this.gridSize * this.gridSize * 4)
    gl.readPixels(0, 0, this.gridSize, this.gridSize, gl.RGBA, gl.FLOAT, data)

    // Add creature at position
    const gridX = Math.floor((x / this.canvas.width) * this.gridSize)
    // Flip Y coordinate because WebGL has origin at bottom-left
    const gridY = this.gridSize - Math.floor((y / this.canvas.height) * this.gridSize) - 1
    const radius = 15

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < radius) {
          const px = (gridX + dx + this.gridSize) % this.gridSize
          const py = (gridY + dy + this.gridSize) % this.gridSize
          const idx = (py * this.gridSize + px) * 4

          const value = Math.max(0, 1 - dist / radius) * 0.8
          data[idx] = Math.min(1, data[idx] + value)
          data[idx + 1] = data[idx]
          data[idx + 2] = data[idx]
        }
      }
    }

    // Write back
    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex])
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      this.gridSize,
      this.gridSize,
      0,
      gl.RGBA,
      gl.FLOAT,
      data
    )

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private step(): void {
    const gl = this.gl

    // Bind framebuffer for next state
    const nextIndex = 1 - this.currentIndex
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[nextIndex])
    gl.viewport(0, 0, this.gridSize, this.gridSize)

    // Use update program
    gl.useProgram(this.updateProgram)

    // Bind current state texture
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex])

    // Set uniforms
    const uState = gl.getUniformLocation(this.updateProgram!, 'uState')
    const uDt = gl.getUniformLocation(this.updateProgram!, 'uDt')
    const uGrowthMu = gl.getUniformLocation(this.updateProgram!, 'uGrowthMu')
    const uGrowthSigma = gl.getUniformLocation(this.updateProgram!, 'uGrowthSigma')
    const uKernelRadius = gl.getUniformLocation(this.updateProgram!, 'uKernelRadius')
    const uResolution = gl.getUniformLocation(this.updateProgram!, 'uResolution')

    gl.uniform1i(uState, 0)
    gl.uniform1f(uDt, this.params.dt)
    gl.uniform1f(uGrowthMu, this.params.growthMu)
    gl.uniform1f(uGrowthSigma, this.params.growthSigma)
    gl.uniform1i(uKernelRadius, this.params.kernelRadius)
    gl.uniform2f(uResolution, this.gridSize, this.gridSize)

    // Draw fullscreen quad
    const position = gl.getAttribLocation(this.updateProgram!, 'position')
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer)
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // Swap buffers
    this.currentIndex = nextIndex
    this.generation++

    if (this.generationCallback) {
      this.generationCallback(this.generation)
    }
  }

  private render(): void {
    const gl = this.gl

    // Render to canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)

    gl.useProgram(this.displayProgram)

    // Bind current state
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex])

    const uState = gl.getUniformLocation(this.displayProgram!, 'uState')
    gl.uniform1i(uState, 0)

    // Draw
    const position = gl.getAttribLocation(this.displayProgram!, 'position')
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer)
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  private loop = (timestamp: number): void => {
    if (!this.isRunning) return

    // Calculate FPS
    if (this.lastFrameTime && this.fpsCallback) {
      const delta = timestamp - this.lastFrameTime
      const fps = 1000 / delta
      this.fpsCallback(fps)
    }
    this.lastFrameTime = timestamp

    this.step()
    this.render()

    this.animationId = requestAnimationFrame(this.loop)
  }

  start(): void {
    if (!this.isRunning) {
      this.isRunning = true
      this.animationId = requestAnimationFrame(this.loop)
    }
  }

  stop(): void {
    this.isRunning = false
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
  }

  setParams(params: Partial<LeniaParams>): void {
    this.params = { ...this.params, ...params }
  }

  reset(): void {
    this.generation = 0
    this.initializeWithCreature()

    // Trigger generation update callback
    if (this.generationCallback) {
      this.generationCallback(0)
    }
  }

  randomize(): void {
    const gl = this.gl
    const data = new Float32Array(this.gridSize * this.gridSize * 4)

    // Create random sparse initial conditions
    for (let i = 0; i < data.length; i += 4) {
      const value = Math.random() > 0.95 ? Math.random() : 0
      data[i] = value
      data[i + 1] = value
      data[i + 2] = value
      data[i + 3] = 1
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex])
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      this.gridSize,
      this.gridSize,
      0,
      gl.RGBA,
      gl.FLOAT,
      data
    )

    gl.bindTexture(gl.TEXTURE_2D, null)

    this.generation = 0

    // Trigger generation update callback
    if (this.generationCallback) {
      this.generationCallback(0)
    }
  }

  onFpsUpdate(callback: (fps: number) => void): void {
    this.fpsCallback = callback
  }

  onGenerationUpdate(callback: (gen: number) => void): void {
    this.generationCallback = callback
  }

  destroy(): void {
    this.stop()

    const gl = this.gl

    // Clean up WebGL resources
    if (this.updateProgram) gl.deleteProgram(this.updateProgram)
    if (this.displayProgram) gl.deleteProgram(this.displayProgram)
    if (this.quadBuffer) gl.deleteBuffer(this.quadBuffer)

    this.stateTextures.forEach(tex => gl.deleteTexture(tex))
    this.framebuffers.forEach(fb => gl.deleteFramebuffer(fb))
  }
}

import updateShaderTemplate from '../shaders/multiChannelUpdate.glsl?raw';
import displayShaderSource from '../shaders/multiChannelDisplay.glsl?raw';

const vertexShaderSource = `
attribute vec2 position;
varying vec2 vUV;

void main() {
  vUV = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export interface MultiChannelLeniaParams {
  species: number;
}

export interface CameraParams {
  x: number;
  y: number;
  zoom: number;
}

export class MultiChannelLeniaSim {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private gridSize: number;

  private stateTextures: WebGLTexture[] = [];
  private framebuffers: WebGLFramebuffer[] = [];
  private currentIndex = 0;

  private updateProgram: WebGLProgram | null = null;
  private displayProgram: WebGLProgram | null = null;

  private quadBuffer: WebGLBuffer | null = null;

  private params: MultiChannelLeniaParams = {
    species: 7
  };

  private camera: CameraParams = {
    x: 0,
    y: 0,
    zoom: 1.0
  };

  private animationId: number | null = null;
  private isRunning = false;

  private lastFrameTime = 0;
  private fpsCallback?: (fps: number) => void;
  private generationCallback?: (gen: number) => void;
  private generation = 0;

  constructor(canvas: HTMLCanvasElement, gridSize = 512) {
    this.canvas = canvas;
    this.gridSize = gridSize;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: false
    });

    if (!gl) {
      throw new Error('WebGL2 not supported');
    }

    this.gl = gl;
  }

  private compileShader(source: string, type: number): WebGLShader {
    const shader = this.gl.createShader(type)!;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const info = this.gl.getShaderInfoLog(shader);
      throw new Error(`Shader compilation failed: ${info}`);
    }

    return shader;
  }

  private createProgram(vertSource: string, fragSource: string): WebGLProgram {
    const vertShader = this.compileShader(vertSource, this.gl.VERTEX_SHADER);
    const fragShader = this.compileShader(fragSource, this.gl.FRAGMENT_SHADER);

    const program = this.gl.createProgram()!;
    this.gl.attachShader(program, vertShader);
    this.gl.attachShader(program, fragShader);
    this.gl.linkProgram(program);

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const info = this.gl.getProgramInfoLog(program);
      throw new Error(`Program linking failed: ${info}`);
    }

    return program;
  }

  private createTexture(): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture()!;

    gl.bindTexture(gl.TEXTURE_2D, texture);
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
    );

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    return texture;
  }

  private createFramebuffer(texture: WebGLTexture): WebGLFramebuffer {
    const gl = this.gl;
    const framebuffer = gl.createFramebuffer()!;

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    );

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer is not complete');
    }

    return framebuffer;
  }

  private buildUpdateShader(species: number): string {
    // Replace the species define in the shader template
    let shader = updateShaderTemplate;

    // Remove all species defines
    shader = shader.replace(/#define species[0-9]/g, '');

    // Add the selected species define
    shader = shader.replace(
      'const float samplingDist = 1.;',
      `const float samplingDist = 1.;\n\n#undef species7\n#define species${species}`
    );

    return shader;
  }

  init(): void {
    const gl = this.gl;

    const ext = gl.getExtension('EXT_color_buffer_float');
    if (!ext) {
      throw new Error('EXT_color_buffer_float not supported');
    }

    // Build shader with current species
    const updateShaderSource = this.buildUpdateShader(this.params.species);
    this.updateProgram = this.createProgram(vertexShaderSource, updateShaderSource);
    this.displayProgram = this.createProgram(vertexShaderSource, displayShaderSource);

    const quadVertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1
    ]);

    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    for (let i = 0; i < 2; i++) {
      const texture = this.createTexture();
      this.stateTextures.push(texture);
      this.framebuffers.push(this.createFramebuffer(texture));
    }

    this.initializeWithNoise();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Start the animation loop (always running for camera updates)
    this.animationId = requestAnimationFrame(this.loop);
  }

  private hash(p: [number, number]): [number, number] {
    const x = Math.sin(p[0] * 127.1 + p[1] * 311.7) * 43758.5453123;
    const y = Math.sin(p[0] * 269.5 + p[1] * 183.3) * 43758.5453123;
    return [
      -1.0 + 2.0 * (x - Math.floor(x)),
      -1.0 + 2.0 * (y - Math.floor(y))
    ];
  }

  private noise(px: number, py: number): number {
    const K1 = 0.366025404;
    const K2 = 0.211324865;

    const ix = Math.floor(px + (px + py) * K1);
    const iy = Math.floor(py + (px + py) * K1);

    const ax = px - ix + (ix + iy) * K2;
    const ay = py - iy + (ix + iy) * K2;

    const m = ay < ax ? 1 : 0;
    const ox = m;
    const oy = 1 - m;

    const bx = ax - ox + K2;
    const by = ay - oy + K2;
    const cx = ax - 1.0 + 2.0 * K2;
    const cy = ay - 1.0 + 2.0 * K2;

    const ha = Math.max(0.5 - (ax * ax + ay * ay), 0.0);
    const hb = Math.max(0.5 - (bx * bx + by * by), 0.0);
    const hc = Math.max(0.5 - (cx * cx + cy * cy), 0.0);

    const [hax, hay] = this.hash([ix, iy]);
    const [hbx, hby] = this.hash([ix + ox, iy + oy]);
    const [hcx, hcy] = this.hash([ix + 1, iy + 1]);

    const na = ha * ha * ha * ha * (ax * hax + ay * hay);
    const nb = hb * hb * hb * hb * (bx * hbx + by * hby);
    const nc = hc * hc * hc * hc * (cx * hcx + cy * hcy);

    return 70.0 * (na + nb + nc);
  }

  private initializeWithNoise(): void {
    const gl = this.gl;
    const data = new Float32Array(this.gridSize * this.gridSize * 4);

    // Use species-specific base noise level (approximation - species 7 uses 0.175)
    const baseNoise = 0.175;

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const idx = (y * this.gridSize + x) * 4;

        // Generate noise for each channel
        const scale = 0.02;
        const noiseR = (this.noise(x * scale, y * scale) + 1.0) * 0.5;
        const noiseG = (this.noise(x * scale + 100, y * scale + 100) + 1.0) * 0.5;
        const noiseB = (this.noise(x * scale + 200, y * scale + 200) + 1.0) * 0.5;

        // Apply base noise threshold
        data[idx] = noiseR > (1.0 - baseNoise) ? noiseR * 0.3 : 0;
        data[idx + 1] = noiseG > (1.0 - baseNoise) ? noiseG * 0.3 : 0;
        data[idx + 2] = noiseB > (1.0 - baseNoise) ? noiseB * 0.3 : 0;
        data[idx + 3] = 1;
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[0]);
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
    );
  }

  addCreatureAt(x: number, y: number): void {
    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[this.currentIndex]);
    const data = new Float32Array(this.gridSize * this.gridSize * 4);
    gl.readPixels(0, 0, this.gridSize, this.gridSize, gl.RGBA, gl.FLOAT, data);

    const gridX = Math.floor(x);
    const gridY = Math.floor(y);
    const radius = 20;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < radius) {
          const px = (gridX + dx + this.gridSize) % this.gridSize;
          const py = (gridY + dy + this.gridSize) % this.gridSize;
          const idx = (py * this.gridSize + px) * 4;

          const value = Math.max(0, 1 - dist / radius) * 0.6;

          // Add to random channel or all channels
          const channel = Math.floor(Math.random() * 3);
          data[idx + channel] = Math.min(1, data[idx + channel] + value);
        }
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex]);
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
    );

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Add debug marker at world position
  addDebugMarker(worldX: number, worldY: number, color: number): void {
    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[this.currentIndex]);
    const data = new Float32Array(this.gridSize * this.gridSize * 4);
    gl.readPixels(0, 0, this.gridSize, this.gridSize, gl.RGBA, gl.FLOAT, data);

    // World coords to grid coords
    const gridX = Math.floor(worldX * this.gridSize);
    const gridY = Math.floor(worldY * this.gridSize);
    const radius = 30;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < radius) {
          const px = (gridX + dx + this.gridSize) % this.gridSize;
          const py = (gridY + dy + this.gridSize) % this.gridSize;
          const idx = (py * this.gridSize + px) * 4;

          const value = Math.max(0, 1 - dist / radius);
          data[idx + color] = Math.min(1, data[idx + color] + value);
        }
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex]);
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
    );

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private step(): void {
    const gl = this.gl;

    const nextIndex = 1 - this.currentIndex;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[nextIndex]);
    gl.viewport(0, 0, this.gridSize, this.gridSize);

    gl.useProgram(this.updateProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex]);

    const uChannel0 = gl.getUniformLocation(this.updateProgram!, 'iChannel0');
    const uResolution = gl.getUniformLocation(this.updateProgram!, 'iResolution');
    const uTime = gl.getUniformLocation(this.updateProgram!, 'iTime');

    gl.uniform1i(uChannel0, 0);
    gl.uniform2f(uResolution, this.gridSize, this.gridSize);
    gl.uniform1f(uTime, this.generation / 60.0);

    const position = gl.getAttribLocation(this.updateProgram!, 'position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    this.currentIndex = nextIndex;
    this.generation++;

    if (this.generationCallback) {
      this.generationCallback(this.generation);
    }
  }

  private render(): void {
    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    gl.useProgram(this.displayProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[this.currentIndex]);

    const uState = gl.getUniformLocation(this.displayProgram!, 'uState');
    const uCamera = gl.getUniformLocation(this.displayProgram!, 'uCamera');
    const uZoom = gl.getUniformLocation(this.displayProgram!, 'uZoom');
    const uResolution = gl.getUniformLocation(this.displayProgram!, 'iResolution');

    gl.uniform1i(uState, 0);
    gl.uniform2f(uCamera, this.camera.x, this.camera.y);
    gl.uniform1f(uZoom, this.camera.zoom);
    gl.uniform2f(uResolution, this.canvas.width, this.canvas.height);

    const position = gl.getAttribLocation(this.displayProgram!, 'position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  setCamera(camera: Partial<CameraParams>): void {
    this.camera = { ...this.camera, ...camera };
  }

  getCamera(): CameraParams {
    return { ...this.camera };
  }

  // Calculate camera bounds in world space
  // Returns the rectangle the camera sees in world coordinates [0, 1]
  getCameraBounds(): { left: number, right: number, top: number, bottom: number, width: number, height: number } {
    // Canvas aspect ratio (width / height)
    const aspect = this.canvas.width / this.canvas.height;

    // In world space, height is always 1.0 / zoom
    // Width is scaled by aspect ratio
    const worldHeight = 1.0 / this.camera.zoom;
    const worldWidth = worldHeight * aspect;

    // Camera center
    const centerX = this.camera.x;
    const centerY = this.camera.y;

    // Camera bounds (can be outside [0, 1] due to panning, we'll wrap later)
    const left = centerX - worldWidth / 2;
    const right = centerX + worldWidth / 2;
    const bottom = centerY - worldHeight / 2;
    const top = centerY + worldHeight / 2;

    return { left, right, top, bottom, width: worldWidth, height: worldHeight };
  }

  // Convert screen pixel coordinates to world coordinates (0-1)
  // canvasX, canvasY are in pixels relative to canvas (0,0 = top-left)
  screenToWorld(canvasX: number, canvasY: number, canvasWidth: number, canvasHeight: number): { x: number, y: number } {
    // Get camera bounds in world space
    const bounds = this.getCameraBounds();

    console.log('Camera bounds:', bounds);

    // Normalize canvas coordinates to [0, 1] (clip space)
    const clipX = canvasX / canvasWidth;   // 0 = left, 1 = right
    const clipY = canvasY / canvasHeight;  // 0 = top, 1 = bottom

    console.log('Clip space:', clipX, clipY);

    // Lerp from camera bounds
    // clipX = 0 → bounds.left, clipX = 1 → bounds.right
    // clipY = 0 → bounds.top, clipY = 1 → bounds.bottom
    let worldX = bounds.left + clipX * bounds.width;
    let worldY = bounds.top - clipY * bounds.height;  // Subtract because clipY increases down, worldY increases up

    console.log('World before wrap:', worldX, worldY);

    // Wrap to [0, 1] for torus topology (fmod)
    worldX = ((worldX % 1) + 1) % 1;
    worldY = ((worldY % 1) + 1) % 1;

    console.log('World after wrap:', worldX, worldY);

    return { x: worldX, y: worldY };
  }

  showCameraBounds(): void {
    const bounds = this.getCameraBounds();

    console.log('Showing camera bounds debug markers...');

    // Top-left corner (RED)
    let tlX = ((bounds.left % 1) + 1) % 1;
    let tlY = ((bounds.top % 1) + 1) % 1;
    this.addDebugMarker(tlX, tlY, 0);

    // Top-right corner (GREEN)
    let trX = ((bounds.right % 1) + 1) % 1;
    let trY = ((bounds.top % 1) + 1) % 1;
    this.addDebugMarker(trX, trY, 1);

    // Bottom-left corner (BLUE)
    let blX = ((bounds.left % 1) + 1) % 1;
    let blY = ((bounds.bottom % 1) + 1) % 1;
    this.addDebugMarker(blX, blY, 2);

    // Bottom-right corner (WHITE - all channels)
    let brX = ((bounds.right % 1) + 1) % 1;
    let brY = ((bounds.bottom % 1) + 1) % 1;
    this.addDebugMarker(brX, brY, 0);
    this.addDebugMarker(brX, brY, 1);
    this.addDebugMarker(brX, brY, 2);

    console.log('Corners:', {
      topLeft: [tlX, tlY],
      topRight: [trX, trY],
      bottomLeft: [blX, blY],
      bottomRight: [brX, brY]
    });
  }

  private loop = (timestamp: number): void => {
    if (this.lastFrameTime && this.fpsCallback) {
      const delta = timestamp - this.lastFrameTime;
      const fps = 1000 / delta;
      this.fpsCallback(fps);
    }
    this.lastFrameTime = timestamp;

    // Only run simulation step if running
    if (this.isRunning) {
      this.step();
    }

    // Always render (so camera changes are visible even when paused)
    this.render();

    this.animationId = requestAnimationFrame(this.loop);
  };

  start(): void {
    this.isRunning = true;
  }

  stop(): void {
    this.isRunning = false;
  }

  setParams(params: Partial<MultiChannelLeniaParams>): void {
    const oldSpecies = this.params.species;
    this.params = { ...this.params, ...params };

    // If species changed, rebuild shader
    if (params.species !== undefined && params.species !== oldSpecies) {
      this.rebuildShaders();
    }
  }

  private rebuildShaders(): void {
    const gl = this.gl;

    // Delete old program
    if (this.updateProgram) {
      gl.deleteProgram(this.updateProgram);
    }

    // Build new shader with updated species
    const updateShaderSource = this.buildUpdateShader(this.params.species);
    this.updateProgram = this.createProgram(vertexShaderSource, updateShaderSource);
  }

  reset(): void {
    this.generation = 0;
    this.initializeWithNoise();

    if (this.generationCallback) {
      this.generationCallback(0);
    }
  }

  randomize(): void {
    this.generation = 0;

    const gl = this.gl;
    const data = new Float32Array(this.gridSize * this.gridSize * 4);

    // Truly random initialization
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const idx = (y * this.gridSize + x) * 4;

        // Random sparse noise
        const threshold = 0.98; // 2% filled
        const valueR = Math.random() > threshold ? Math.random() * 0.5 : 0;
        const valueG = Math.random() > threshold ? Math.random() * 0.5 : 0;
        const valueB = Math.random() > threshold ? Math.random() * 0.5 : 0;

        data[idx] = valueR;
        data[idx + 1] = valueG;
        data[idx + 2] = valueB;
        data[idx + 3] = 1;
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.stateTextures[0]);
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
    );

    if (this.generationCallback) {
      this.generationCallback(0);
    }
  }

  onFpsUpdate(callback: (fps: number) => void): void {
    this.fpsCallback = callback;
  }

  onGenerationUpdate(callback: (gen: number) => void): void {
    this.generationCallback = callback;
  }

  destroy(): void {
    this.stop();

    // Cancel animation loop
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }

    const gl = this.gl;

    if (this.updateProgram) gl.deleteProgram(this.updateProgram);
    if (this.displayProgram) gl.deleteProgram(this.displayProgram);
    if (this.quadBuffer) gl.deleteBuffer(this.quadBuffer);

    this.stateTextures.forEach(tex => gl.deleteTexture(tex));
    this.framebuffers.forEach(fb => gl.deleteFramebuffer(fb));
  }
}

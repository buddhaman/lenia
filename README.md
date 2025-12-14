# LENIA LAB - Artificial Life Simulation

A GPU-accelerated Lenia simulator with a futuristic lab interface built with React, TypeScript, and WebGL2.

## What is Lenia?

Lenia is a continuous cellular automaton that creates beautiful, life-like patterns and behaviors. It's an extension of Conway's Game of Life that uses continuous values and smooth update rules, resulting in organic-looking creatures that can move, grow, and interact.

## Features

- **GPU-accelerated simulation** using WebGL2 for high performance
- **Real-time parameter adjustment** - modify simulation while it runs
- **Interactive canvas** - click and drag to add creatures
- **Futuristic UI** with animated grid background and glowing effects
- **Parameter presets** for different types of creatures
- **Live statistics** showing FPS and generation count

## Getting Started

### Prerequisites

- Node.js (v18 or later)
- Modern browser with WebGL2 support

### Installation

```bash
npm install
```

### Running the Development Server

```bash
npm run dev
```

Then open your browser to the URL shown in the terminal (usually `http://localhost:5173`).

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## How to Use

### Parameters

- **Growth μ (mu)**: Center of the growth function bell curve (0.0 - 1.0)
- **Growth σ (sigma)**: Width of the growth function bell curve (0.001 - 0.1)
- **Kernel Radius**: Size of the convolution kernel (3 - 30)
- **Time Step (dt)**: Simulation speed and stability (0.01 - 0.5)

### Controls

- **Click** on the canvas to add a creature
- **Drag** to paint patterns
- **START/PAUSE** to control the simulation
- **RESET** to restore the initial creature
- **RANDOMIZE** to create random starting conditions

### Presets

- **Orbium**: Classic Lenia creature with stable movement
- **Smooth Life**: Larger, smoother patterns
- **Aquarium**: More chaotic, fluid behavior

## Technical Details

### Architecture

- **React + TypeScript**: Modern component-based UI
- **Vite**: Fast development and building
- **WebGL2**: GPU-accelerated computation using ping-pong textures
- **Fragment shaders**: Implement Lenia update rule on GPU

### Lenia Algorithm

The simulation uses the mathematical core of Lenia:

```
U(x,y) = K * A(t,x,y)    // Convolution with kernel
G = growth(U)             // Growth function (bell curve)
A(t+dt) = clip(A + dt·G)  // Update state
```

The kernel is radial with a smooth profile, and the growth function is a Gaussian bell curve centered at μ with width σ.

### Performance

The GPU implementation can handle 512×512 grids at 60 FPS on modern hardware. The convolution is computed in parallel for every pixel using WebGL fragment shaders.

## Exploring Creatures

Try these parameter combinations to discover interesting behaviors:

1. **Slow Growth**: μ=0.14, σ=0.014, radius=13, dt=0.05
2. **Fast Chaos**: μ=0.18, σ=0.03, radius=20, dt=0.2
3. **Stable Patterns**: μ=0.15, σ=0.012, radius=10, dt=0.1

## License

MIT

## References

- [Lenia - Wikipedia](https://en.wikipedia.org/wiki/Lenia)
- [Lenia Biology of Artificial Life (paper)](https://arxiv.org/abs/1812.05433)

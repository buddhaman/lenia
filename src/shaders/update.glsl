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
        // Polynomial bell kernel - smooth and stable
        kernelValue = max(0.0, 1.0 - normalizedDist);
        // Apply smoothing for better results
        kernelValue = kernelValue * kernelValue;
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

  // Growth function: bell curve
  // G(u) = 2 * exp(-((u - mu)^2) / (2 * sigma^2)) - 1
  float growth = 2.0 * exp(-pow((sum - uGrowthMu), 2.0) / (2.0 * uGrowthSigma * uGrowthSigma)) - 1.0;

  // Get current state
  float current = texture2D(uState, p).r;

  // Update: A(t+dt) = clip(A(t) + dt * G(U), 0, 1)
  float next = clamp(current + uDt * growth, 0.0, 1.0);

  gl_FragColor = vec4(next, next, next, 1.0);
}

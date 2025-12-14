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

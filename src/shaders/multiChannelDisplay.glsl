// Multi-channel Lenia display shader
precision highp float;

uniform sampler2D uState;
varying vec2 vUV;

void main() {
    vec3 value = texture2D(uState, vUV).rgb;

    // Display RGB channels directly as color
    // Each channel represents a different species or aspect
    vec3 color = value;

    // Add some brightness enhancement for better visibility
    color = pow(color, vec3(0.8));

    // Add slight glow effect
    float intensity = (color.r + color.g + color.b) / 3.0;
    color += vec3(0.05) * intensity;

    gl_FragColor = vec4(color, 1.0);
}

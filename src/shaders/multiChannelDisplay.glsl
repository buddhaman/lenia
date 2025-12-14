// Multi-channel Lenia display shader
precision highp float;

uniform sampler2D uState;
uniform vec2 uCamera;
uniform float uZoom;
uniform vec2 iResolution;  // Canvas resolution
varying vec2 vUV;

void main() {
    // Calculate aspect ratio
    float aspect = iResolution.x / iResolution.y;

    // Camera bounds in world space
    float worldHeight = 1.0 / uZoom;
    float worldWidth = worldHeight * aspect;

    // Map UV [0,1] to camera view rectangle
    // vUV.y: 0 at bottom (WebGL), 1 at top
    vec2 worldPos;
    worldPos.x = uCamera.x - worldWidth / 2.0 + vUV.x * worldWidth;
    worldPos.y = uCamera.y - worldHeight / 2.0 + vUV.y * worldHeight;

    // Wrap for torus topology
    worldPos = fract(worldPos);

    vec3 value = texture2D(uState, worldPos).rgb;

    // Display RGB channels directly as color
    vec3 color = value;

    // Add some brightness enhancement for better visibility
    color = pow(color, vec3(0.8));

    // Add slight glow effect
    float intensity = (color.r + color.g + color.b) / 3.0;
    color += vec3(0.05) * intensity;

    gl_FragColor = vec4(color, 1.0);
}

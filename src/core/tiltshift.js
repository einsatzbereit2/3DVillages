// Tilt-Shift: Unschärfe nimmt mit dem vertikalen Abstand zur Fokuszone zu (Miniatureffekt).
// Zwei Durchgänge (horizontal, vertikal) mit 9-Tap-Gauß.
export const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null },
    dir: { value: null },
    resolution: { value: null },
    focus: { value: 0.52 },
    amount: { value: 1.0 },
    band: { value: 0.16 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 dir;
    uniform vec2 resolution;
    uniform float focus;
    uniform float amount;
    uniform float band;
    varying vec2 vUv;
    void main() {
      float d = abs(vUv.y - focus);
      float b = smoothstep(band, band + 0.34, d) * amount * 2.6;
      vec2 px = dir / resolution * b;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.2270270270;
      sum += texture2D(tDiffuse, vUv + px * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv - px * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv + px * 3.2307692308) * 0.0702702703;
      sum += texture2D(tDiffuse, vUv - px * 3.2307692308) * 0.0702702703;
      gl_FragColor = sum;
    }`,
};

// MELLOWDAY DESKTOP MILK FX: dependency-free WebGL liquid geometry, volumetric droplets and lighting.

const VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aTone;
uniform float uAspect;
uniform float uBurst;
uniform float uTime;
uniform float uScroll;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vTone;
void main() {
  vec3 p = aPosition;
  float easedBurst = smoothstep(0.0, 1.0, uBurst);
  p.xz *= mix(0.36, 1.0, easedBurst);
  p.y *= mix(0.46, 1.0, easedBurst);

  // Scroll gently shifts individual liquid contours and droplets instead of translating one flat sheet.
  float scrollWave = sin(uScroll * 6.28318 + p.x * 3.8 + p.z * 4.7);
  float secondaryWave = cos(uScroll * 4.1 + p.x * 2.6 - p.z * 3.3);
  p.y += scrollWave * (0.018 + aTone * 0.024);
  p.x += secondaryWave * (0.006 + aTone * 0.008);
  p.y += sin(uTime * 1.05 + p.x * 4.8 + p.z * 5.2) * 0.006 * easedBurst;

  // Mild perspective and a tilted plane create a visible front rim and depth behind the product.
  float cameraDepth = 2.95 - p.z * 0.10;
  float perspective = 2.95 / cameraDepth;
  float screenY = p.y * cos(0.60) - p.z * sin(0.60) - 0.14;
  float depthY = p.y * sin(0.60) + p.z * cos(0.60);
  gl_Position = vec4(
    p.x * 0.94 / uAspect * perspective,
    screenY * 1.42 * perspective,
    depthY * 0.13,
    1.0
  );
  vNormal = aNormal;
  vPosition = p;
  vTone = aTone;
}
`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uOpacity;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vTone;

// Compact 3D value noise creates a subtle cream-like surface instead of a flat grey fill.
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float z0 = mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y);
  float z1 = mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y);
  return mix(z0, z1, f.z);
}
float creamFbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    value += noise3(p) * amplitude;
    p = p * 2.03 + vec3(7.1, 3.7, 5.3);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec3 baseNormal = normalize(vNormal);
  float flow = creamFbm(vPosition * vec3(8.0, 17.0, 8.0) + vec3(0.0, -uTime * 0.025, 0.0));
  float micro = noise3(vPosition * 54.0 + vec3(0.0, uTime * 0.012, 0.0));
  float grain = noise3(vPosition * 118.0);
  vec3 ripple = vec3(
    creamFbm(vPosition * 18.0 + vec3(0.4, 0.0, 0.2)) - 0.5,
    0.0,
    creamFbm(vPosition * 18.0 + vec3(2.1, 0.0, 1.3)) - 0.5
  );
  vec3 normal = normalize(baseNormal + ripple * 0.11);
  vec3 lightDir = normalize(vec3(-0.48, 0.84, 0.52));
  vec3 fillDir = normalize(vec3(0.52, 0.30, -0.62));
  vec3 rimDir = normalize(vec3(0.06, 0.72, 0.96));
  vec3 viewDir = normalize(vec3(0.0, 0.18, 1.0));

  float diffuse = max(dot(normal, lightDir), 0.0);
  float fill = max(dot(normal, fillDir), 0.0);
  float rimLight = max(dot(normal, rimDir), 0.0);
  vec3 halfVector = normalize(lightDir + viewDir);
  vec3 fillHalf = normalize(fillDir + viewDir);
  float sharpHighlight = pow(max(dot(normal, halfVector), 0.0), 74.0);
  float broadHighlight = pow(max(dot(normal, halfVector), 0.0), 17.0);
  float secondaryHighlight = pow(max(dot(normal, fillHalf), 0.0), 34.0);
  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.2);
  float underside = pow(max(-normal.y, 0.0), 2.0);

  // Milk stays warm white; fine noise, soft pink bounce and flowing streaks add liquid depth.
  vec3 milkWhite = vec3(1.0, 0.998, 0.985);
  vec3 roseMilk = vec3(1.0, 0.875, 0.90);
  float warmTint = clamp(vTone * 0.18 + (flow - 0.5) * 0.08, 0.0, 0.24);
  vec3 base = mix(milkWhite, roseMilk, warmTint);
  float surfaceVariation = (flow - 0.5) * 0.055 + (micro - 0.5) * 0.018 + (grain - 0.5) * 0.008;
  vec3 color = base * (0.82 + diffuse * 0.25 + fill * 0.13 + rimLight * 0.045);
  color += vec3(1.0, 1.0, 0.995) * sharpHighlight * 0.80;
  color += vec3(1.0, 0.965, 0.96) * broadHighlight * 0.20;
  color += vec3(1.0, 0.92, 0.94) * secondaryHighlight * 0.10;
  color += vec3(1.0, 0.92, 0.94) * fresnel * 0.075;
  color -= vec3(0.10, 0.055, 0.065) * underside * 0.065;
  color += vec3(surfaceVariation);
  color = clamp(color, vec3(0.78, 0.75, 0.75), vec3(1.0));

  // The milk is dense and opaque, with bright wet highlights and a restrained translucent rim.
  float alpha = uOpacity * clamp(0.965 + diffuse * 0.025 + sharpHighlight * 0.01, 0.96, 1.0);
  gl_FragColor = vec4(color, alpha);
}
`;

// Generate a thick, irregular milk crown and separate ellipsoid droplets with true 3D normals.
export function createSplashGeometry() {
  const positions = [];
  const normals = [];
  const tones = [];
  const indices = [];
  const radialSteps = 18;
  const angularSteps = 144;
  const rowLength = angularSteps + 1;
  const peaks = [
    [0.18, 0.72], [0.86, 0.46], [1.55, 0.86], [2.28, 0.54],
    [2.96, 0.77], [3.73, 0.48], [4.52, 0.82], [5.36, 0.57],
  ];

  const peakAt = (angle) => peaks.reduce((sum, [center, strength]) => {
    let distance = Math.abs(angle - center);
    distance = Math.min(distance, Math.PI * 2 - distance);
    return sum + strength * Math.exp(-(distance * distance) / 0.052);
  }, 0);

  const sheetStart = positions.length / 3;
  // Upper surface: high outer crests and a soft central trough give the milk an erupting rim.
  for (let ring = 0; ring <= radialSteps; ring += 1) {
    const radial = ring / radialSteps;
    for (let step = 0; step <= angularSteps; step += 1) {
      const angle = (step / angularSteps) * Math.PI * 2;
      const peak = peakAt(angle);
      const innerRadius = 0.66;
      const outerRadius = 1.02 + peak * 0.25;
      const radius = innerRadius + radial * (outerRadius - innerRadius);
      const lip = Math.pow(radial, 2.15) * peak * 0.42;
      const wave = Math.sin(angle * 6.0 + radial * 5.2) * radial * 0.023;
      const surfaceY = -0.19 + Math.sin(radial * Math.PI) * 0.075 + lip + wave;
      positions.push(Math.cos(angle) * radius, surfaceY, Math.sin(angle) * radius * 0.65);
      normals.push(0, 0, 0);
      tones.push(0.22 + radial * 0.36 + peak * 0.12);
    }
  }
  const upperIndexStart = indices.length;
  for (let ring = 0; ring < radialSteps; ring += 1) {
    for (let step = 0; step < angularSteps; step += 1) {
      const a = sheetStart + ring * rowLength + step;
      const b = a + rowLength;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  // Lower surface closes the sheet into a thick liquid membrane.
  const lowerStart = positions.length / 3;
  for (let ring = 0; ring <= radialSteps; ring += 1) {
    const radial = ring / radialSteps;
    for (let step = 0; step <= angularSteps; step += 1) {
      const angle = (step / angularSteps) * Math.PI * 2;
      const peak = peakAt(angle);
      const innerRadius = 0.66;
      const outerRadius = 1.02 + peak * 0.25;
      const radius = innerRadius + radial * (outerRadius - innerRadius);
      const lip = Math.pow(radial, 2.15) * peak * 0.42;
      const wave = Math.sin(angle * 6.0 + radial * 5.2) * radial * 0.023;
      const surfaceY = -0.245 + Math.sin(radial * Math.PI) * 0.075 + lip + wave;
      positions.push(Math.cos(angle) * radius, surfaceY, Math.sin(angle) * radius * 0.65);
      normals.push(0, 0, 0);
      tones.push(0.18 + radial * 0.22);
    }
  }
  for (let ring = 0; ring < radialSteps; ring += 1) {
    for (let step = 0; step < angularSteps; step += 1) {
      const a = lowerStart + ring * rowLength + step;
      const b = a + rowLength;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  // Outer wall gives the splash a rounded, visibly thick edge when viewed from above.
  const upperOuter = sheetStart + radialSteps * rowLength;
  const lowerOuter = lowerStart + radialSteps * rowLength;
  for (let step = 0; step < angularSteps; step += 1) {
    const topA = upperOuter + step;
    const topB = topA + 1;
    const bottomA = lowerOuter + step;
    const bottomB = bottomA + 1;
    indices.push(topA, bottomA, topB, topB, bottomA, bottomB);
  }

  // Smooth normals for the milk sheet are accumulated from its surface triangles.
  const sheetVertexEnd = positions.length / 3;
  for (let index = upperIndexStart; index < indices.length; index += 3) {
    const ia = indices[index] * 3;
    const ib = indices[index + 1] * 3;
    const ic = indices[index + 2] * 3;
    const ax = positions[ib] - positions[ia];
    const ay = positions[ib + 1] - positions[ia + 1];
    const az = positions[ib + 2] - positions[ia + 2];
    const bx = positions[ic] - positions[ia];
    const by = positions[ic + 1] - positions[ia + 1];
    const bz = positions[ic + 2] - positions[ia + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    for (const vertex of [ia, ib, ic]) {
      normals[vertex] += nx;
      normals[vertex + 1] += ny;
      normals[vertex + 2] += nz;
    }
  }
  for (let vertex = sheetStart; vertex < sheetVertexEnd; vertex += 1) {
    const offset = vertex * 3;
    const length = Math.hypot(normals[offset], normals[offset + 1], normals[offset + 2]) || 1;
    normals[offset] /= length;
    normals[offset + 1] /= length;
    normals[offset + 2] /= length;
  }

  // True smooth ellipsoids create individual beads of milk, not a blurred transparent overlay.
  const addDroplet = (cx, cy, cz, rx, ry, rz, tone) => {
    const slices = 16;
    const stacks = 12;
    const start = positions.length / 3;
    for (let lat = 0; lat <= stacks; lat += 1) {
      const phi = (lat / stacks) * Math.PI;
      for (let lon = 0; lon <= slices; lon += 1) {
        const theta = (lon / slices) * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        const crown = Math.max(0, ny);
        const taper = 1.0 - crown * 0.22;
        positions.push(
          cx + nx * rx * taper,
          cy + ny * ry + crown * crown * ry * 0.22,
          cz + nz * rz * taper,
        );
        const normalX = nx * taper / Math.max(rx, 0.0001);
        const normalY = (ny + crown * 0.26) / Math.max(ry, 0.0001);
        const normalZ = nz * taper / Math.max(rz, 0.0001);
        const normalLength = Math.hypot(normalX, normalY, normalZ) || 1;
        normals.push(normalX / normalLength, normalY / normalLength, normalZ / normalLength);
        tones.push(tone);
      }
    }
    const stride = slices + 1;
    for (let lat = 0; lat < stacks; lat += 1) {
      for (let lon = 0; lon < slices; lon += 1) {
        const a = start + lat * stride + lon;
        const b = a + stride;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  };

  // Droplets rise above alternating splash crests; scale and height vary like real liquid beads.
  const dropletAngles = [0.25, 0.72, 1.25, 1.82, 2.36, 2.94, 3.55, 4.12, 4.72, 5.31, 5.82];
  dropletAngles.forEach((angle, index) => {
    const peak = peakAt(angle);
    const radius = 1.02 + (index % 3) * 0.085;
    const size = 0.045 + (index % 4) * 0.014;
    const height = 0.02 + peak * 0.26 + (index % 3) * 0.045;
    addDroplet(
      Math.cos(angle) * radius,
      height,
      Math.sin(angle) * radius * 0.65,
      size * 0.88,
      size * (1.18 + (index % 2) * 0.5),
      size * 0.82,
      0.34 + (index % 3) * 0.16,
    );
  });

  // A few larger suspended beads add a readable sense of foreground and depth.
  addDroplet(-0.91, 0.27, 0.23, 0.07, 0.105, 0.06, 0.42);
  addDroplet(0.78, 0.36, -0.34, 0.055, 0.095, 0.052, 0.56);
  addDroplet(-0.28, 0.48, -0.70, 0.045, 0.08, 0.045, 0.3);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    tones: new Float32Array(tones),
    indices: new Uint16Array(indices),
  };
}

// Compile one shader and surface a useful console error if WebGL rejects it.
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || 'Unknown shader compilation error';
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

// MilkSplash3D owns a responsive WebGL scene, a visible CSS fallback and the product hand-off timeline.
export class MilkSplash3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.fallbackHost = canvas?.parentElement || null;
    this.gl = null;
    this.program = null;
    this.buffers = {};
    this.indexBuffer = null;
    this.uniforms = {};
    this.indexCount = 0;
    this.initialized = false;
    this.contextLost = false;
    this.enabled = false;
    this.fallback = false;
    this.webglFailed = false;
    this.phase = 'idle';
    this.phaseStarted = 0;
    this.burst = 0;
    this.opacity = 0;
    this.scroll = 0;
    this.targetScroll = 0;
    this.hasShownProduct = false;
    this.pendingProductRender = null;
    this.frame = 0;
    this.fallbackTimer = 0;

    // Desktop animation begins at 761px; the heavier WebGL renderer is reserved for 1024px+.
    this.desktopQuery = window.matchMedia('(min-width: 761px)');
    this.webglQuery = window.matchMedia('(min-width: 1024px)');
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.handleEnvironmentChange = () => this.syncEnvironment();
    this.handleResize = () => this.resize();
    this.handleContextLost = (event) => {
      event.preventDefault();
      this.contextLost = true;
      this.webglFailed = true;
      this.enabled = false;
      this.stopFrame();
      this.canvas.classList.remove('is-visible');
      this.activateFallback();
      if (this.hasShownProduct && this.desktopQuery.matches && !this.motionQuery.matches && !document.hidden) {
        this.startFallbackBurst();
      }
    };
    this.handleContextRestored = () => {
      this.contextLost = false;
      this.webglFailed = false;
      this.fallback = false;
      this.initialized = false;
      this.program = null;
      this.buffers = {};
      this.indexBuffer = null;
      this.syncEnvironment();
    };

    this.canvas?.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas?.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.desktopQuery.addEventListener?.('change', this.handleEnvironmentChange);
    this.webglQuery.addEventListener?.('change', this.handleEnvironmentChange);
    this.motionQuery.addEventListener?.('change', this.handleEnvironmentChange);
    // Older WebKit versions expose MediaQueryList.addListener instead of addEventListener.
    if (!this.desktopQuery.addEventListener) this.desktopQuery.addListener(this.handleEnvironmentChange);
    if (!this.webglQuery.addEventListener) this.webglQuery.addListener(this.handleEnvironmentChange);
    if (!this.motionQuery.addEventListener) this.motionQuery.addListener(this.handleEnvironmentChange);
    document.addEventListener('visibilitychange', this.handleEnvironmentChange);
    window.addEventListener('resize', this.handleResize, { passive: true });

    this.syncEnvironment();
  }

  // Keep the decorative animation on all desktop/tablet widths; use WebGL only when the viewport is wide enough.
  syncEnvironment() {
    const shouldAnimate = this.desktopQuery.matches && !this.motionQuery.matches && !document.hidden;
    if (!shouldAnimate) {
      this.enabled = false;
      this.stopFrame();
      if (this.pendingProductRender) {
        this.pendingProductRender();
        this.pendingProductRender = null;
      }
      this.phase = 'idle';
      this.opacity = 0;
      this.canvas?.classList.remove('is-visible');
      if (this.canvas) this.canvas.hidden = true;
      this.clearFallbackState();
      this.fallbackHost?.classList.remove('has-webgl-milk');
      return;
    }

    // At 761–1023px, preserve the complete milk burst/retract timeline with the local transparent PNG.
    // This also keeps product changes animated on compact desktop windows and tablet landscape layouts.
    if (!this.webglQuery.matches || this.webglFailed || this.contextLost) {
      this.activateFallback();
      if (this.hasShownProduct && !this.fallbackHost?.classList.contains('splash-hold')) {
        this.startFallbackBurst();
      }
      return;
    }

    if (this.canvas) this.canvas.hidden = false;
    try {
      if (!this.initialized || !this.gl) {
        const contextOptions = {
          alpha: true,
          antialias: true,
          depth: true,
          premultipliedAlpha: true,
          powerPreference: 'high-performance',
        };
        // Try the standard WebGL name first and the legacy alias for older embedded Chromium builds.
        this.gl = this.canvas.getContext('webgl', contextOptions)
          || this.canvas.getContext('experimental-webgl', contextOptions);
        if (!this.gl) throw new Error('WebGL context is unavailable.');
        this.initialize();
      }
      this.enabled = true;
      this.fallback = false;
      // Hide the static splash only after WebGL has initialized successfully.
      this.fallbackHost?.classList.add('has-webgl-milk');
      this.fallbackHost?.classList.remove('has-milk-splash-fallback');
      this.resize();
      if (this.hasShownProduct) this.startBurst();
    } catch (error) {
      this.webglFailed = true;
      console.warn('MELLOWDAY milk splash switched to its local fallback:', error.message);
      this.activateFallback();
      if (this.hasShownProduct) this.startFallbackBurst();
    }
  }

  // Stop the render loop and any delayed fallback phase before changing rendering modes.
  stopFrame() {
    if (this.frame) window.cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  // Keep the decorative liquid available even when a browser blocks WebGL or loses its context.
  activateFallback() {
    this.enabled = false;
    this.fallback = true;
    this.fallbackHost?.classList.remove('has-webgl-milk');
    this.stopFrame();
    window.clearTimeout(this.fallbackTimer);
    this.fallbackHost?.classList.remove('splash-burst', 'splash-hold', 'splash-retract');
    if (this.canvas) {
      this.canvas.hidden = true;
      this.canvas.classList.remove('is-visible');
    }
    this.fallbackHost?.classList.add('has-milk-splash-fallback');
  }

  // Remove fallback classes when mobile/reduced-motion intentionally disables the whole effect.
  clearFallbackState() {
    window.clearTimeout(this.fallbackTimer);
    this.fallbackHost?.classList.remove(
      'has-milk-splash-fallback', 'splash-burst', 'splash-hold', 'splash-retract',
    );
  }

  // Prepare shader program, vertex buffers, alpha blending and depth testing.
  initialize() {
    const gl = this.gl;
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    this.program = gl.createProgram();
    gl.attachShader(this.program, vertexShader);
    gl.attachShader(this.program, fragmentShader);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) || 'Unable to link milk splash shader.');
    }

    const geometry = createSplashGeometry();
    this.indexCount = geometry.indices.length;
    this.buffers = {};
    this.buffers.position = this.createBuffer('aPosition', geometry.positions, 3);
    this.buffers.normal = this.createBuffer('aNormal', geometry.normals, 3);
    this.buffers.tone = this.createBuffer('aTone', geometry.tones, 1);
    this.indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

    this.uniforms = {
      aspect: gl.getUniformLocation(this.program, 'uAspect'),
      burst: gl.getUniformLocation(this.program, 'uBurst'),
      time: gl.getUniformLocation(this.program, 'uTime'),
      opacity: gl.getUniformLocation(this.program, 'uOpacity'),
      scroll: gl.getUniformLocation(this.program, 'uScroll'),
    };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    this.initialized = true;

    // ResizeObserver is optional; the regular resize listener remains as the universal fallback.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver?.disconnect();
      this.resizeObserver = new ResizeObserver(() => this.resize());
      if (this.canvas.parentElement) this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  // Upload one vertex attribute buffer and connect it to the active shader program.
  createBuffer(attributeName, data, size) {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const location = gl.getAttribLocation(this.program, attributeName);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    return { buffer, location, size };
  }

  // Match drawing-buffer size to the hero frame while capping device-pixel-ratio cost.
  resize() {
    if (!this.enabled || !this.gl || !this.canvas || this.canvas.hidden) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.gl.viewport(0, 0, width, height);
      if (this.phase === 'hold') this.draw(performance.now());
    }
  }

  // Scroll offset is smoothed in the render loop and only affects the desktop liquid surface.
  setScroll(progress) {
    const normalized = Math.max(0, Math.min(1, Number(progress) || 0));
    if (!this.desktopQuery.matches) return;
    if (!this.enabled) {
      if (this.fallback && this.fallbackHost) {
        const driftX = Math.sin(normalized * Math.PI * 2) * 5;
        const driftY = Math.cos(normalized * Math.PI * 2) * 4;
        this.fallbackHost.style.setProperty('--milk-scroll-x', `${driftX.toFixed(2)}px`);
        this.fallbackHost.style.setProperty('--milk-scroll-y', `${driftY.toFixed(2)}px`);
      }
      return;
    }
    this.targetScroll = normalized;
    if (this.phase === 'hold') this.requestFrame();
  }

  // First render appears with a single splash; later selections retract the old splash first.
  transition(renderProduct) {
    if (!this.enabled) {
      if (this.fallback && this.desktopQuery.matches && !this.motionQuery.matches) {
        if (!this.hasShownProduct) {
          this.hasShownProduct = true;
          renderProduct();
          this.startFallbackBurst();
        } else {
          this.transitionFallback(renderProduct);
        }
      } else {
        this.hasShownProduct = true;
        renderProduct();
      }
      return;
    }
    if (!this.hasShownProduct) {
      this.hasShownProduct = true;
      renderProduct();
      this.startBurst();
      return;
    }
    this.pendingProductRender = renderProduct;
    this.phase = 'retract';
    this.phaseStarted = performance.now();
    this.requestFrame();
  }

  // CSS fallback keeps the same timing when WebGL context creation is unavailable.
  transitionFallback(renderProduct) {
    window.clearTimeout(this.fallbackTimer);
    if (!this.hasShownProduct) {
      this.hasShownProduct = true;
      renderProduct();
      this.startFallbackBurst();
      return;
    }
    this.fallbackHost?.classList.remove('splash-burst', 'splash-hold');
    this.fallbackHost?.classList.add('splash-retract');
    this.fallbackTimer = window.setTimeout(() => {
      renderProduct();
      this.startFallbackBurst();
    }, 380);
  }

  // Hold a small volume of warm-white milk around the selected product between selections.
  startFallbackBurst() {
    if (!this.fallbackHost || !this.desktopQuery.matches || this.motionQuery.matches) return;
    window.clearTimeout(this.fallbackTimer);
    this.fallbackHost.classList.remove('splash-retract', 'splash-hold');
    this.fallbackHost.classList.add('has-milk-splash-fallback', 'splash-burst');
    this.fallbackTimer = window.setTimeout(() => {
      this.fallbackHost.classList.remove('splash-burst');
      this.fallbackHost.classList.add('splash-hold');
    }, 760);
  }

  // Begin the outward milk movement after the incoming product has been painted.
  startBurst() {
    if (!this.enabled || !this.canvas || this.canvas.hidden) return;
    this.phase = 'burst';
    this.phaseStarted = performance.now();
    this.burst = 0.08;
    this.opacity = 0;
    this.canvas.classList.add('is-visible');
    this.requestFrame();
  }

  // Ensure only one animation-frame loop exists at a time.
  requestFrame() {
    if (!this.frame && this.enabled && !document.hidden) {
      this.frame = window.requestAnimationFrame((time) => this.animate(time));
    }
  }

  // Animate retract and expansion with cubic easing; hold and softly react to page scrolling.
  animate(time) {
    this.frame = 0;
    if (!this.enabled || !this.gl || this.contextLost) return;
    if (this.phase === 'retract') {
      const progress = Math.min(1, (time - this.phaseStarted) / 420);
      const eased = progress * progress * (3 - 2 * progress);
      this.burst = 1 - eased;
      this.opacity = 0.94 * (1 - eased);
      this.draw(time);
      if (progress >= 1) {
        const renderProduct = this.pendingProductRender;
        this.pendingProductRender = null;
        renderProduct?.();
        this.startBurst();
        return;
      }
    } else if (this.phase === 'burst') {
      const progress = Math.min(1, (time - this.phaseStarted) / 820);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.burst = 0.08 + eased * 0.92;
      this.opacity = eased * 0.96;
      this.draw(time);
      if (progress >= 1) {
        this.phase = 'hold';
        this.burst = 1;
        this.opacity = 0.96;
        this.draw(time);
        if (Math.abs(this.targetScroll - this.scroll) > 0.002) this.requestFrame();
        return;
      }
    } else if (this.phase === 'hold') {
      const difference = this.targetScroll - this.scroll;
      if (Math.abs(difference) > 0.0015) {
        this.scroll += difference * 0.16;
        this.draw(time);
        this.requestFrame();
        return;
      }
      this.scroll = this.targetScroll;
      this.draw(time);
      return;
    }
    this.requestFrame();
  }

  // Draw the milk membrane and glossy droplets with direct key/fill highlights and depth.
  draw(time = performance.now()) {
    if (!this.enabled || !this.gl || !this.program || this.contextLost || !this.canvas.width) return;
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    for (const attribute of Object.values(this.buffers)) {
      gl.bindBuffer(gl.ARRAY_BUFFER, attribute.buffer);
      gl.enableVertexAttribArray(attribute.location);
      gl.vertexAttribPointer(attribute.location, attribute.size, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.uniform1f(this.uniforms.aspect, this.canvas.width / Math.max(1, this.canvas.height));
    gl.uniform1f(this.uniforms.burst, this.burst);
    gl.uniform1f(this.uniforms.time, time * 0.001);
    gl.uniform1f(this.uniforms.opacity, this.opacity);
    gl.uniform1f(this.uniforms.scroll, this.scroll);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    this.canvas.classList.toggle('is-visible', this.opacity > 0.02);
  }
}

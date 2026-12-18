(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('world');
  const lab = $('lab');
  const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = matchMedia('(max-width: 700px)').matches;
  const presets = [
    { name: 'Aliran Tenang', message: 'Kekentalan meredam gejolak dan menjaga aliran rapi.', flow: .40, viscosity: .82, field: 'calm', obstacle: false },
    { name: 'Pusaran', message: 'Nonlinearitas menggulung aliran menjadi pusaran.', flow: .62, viscosity: .30, field: 'vortex', obstacle: false },
    { name: 'Tabrak Rintangan', message: 'Rintangan membelah aliran dan meninggalkan pusaran jejak.', flow: .60, viscosity: .42, field: 'obstacle', obstacle: true },
    { name: 'Kental vs Encer', message: 'Satu perubahan kekentalan mengubah perilaku aliran.', flow: .52, viscosity: .88, field: 'compare', obstacle: false },
    { name: 'Nyaris Meledak', message: 'Intuisi blowup: inti menyempit, kecepatan melonjak.', flow: .72, viscosity: .12, field: 'pinch', obstacle: false }
  ];
  const state = {
    preset: 0, field: 'calm', obstacle: false, paused: prefersReducedMotion,
    presenter: false, orbit: false, autoRotate: false, timerOn: false,
    timerLeft: 75, viscosity: .72, flow: .54, viscosityTarget: .72,
    flowTarget: .54, particleCount: isMobile ? 2500 : 6000, trail: .55,
    vortices: [], dragging: false, pointer: { x: 0, y: 0, dx: 0, dy: 0 },
    simTime: 0, presetStart: 0, frame: 0, fps: 0, speed: 0, energy: 0,
    helpSeen: false, lastInteraction: 0, runSequence: 0,
    activePointers: new Map(), pinchDistance: 0
  };
  const reducedMotionStart = prefersReducedMotion;

  const formatCount = (n) => Math.round(n).toLocaleString('id-ID');
  const setVisibleText = (id, value) => { const el = $(id); if (el) el.textContent = value; };

  if (isMobile) document.body.classList.add('collapsed-mobile');
  if (prefersReducedMotion) setVisibleText('pauseButton', '▶ Lanjut');

  // These indicators are measurements of the particle model, not CFD outputs.
  const ui = {
    presetName: $('presetName'), presetMessage: $('presetMessage'),
    presetIndex: $('presetIndex'), speed: $('speedStat'), energy: $('energyStat'),
    particles: $('particleStat'), vortices: $('vortexStat'), vortexCount: $('vortexCount'),
    fps: $('fps'), blowup: $('blowupTag'), viscosity: $('viscosity'), flow: $('flow'),
    count: $('particleCount'), trail: $('trail'), viscosityValue: $('viscosityValue'),
    flowValue: $('flowValue'), particleValue: $('particleValue'), trailValue: $('trailValue')
  };

  function updateReadouts() {
    ui.particles.textContent = formatCount(state.particleCount);
    ui.vortices.textContent = `${state.vortices.length} / 6`;
    ui.vortexCount.textContent = `${state.vortices.length}/6`;
    ui.speed.textContent = state.speed.toFixed(2);
    ui.energy.textContent = state.energy.toFixed(2);
    ui.viscosity.value = String(Math.round(state.viscosityTarget * 100));
    ui.flow.value = String(Math.round(state.flowTarget * 100));
    ui.count.value = String(state.particleCount);
    ui.trail.value = String(Math.round(state.trail * 100));
    ui.viscosityValue.textContent = `${Math.round(state.viscosityTarget * 100)}%`;
    ui.flowValue.textContent = `${Math.round(state.flowTarget * 100)}%`;
    ui.particleValue.textContent = formatCount(state.particleCount);
    ui.trailValue.textContent = `${Math.round(state.trail * 100)}%`;
    $('obstacleState').textContent = state.obstacle ? 'AKTIF' : 'MATI';
    $('obstacleButton').classList.toggle('on', state.obstacle);
    $('vortexButton').disabled = state.vortices.length >= 6;
    $('vortexButton').style.opacity = state.vortices.length >= 6 ? '.55' : '1';
    $('autoRotateState').textContent = state.autoRotate ? 'AKTIF' : 'MATI';
    $('autoRotateButton').classList.toggle('on', state.autoRotate);
    $('timerState').textContent = state.timerOn ? 'AKTIF' : 'MATI';
    $('timerToggle').classList.toggle('on', state.timerOn);
    $('pauseButton').innerHTML = state.paused ? '<span>▶</span> Lanjut' : '<span>Ⅱ</span> Jeda';
    $('presentPause').textContent = state.paused ? '▶' : 'Ⅱ';
    $('stirMode').classList.toggle('active', !state.orbit);
    $('orbitMode').classList.toggle('active', state.orbit);
    $('stirMode').setAttribute('aria-pressed', String(!state.orbit));
    $('orbitMode').setAttribute('aria-pressed', String(state.orbit));
    ui.fps.textContent = state.fps > 0 ? `${Math.round(state.fps)} FPS` : '-- FPS';
  }

  function revealInteraction() {
    if (state.helpSeen) return;
    state.helpSeen = true;
    $('hint').classList.add('hint-gone');
    setTimeout(() => { $('hint').style.display = 'none'; }, 450);
  }
  setTimeout(() => { if (!state.helpSeen) { $('hint').classList.add('hint-gone'); setTimeout(() => { $('hint').style.display = 'none'; }, 450); } }, 4000);

  function setPreset(index, opts = {}) {
    const next = (index + presets.length) % presets.length;
    const preset = presets[next];
    state.preset = next;
    state.field = preset.field;
    state.obstacle = preset.obstacle;
    state.viscosityTarget = preset.viscosity;
    state.flowTarget = preset.flow;
    state.presetStart = state.simTime;
    const cameraTargets = [[.28, 1.26, 12.6], [.62, 1.12, 11.8], [-.26, 1.18, 12.2], [.02, 1.38, 12.8], [.34, .92, 10.8]][next];
    cameraTargetTheta = cameraTargets[0]; cameraTargetPhi = cameraTargets[1]; cameraTargetRadius = cameraTargets[2]; cameraTween = threeReady;
    state.runSequence = next === 4 ? state.runSequence + 1 : 0;
    state.vortices = [];
    if (preset.field === 'vortex' || preset.field === 'obstacle') addVortex(preset.field === 'obstacle' ? 2 : 1, false);
    if (threeReady) updateVortexVisuals();
    ui.presetName.textContent = preset.name;
    ui.presetMessage.textContent = preset.message;
    ui.presetIndex.textContent = String(next + 1).padStart(2, '0');
    ui.blowup.hidden = preset.field !== 'pinch';
    updateReadouts();
    if (next === 3 && !opts.noCompare) runCompare();
    revealInteraction();
  }

  function runCompare() {
    const flash = $('compareFlash');
    flash.textContent = 'KENTAL';
    flash.classList.remove('show');
    void flash.offsetWidth;
    flash.classList.add('show');
    const token = state.runSequence;
    setTimeout(() => {
      if (state.preset !== 3 || state.runSequence !== token) return;
      state.viscosityTarget = .14;
      ui.presetMessage.textContent = presets[3].message;
      flash.textContent = 'ENCER';
      flash.classList.remove('show');
      void flash.offsetWidth;
      flash.classList.add('show');
      updateReadouts();
    }, 1050);
  }

  function toggleViscosity() {
    state.viscosityTarget = state.viscosityTarget > .5 ? .14 : .88;
    const word = state.viscosityTarget > .5 ? 'KENTAL' : 'ENCER';
    const flash = $('compareFlash');
    flash.textContent = word;
    flash.classList.remove('show');
    void flash.offsetWidth;
    flash.classList.add('show');
    revealInteraction();
    updateReadouts();
  }

  function addVortex(x = 0, show = true) {
    if (state.vortices.length >= 6) return;
    state.vortices.push({ x: x === 2 ? .7 : (Math.random() - .5) * 3.2, y: (Math.random() - .5) * 1.8, z: (Math.random() - .5) * 1.5, radius: .8 + Math.random() * .5, strength: .65 + Math.random() * .35, sign: Math.random() > .5 ? 1 : -1 });
    updateReadouts();
    revealInteraction();
    if (show) {
      state.field = 'vortex';
      if (vortexVisuals) updateVortexVisuals();
    }
  }

  function panicReset() {
    state.paused = false;
    state.orbit = false;
    state.autoRotate = false;
    state.timerOn = false;
    state.timerLeft = 75;
    $('demoTimer').classList.remove('active', 'urgent');
    state.particleCount = isMobile ? 2500 : 6000;
    state.trail = .55;
    state.simTime = 0;
    state.speed = 0;
    state.energy = 0;
    setPreset(0, { noCompare: true });
    state.vortices = [];
    state.obstacle = false;
    state.viscosity = .72;
    state.flow = .54;
    if (threeReady) resetThreeParticles();
    if (fallbackReady) resetFallbackParticles();
    if (threeReady) {
      cameraTheta = cameraTargetTheta = .28;
      cameraPhi = cameraTargetPhi = 1.26;
      cameraRadius = cameraTargetRadius = 12.6;
      cameraTween = false; updateCamera();
    }
    if (fallbackReady) fallbackTime = 0;
    state.helpSeen = true;
    $('hint').style.display = 'none';
    updateReadouts();
  }

  function togglePresenter(force) {
    state.presenter = typeof force === 'boolean' ? force : !state.presenter;
    lab.classList.toggle('presenter-mode', state.presenter);
    revealInteraction();
  }

  function toggleTimer(force) {
    state.timerOn = typeof force === 'boolean' ? force : !state.timerOn;
    const timer = $('demoTimer');
    timer.classList.toggle('active', state.timerOn);
    if (!state.timerOn) timer.classList.remove('urgent');
    updateReadouts();
  }

  function updateTimer(dt) {
    if (!state.timerOn) return;
    state.timerLeft = Math.max(0, state.timerLeft - dt);
    const seconds = Math.ceil(state.timerLeft);
    setVisibleText('timerValue', `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
    $('demoTimer').classList.toggle('urgent', state.timerLeft <= 10);
    if (state.timerLeft <= 0) {
      state.timerOn = false;
      $('demoTimer').classList.remove('active');
      updateReadouts();
    }
  }

  function openScience() {
    $('modalBackdrop').hidden = false;
    $('scienceClose').focus();
    revealInteraction();
  }
  function closeScience() { $('modalBackdrop').hidden = true; }

  function nextPreset() { setPreset(state.preset + 1); }

  // Three.js r147 scene. The particle field is a visual model, never a numerical solver.
  let threeReady = false;
  let fallbackReady = false;
  let fallbackCanvas, fallbackCtx, fallbackParticles = [], fallbackTime = 0;
  let renderer, scene, camera, particleGeometry, trailGeometry, particleMaterial, trailMaterial;
  let positionArray, colorArray, trailPositionArray, trailColorArray, historyArray, historyDepth = 9;
  let particles, trails, tank, obstacleMesh, vortexVisuals = [], glow;
  let cameraTheta = .28, cameraPhi = 1.26, cameraRadius = 12.6;
  let cameraTargetTheta = .28, cameraTargetPhi = 1.26, cameraTargetRadius = 12.6, cameraTween = false;

  function makeScene() {
    if (!window.THREE) return false;
    try {
      const T = window.THREE;
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(innerWidth, innerHeight, false);
      renderer.setClearColor(0x061315, 0);
      renderer.outputEncoding = T.sRGBEncoding;
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(43, innerWidth / innerHeight, .1, 80);
      updateCamera();
      scene.add(new T.HemisphereLight(0x93fff3, 0x183735, 1.65));
      const key = new T.PointLight(0x5adbc8, 2.4, 26); key.position.set(-4, 4, 5); scene.add(key);
      const fill = new T.PointLight(0xffcb7a, 1.1, 18); fill.position.set(4, -2, -4); scene.add(fill);

      tank = makeTank(T);
      scene.add(tank);
      const count = 8000;
      positionArray = new Float32Array(count * 3);
      colorArray = new Float32Array(count * 3);
      historyArray = new Float32Array(count * historyDepth * 3);
      trailPositionArray = new Float32Array(count * 8 * 2 * 3);
      trailColorArray = new Float32Array(count * 8 * 2 * 3);
      randomizeArrays(count);
      particleGeometry = new T.BufferGeometry();
      particleGeometry.setAttribute('position', new T.BufferAttribute(positionArray, 3).setUsage(T.DynamicDrawUsage));
      particleGeometry.setAttribute('color', new T.BufferAttribute(colorArray, 3).setUsage(T.DynamicDrawUsage));
      particleGeometry.setDrawRange(0, state.particleCount);
      particleMaterial = new T.PointsMaterial({ size: isMobile ? .07 : .085, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: .93, depthWrite: false, blending: T.AdditiveBlending });
      particles = new T.Points(particleGeometry, particleMaterial);
      scene.add(particles);

      trailGeometry = new T.BufferGeometry();
      trailGeometry.setAttribute('position', new T.BufferAttribute(trailPositionArray, 3).setUsage(T.DynamicDrawUsage));
      trailGeometry.setAttribute('color', new T.BufferAttribute(trailColorArray, 3).setUsage(T.DynamicDrawUsage));
      trailGeometry.setDrawRange(0, 0);
      trailMaterial = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .36, depthWrite: false, blending: T.AdditiveBlending });
      trails = new T.LineSegments(trailGeometry, trailMaterial);
      scene.add(trails);

      obstacleMesh = new T.Mesh(new T.SphereGeometry(.62, 32, 24), new T.MeshStandardMaterial({ color: 0x173c40, emissive: 0x0b3134, metalness: .45, roughness: .28, transparent: true, opacity: .95 }));
      obstacleMesh.position.set(.3, 0, 0);
      const edge = new T.Mesh(new T.SphereGeometry(.64, 28, 20), new T.MeshBasicMaterial({ color: 0x71f2db, wireframe: true, transparent: true, opacity: .28 }));
      obstacleMesh.add(edge); obstacleMesh.visible = false; scene.add(obstacleMesh);
      glow = new T.Mesh(new T.SphereGeometry(.19, 22, 18), new T.MeshBasicMaterial({ color: 0xff9b73, transparent: true, opacity: .55 }));
      glow.position.set(0, 0, 0); glow.visible = false; scene.add(glow);
      threeReady = true;
      updateVortexVisuals();
      $('fallbackNotice').hidden = true;
      return true;
    } catch (error) {
      console.warn('WebGL indisponibel:', error.message);
      $('webglError').hidden = false;
      return false;
    }
  }

  function makeTank(T) {
    const group = new T.Group();
    const points = [];
    const x = [-6.2, 6.2], y = [-3.1, 3.1], z = [-2.8, 2.8];
    for (const xx of x) for (const yy of y) points.push([xx, yy, z[0]], [xx, yy, z[1]]);
    for (const xx of x) for (const zz of z) points.push([xx, y[0], zz], [xx, y[1], zz]);
    for (const yy of y) for (const zz of z) points.push([x[0], yy, zz], [x[1], yy, zz]);
    const geometry = new T.BufferGeometry().setFromPoints(points.map(p => new T.Vector3(...p)));
    group.add(new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0x7accc2, transparent: true, opacity: .13 })));
    const gridPoints = [];
    for (let yi = -2; yi <= 2; yi++) {
      gridPoints.push(new T.Vector3(-5.9, yi * 1.05, -2.78), new T.Vector3(5.9, yi * 1.05, -2.78));
    }
    for (let zi = -2; zi <= 2; zi++) {
      gridPoints.push(new T.Vector3(-5.9, -2.9, zi * 1.05), new T.Vector3(5.9, -2.9, zi * 1.05));
    }
    const grid = new T.BufferGeometry().setFromPoints(gridPoints);
    group.add(new T.LineSegments(grid, new T.LineBasicMaterial({ color: 0x3d7776, transparent: true, opacity: .12 })));
    return group;
  }

  function randomizeArrays(count = 8000) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * 12 - 6;
      const y = Math.random() * 5.8 - 2.9;
      const z = Math.random() * 5.2 - 2.6;
      positionArray[i * 3] = x; positionArray[i * 3 + 1] = y; positionArray[i * 3 + 2] = z;
      for (let h = 0; h < historyDepth; h++) {
        const offset = (i * historyDepth + h) * 3;
        historyArray[offset] = x; historyArray[offset + 1] = y; historyArray[offset + 2] = z;
      }
    }
  }

  function resetThreeParticles() {
    if (!threeReady) return;
    randomizeArrays();
    state.frame = 0;
    particleGeometry.attributes.position.needsUpdate = true;
    trailGeometry.setDrawRange(0, 0);
  }

  function updateCamera() {
    if (!camera) return;
    cameraPhi = Math.max(.52, Math.min(2.35, cameraPhi));
    cameraRadius = Math.max(8.5, Math.min(16, cameraRadius));
    camera.position.set(cameraRadius * Math.sin(cameraPhi) * Math.sin(cameraTheta), cameraRadius * Math.cos(cameraPhi), cameraRadius * Math.sin(cameraPhi) * Math.cos(cameraTheta));
    camera.lookAt(0, 0, 0);
  }

  function updateVortexVisuals() {
    if (!threeReady || !window.THREE) return;
    const T = window.THREE;
    while (vortexVisuals.length > state.vortices.length) {
      const mesh = vortexVisuals.pop(); scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose();
    }
    while (vortexVisuals.length < state.vortices.length) {
      const mesh = new T.Mesh(new T.TorusGeometry(.64, .012, 5, 72), new T.MeshBasicMaterial({ color: 0x39dcca, transparent: true, opacity: .38, blending: T.AdditiveBlending }));
      mesh.rotation.x = Math.PI / 2; scene.add(mesh); vortexVisuals.push(mesh);
    }
    vortexVisuals.forEach((mesh, i) => { const v = state.vortices[i]; mesh.position.set(v.x, v.y, v.z); mesh.scale.setScalar(v.radius / .64); });
  }

  function colorForSpeed(speed) {
    const T = window.THREE;
    const t = Math.max(0, Math.min(1, speed / 2.4));
    const stops = [[.06, .73, .72], [.35, .85, .56], [.98, .78, .34], [1, .31, .43]];
    const scaled = t * 3, index = Math.min(2, Math.floor(scaled)), a = scaled - index;
    const c0 = stops[index], c1 = stops[index + 1];
    return [T.MathUtils.lerp(c0[0], c1[0], a), T.MathUtils.lerp(c0[1], c1[1], a), T.MathUtils.lerp(c0[2], c1[2], a)];
  }

  function velocityAt(x, y, z, dt) {
    let vx = state.flow * 1.05;
    let vy = .025 * Math.sin(state.simTime * .75 + x * .32);
    let vz = .025 * Math.cos(state.simTime * .65 + x * .25);
    const blend = state.viscosity;
    if (state.field === 'vortex' || state.field === 'obstacle') {
      const dx = x + .55, dz = z;
      const r2 = dx * dx + dz * dz + .17;
      const strength = (state.field === 'obstacle' ? .92 : 1.05) * (1.1 - blend * .5);
      const spin = strength * Math.exp(-r2 / 4.8);
      vx += -dz * spin;
      vz += dx * spin;
      vy += .07 * Math.sin(state.simTime * 1.4 + z);
    }
    if (state.field === 'compare') {
      const dx = x + .2, dz = z, r2 = dx * dx + dz * dz + .2;
      const spin = .82 * (1 - blend) * Math.exp(-r2 / 4.2);
      vx += -dz * spin;
      vz += dx * spin;
    }
    if (state.field === 'pinch') {
      const radius = Math.sqrt(x * x + z * z) + .03;
      const time = Math.max(0, state.simTime - state.presetStart);
      const core = Math.max(.23, .82 - time * .035);
      const radial = Math.min(1.6, .22 + .72 / Math.max(core, radius * .8));
      const nearCore = Math.exp(-radius * radius / (core * core * 3.2));
      vx += -x / radius * radial * (.65 + nearCore);
      vz += -z / radius * radial * (.65 + nearCore);
      vy += 1.25 * y * (.65 + nearCore);
      const swirl = (1.5 + nearCore * .95) / Math.max(.58, radius);
      vx += -z / radius * swirl;
      vz += x / radius * swirl;
    }
    for (const vortex of state.vortices) {
      const dx = x - vortex.x, dz = z - vortex.z;
      const r2 = dx * dx + dz * dz + .12;
      const strength = vortex.strength * Math.exp(-r2 / (vortex.radius * vortex.radius * 2.6));
      vx += -dz * strength * vortex.sign;
      vz += dx * strength * vortex.sign;
    }
    if (state.obstacle) {
      const dx = x - .3, dy = y, dz = z;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz) || .001;
      if (r < .94) {
        const push = (.94 - r) * 8;
        vx += dx / r * push;
        vy += dy / r * push;
        vz += dz / r * push;
      } else if (Math.abs(dx) < 2.2 && Math.abs(y) < 1.5 && Math.abs(z) < 1.5) {
        const wake = Math.exp(-((dx - 1.25) ** 2) / 2.1 - (y * y + z * z) / 1.3);
        vx -= .35 * wake;
        vz += z * .7 * wake;
        vy -= y * .5 * wake;
      }
    }
    if (state.dragging && !state.orbit) {
      const px = state.pointer.x * 6.1, py = -state.pointer.y * 3.1;
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy + z * z * .55;
      const force = 3.5 * Math.exp(-d2 / 2.2);
      vx += (state.pointer.dx * .07 + .3) * force;
      vy += -state.pointer.dy * .075 * force;
      vz += Math.sin(state.simTime * 3 + x) * .12 * force;
    }
    const damping = .72 + (1 - blend) * .28;
    return [vx * damping, vy * damping, vz * damping];
  }

  function stepThree(dt) {
    if (!threeReady) return;
    const count = state.particleCount;
    const pa = particleGeometry.attributes.position;
    const ca = particleGeometry.attributes.color;
    const positions = pa.array, colors = ca.array;
    const historySlot = state.frame % historyDepth;
    const trailsPositions = trailPositionArray, trailsColors = trailColorArray;
    const visibleTrail = state.trail <= .01 ? 0 : Math.max(1, Math.round(1 + state.trail * 6));
    let speedSum = 0, energySum = 0;
    const step = dt * 1.1;
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      let x = positions[o], y = positions[o + 1], z = positions[o + 2];
      const v = velocityAt(x, y, z, step);
      x += v[0] * step; y += v[1] * step; z += v[2] * step;
      if (x > 6.1) { x = -6.1; y = Math.random() * 5.8 - 2.9; z = Math.random() * 5.2 - 2.6; }
      if (x < -6.1) x = 6.05;
      if (y > 3 || y < -3) y *= -.96;
      if (z > 2.7 || z < -2.7) z *= -.96;
      positions[o] = x; positions[o + 1] = y; positions[o + 2] = z;
      const historyOffset = (i * historyDepth + historySlot) * 3;
      historyArray[historyOffset] = x; historyArray[historyOffset + 1] = y; historyArray[historyOffset + 2] = z;
      const speed = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
      const rgb = colorForSpeed(speed);
      colors[o] = rgb[0]; colors[o + 1] = rgb[1]; colors[o + 2] = rgb[2];
      speedSum += speed; energySum += speed * speed;
      for (let k = 0; k < visibleTrail; k++) {
        const seg = (i * 8 + k) * 6;
        const h0 = (i * historyDepth + (historySlot - k + historyDepth) % historyDepth) * 3;
        const h1 = (i * historyDepth + (historySlot - k - 1 + historyDepth * 2) % historyDepth) * 3;
        trailsPositions[seg] = historyArray[h0]; trailsPositions[seg + 1] = historyArray[h0 + 1]; trailsPositions[seg + 2] = historyArray[h0 + 2];
        trailsPositions[seg + 3] = historyArray[h1]; trailsPositions[seg + 4] = historyArray[h1 + 1]; trailsPositions[seg + 5] = historyArray[h1 + 2];
        const alpha = 1 - k / Math.max(1, visibleTrail);
        for (let a = 0; a < 2; a++) {
          const ci = seg + a * 3;
          trailsColors[ci] = rgb[0] * alpha; trailsColors[ci + 1] = rgb[1] * alpha; trailsColors[ci + 2] = rgb[2] * alpha;
        }
      }
    }
    particleGeometry.setDrawRange(0, count);
    pa.needsUpdate = true; ca.needsUpdate = true;
    trailGeometry.setDrawRange(0, count * visibleTrail * 2);
    trailGeometry.attributes.position.needsUpdate = true;
    trailGeometry.attributes.color.needsUpdate = true;
    state.speed = speedSum / Math.max(1, count);
    state.energy = energySum / Math.max(1, count) / 2;
    particleMaterial.size = (isMobile ? .065 : .08) * Math.max(.7, 1.08 - (cameraRadius - 10) * .025);
    obstacleMesh.visible = state.obstacle;
    if (glow) {
      glow.visible = state.field === 'pinch';
      const core = Math.max(.22, .8 - Math.max(0, state.simTime - state.presetStart) * .035);
      glow.scale.setScalar(core);
      glow.material.opacity = .26 + .18 * Math.sin(state.simTime * 3.8);
    }
    vortexVisuals.forEach((mesh, i) => { mesh.rotation.y += dt * (i % 2 ? -1 : 1) * .7; });
    if (state.autoRotate) { cameraTheta += dt * .1; updateCamera(); }
    if (state.frame % 10 === 0) updateReadouts();
    state.frame++;
  }

  // A labeled 2D fallback keeps the page responsive if the local WebGL library is absent.
  function startFallback() {
    fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.id = 'fallbackWorld';
    fallbackCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;touch-action:none';
    lab.insertBefore(fallbackCanvas, canvas.nextSibling);
    canvas.style.display = 'none';
    fallbackCtx = fallbackCanvas.getContext('2d');
    if (!fallbackCtx) { $('webglError').hidden = false; return; }
    fallbackCanvas.width = innerWidth * Math.min(devicePixelRatio || 1, 2);
    fallbackCanvas.height = innerHeight * Math.min(devicePixelRatio || 1, 2);
    fallbackCtx.scale(Math.min(devicePixelRatio || 1, 2), Math.min(devicePixelRatio || 1, 2));
    const count = 8000;
    fallbackParticles = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, history: [] }));
    fallbackReady = true;
    $('fallbackNotice').hidden = false;
    $('fallbackScience').addEventListener('click', openScience);
  }

  function resetFallbackParticles() {
    if (!fallbackReady) return;
    fallbackParticles.forEach(p => { p.x = Math.random(); p.y = Math.random(); p.vx = 0; p.vy = 0; p.history.length = 0; });
  }

  function stepFallback(dt) {
    if (!fallbackReady) return;
    const ctx = fallbackCtx, w = innerWidth, h = innerHeight;
    ctx.fillStyle = 'rgba(5,17,19,.23)';
    ctx.fillRect(0, 0, w, h);
    const cx = .52, cy = .52, pinch = state.field === 'pinch';
    let speedSum = 0, energy = 0;
    for (let particleIndex = 0; particleIndex < state.particleCount && particleIndex < fallbackParticles.length; particleIndex++) {
      const p = fallbackParticles[particleIndex];
      let vx = .035 + state.flowTarget * .075, vy = .001 * Math.sin(fallbackTime + p.x * 12);
      const dx = p.x - cx, dy = p.y - cy, r2 = dx * dx + dy * dy + .002;
      if (state.field === 'vortex' || state.field === 'obstacle' || state.field === 'compare') {
        const spin = Math.exp(-r2 * 26) * (state.field === 'compare' ? .9 * (1 - state.viscosityTarget) : 1.15 - state.viscosityTarget * .4);
        vx += -dy * spin; vy += dx * spin;
      }
      if (pinch) {
        const r = Math.sqrt(r2), core = Math.max(.015, .09 - Math.max(0, fallbackTime - state.presetStart) * .0015);
        const radial = Math.min(.11, .009 + .004 / Math.max(core, r));
        vx += -dx / r * radial + -dy / r * .025 / Math.max(.06, r);
        vy += -dy / r * radial + dx / r * .025 / Math.max(.06, r);
        vy += (p.y - cy) * .06;
      }
      for (const vortex of state.vortices) {
        const vx0 = p.x - (.5 + vortex.x * .04), vy0 = p.y - (.5 + vortex.z * .08);
        const f = Math.exp(-(vx0 * vx0 + vy0 * vy0) * 180) * .018 * vortex.sign;
        vx += -vy0 * f; vy += vx0 * f;
      }
      if (state.obstacle) {
        const ox = p.x - .52, oy = p.y - .51, r = Math.hypot(ox, oy);
        if (r < .055) { vx += ox * .12 / (r + .003); vy += oy * .12 / (r + .003); }
        if (ox > .04 && ox < .18) vy += oy * .006;
      }
      if (state.dragging && !state.orbit) {
        const gx = p.x - (.5 + state.pointer.x * .45), gy = p.y - (.5 + state.pointer.y * .42);
        const f = Math.exp(-(gx * gx + gy * gy) * 40) * .06;
        vx += f + state.pointer.dx * .0004; vy += state.pointer.dy * .0004;
      }
      const damping = .55 + (1 - state.viscosityTarget) * .45;
      p.vx = p.vx * .22 + vx * damping * (dt * 60);
      p.vy = p.vy * .22 + vy * damping * (dt * 60);
      p.x += p.vx; p.y += p.vy;
      if (p.x > 1.03) { p.x = -.02; p.y = Math.random(); }
      if (p.x < -.04) p.x = 1.01;
      if (p.y > 1 || p.y < 0) p.vy *= -.82;
      p.history.unshift([p.x * w, p.y * h]);
      if (p.history.length > Math.max(1, Math.round(1 + state.trail * 7))) p.history.pop();
      const v = Math.hypot(p.vx, p.vy) * 10;
      speedSum += v; energy += v * v;
      const hue = Math.max(0, Math.min(1, v / (pinch ? 1.3 : .9)));
      const color = hue > .78 ? `255,${Math.round(105 + (1-hue)*180)},${Math.round(125+(1-hue)*45)}` : hue > .45 ? `255,${Math.round(205 + (1-hue)*40)},${Math.round(90+(1-hue)*40)}` : `${Math.round(44+hue*140)},${Math.round(205+hue*20)},${Math.round(190-hue*90)}`;
      if (state.trail > .02 && p.history.length > 1) {
        ctx.beginPath(); ctx.moveTo(p.history[p.history.length - 1][0], p.history[p.history.length - 1][1]);
        ctx.lineTo(p.history[0][0], p.history[0][1]);
        ctx.strokeStyle = `rgba(${color},.12)`; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = `rgba(${color},.78)`;
      ctx.beginPath(); ctx.arc(p.x * w, p.y * h, pinch && Math.hypot(p.x-cx,p.y-cy)<.08 ? 2.15 : 1.25, 0, Math.PI * 2); ctx.fill();
    }
    if (state.obstacle) {
      const x = w * .52, y = h * .51;
      const grad = ctx.createRadialGradient(x - 20, y - 24, 5, x, y, 44);
      grad.addColorStop(0, '#386b69'); grad.addColorStop(.7, '#123436'); grad.addColorStop(1, '#081a1c');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(111,241,220,.25)'; ctx.lineWidth=1; ctx.stroke();
    }
    if (pinch) {
      const core = Math.max(4, 35 - Math.max(0, fallbackTime - state.presetStart) * 1.2);
      ctx.strokeStyle = `rgba(255,184,108,${.25 + .15*Math.sin(fallbackTime*2)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(w*.52,h*.51,core*2.2,core*.82,0,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(w*.52,h*.51,core*1.3,core*.49,0,0,Math.PI*2); ctx.stroke();
    }
    state.speed = speedSum / fallbackParticles.length;
    state.energy = energy / fallbackParticles.length / 2;
    fallbackTime += dt;
    if (state.frame % 10 === 0) updateReadouts();
  }

  function pointerCoords(event) {
    const rect = (threeReady ? canvas : fallbackCanvas).getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * 2 - 1, y: (event.clientY - rect.top) / rect.height * 2 - 1 };
  }
  function onPointerDown(event) {
    const p = pointerCoords(event);
    state.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (state.activePointers.size === 2) {
      const points = [...state.activePointers.values()];
      state.pinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      state.dragging = false;
    } else if (state.activePointers.size === 1) state.dragging = true;
    state.pointer.x = p.x; state.pointer.y = p.y;
    (threeReady ? canvas : fallbackCanvas)?.setPointerCapture?.(event.pointerId);
    revealInteraction();
  }
  function onPointerMove(event) {
    const p = pointerCoords(event);
    if (state.activePointers.has(event.pointerId)) state.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (state.activePointers.size >= 2 && state.orbit && threeReady) {
      const points = [...state.activePointers.values()];
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      if (state.pinchDistance > 0) cameraRadius = Math.max(8.5, Math.min(16, cameraRadius - (distance - state.pinchDistance) * .018));
      state.pinchDistance = distance;
      updateCamera();
      return;
    }
    if (state.dragging && state.orbit && threeReady) {
      cameraTween = false;
      cameraTheta -= (p.x - state.pointer.x) * 2.3;
      cameraPhi += (p.y - state.pointer.y) * 1.65;
      updateCamera();
    } else if (state.dragging && !state.orbit) {
      state.pointer.dx = (p.x - state.pointer.x) * 100;
      state.pointer.dy = (p.y - state.pointer.y) * 100;
    }
    state.pointer.x = p.x; state.pointer.y = p.y;
  }
  function onPointerEnd(event) {
    state.activePointers.delete(event.pointerId);
    state.pinchDistance = 0;
    state.dragging = state.activePointers.size === 1;
    state.pointer.dx = 0; state.pointer.dy = 0;
  }
  function bindPointerSurface(surface) {
    if (!surface) return;
    surface.addEventListener('pointerdown', onPointerDown);
    surface.addEventListener('pointermove', onPointerMove);
    surface.addEventListener('pointerup', onPointerEnd);
    surface.addEventListener('pointercancel', onPointerEnd);
    surface.addEventListener('wheel', (event) => {
      event.preventDefault();
      if (threeReady) { cameraRadius = Math.max(8.5, Math.min(16, cameraRadius + event.deltaY * .008)); updateCamera(); }
    }, { passive: false });
  }

  function resize() {
    if (threeReady) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    }
    if (fallbackReady && fallbackCanvas) {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      fallbackCanvas.width = innerWidth * ratio; fallbackCanvas.height = innerHeight * ratio;
      fallbackCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }

  function downloadSnapshot() {
    try {
      const target = threeReady ? renderer.domElement : fallbackCanvas;
      if (!target) return;
      const link = document.createElement('a');
      link.download = `navier-stokes-preset-${state.preset + 1}.png`;
      link.href = target.toDataURL('image/png'); link.click();
    } catch (error) { console.warn('Snapshot tidak tersedia:', error.message); }
  }

  function bindUI() {
    $('scienceOpen').addEventListener('click', openScience);
    $('scienceClose').addEventListener('click', closeScience);
    $('modalDone').addEventListener('click', closeScience);
    $('modalBackdrop').addEventListener('click', (event) => { if (event.target === $('modalBackdrop')) closeScience(); });
    $('presenterToggle').addEventListener('click', () => togglePresenter());
    $('fullscreenToggle').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.());
    $('stirMode').addEventListener('click', () => { state.orbit = false; updateReadouts(); revealInteraction(); });
    $('orbitMode').addEventListener('click', () => { state.orbit = true; updateReadouts(); revealInteraction(); });
    $('vortexButton').addEventListener('click', () => addVortex());
    const toggleObstacle = () => { state.obstacle = !state.obstacle; state.field = state.obstacle ? 'obstacle' : (presets[state.preset].field === 'obstacle' ? 'vortex' : presets[state.preset].field); updateReadouts(); revealInteraction(); };
    $('obstacleButton').addEventListener('click', toggleObstacle);
    $('pauseButton').addEventListener('click', () => { state.paused = !state.paused; updateReadouts(); revealInteraction(); });
    $('repeatButton').addEventListener('click', () => { setPreset(state.preset, { noCompare: true }); if (threeReady) resetThreeParticles(); if (fallbackReady) resetFallbackParticles(); });
    $('nextButton').addEventListener('click', nextPreset);
    $('resetButton').addEventListener('click', panicReset);
    $('autoRotateButton').addEventListener('click', () => { state.autoRotate = !state.autoRotate; updateReadouts(); });
    $('timerToggle').addEventListener('click', () => { if (!state.timerOn) state.timerLeft = 75; toggleTimer(); });
    $('snapshotButton').addEventListener('click', downloadSnapshot);
    $('presentNext').addEventListener('click', nextPreset);
    $('presentPrev').addEventListener('click', () => setPreset(state.preset - 1));
    $('presentPause').addEventListener('click', () => { state.paused = !state.paused; updateReadouts(); });
    $('presentExit').addEventListener('click', () => togglePresenter(false));
    $('collapseControl').addEventListener('click', () => {
      document.body.classList.toggle('collapsed-mobile');
      $('collapseControl').textContent = document.body.classList.contains('collapsed-mobile') ? '+' : '−';
    });
    $('webglScience').addEventListener('click', openScience);
    $('viscosity').addEventListener('input', event => { state.viscosityTarget = Number(event.target.value) / 100; setVisibleText('viscosityValue', `${event.target.value}%`); revealInteraction(); });
    $('flow').addEventListener('input', event => { state.flowTarget = Number(event.target.value) / 100; setVisibleText('flowValue', `${event.target.value}%`); revealInteraction(); });
    $('particleCount').addEventListener('input', event => { state.particleCount = Number(event.target.value); setVisibleText('particleValue', formatCount(state.particleCount)); setVisibleText('particleStat', formatCount(state.particleCount)); revealInteraction(); });
    $('trail').addEventListener('input', event => { state.trail = Number(event.target.value) / 100; setVisibleText('trailValue', `${event.target.value}%`); revealInteraction(); });
    document.querySelectorAll('.eq-part').forEach(part => {
      part.setAttribute('tabindex', '0');
      const explain = () => { $('equationExplain').textContent = part.dataset.explain; };
      part.addEventListener('click', explain);
      part.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); explain(); } });
    });
    document.addEventListener('keydown', event => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable) return;
      if (event.key === 'Escape') {
        if (!$('modalBackdrop').hidden) closeScience();
        else if (state.presenter) togglePresenter(false);
        else if (document.fullscreenElement) document.exitFullscreen?.();
        return;
      }
      if (!$('modalBackdrop').hidden) return;
      const key = event.key.toLowerCase();
      if ('12345'.includes(key)) setPreset(Number(key) - 1);
      else if (key === 'n') nextPreset();
      else if (key === 'a') toggleViscosity();
      else if (key === ' ') { event.preventDefault(); state.paused = !state.paused; updateReadouts(); }
      else if (key === 'r') { setPreset(state.preset, { noCompare: true }); if (threeReady) resetThreeParticles(); if (fallbackReady) resetFallbackParticles(); }
      else if (key === 'v') addVortex();
      else if (key === 'o') toggleObstacle();
      else if (key === 'p') togglePresenter();
      else if (key === 'f') document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
      else if (key === 't') { if (!state.timerOn) state.timerLeft = 75; toggleTimer(); }
      else if (key === 's') openScience();
      else if (key === 'c') downloadSnapshot();
      else if (key === '0') panicReset();
    });
    window.addEventListener('resize', resize);
  }

  let lastTime = performance.now(), fpsFrames = 0, fpsTime = 0, qualityClock = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(.035, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    fpsFrames++; fpsTime += dt; qualityClock += dt;
    if (fpsTime >= .5) { state.fps = fpsFrames / fpsTime; fpsFrames = 0; fpsTime = 0; updateReadouts(); }
    if (!state.paused) {
      state.simTime += dt;
      updateTimer(dt);
      state.viscosity += (state.viscosityTarget - state.viscosity) * Math.min(1, dt * 2.6);
      state.flow += (state.flowTarget - state.flow) * Math.min(1, dt * 2.4);
      if (threeReady) stepThree(dt);
      else if (fallbackReady) stepFallback(dt);
    }
    if (threeReady) renderer.render(scene, camera);
    if (cameraTween && threeReady) {
      const alpha = Math.min(1, dt * 2.1);
      const thetaDelta = Math.atan2(Math.sin(cameraTargetTheta - cameraTheta), Math.cos(cameraTargetTheta - cameraTheta));
      cameraTheta += thetaDelta * alpha; cameraPhi += (cameraTargetPhi - cameraPhi) * alpha; cameraRadius += (cameraTargetRadius - cameraRadius) * alpha;
      updateCamera();
      if (Math.abs(thetaDelta) < .003 && Math.abs(cameraTargetPhi - cameraPhi) < .003 && Math.abs(cameraTargetRadius - cameraRadius) < .02) cameraTween = false;
    }
    if (qualityClock > 3 && state.fps > 0 && state.fps < 35 && state.particleCount > 2000) {
      state.particleCount = Math.max(2000, state.particleCount - 1000);
      ui.count.value = String(state.particleCount); updateReadouts(); qualityClock = 0;
    }
  }

  bindUI();
  const loaded = makeScene();
  if (!loaded) startFallback();
  if (threeReady) bindPointerSurface(canvas);
  if (fallbackReady) bindPointerSurface(fallbackCanvas);
  setPreset(0, { noCompare: true });
  updateReadouts();
  requestAnimationFrame(animate);
})();

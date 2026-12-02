(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const menuScreen = document.getElementById("menu-screen");
  const gameScreen = document.getElementById("game-screen");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalContent = document.getElementById("modal-content");
  const toast = document.getElementById("toast");
  const TAU = Math.PI * 2;
  const W = 1200;
  const H = 720;
  const towerX = [250, 600, 950];
  const gravityStates = [
    { name: "SOUTH", arrow: "↓", angle: Math.PI / 2, x: 0, y: 1 },
    { name: "WEST", arrow: "←", angle: Math.PI, x: -1, y: 0 },
    { name: "NORTH", arrow: "↑", angle: -Math.PI / 2, x: 0, y: -1 },
    { name: "EAST", arrow: "→", angle: 0, x: 1, y: 0 }
  ];
  const levels = [
    { name: "The Copper Reach", subtitle: "Three old towers. One shared wind. Find their balance.", wind: 5.2, ratio: .76, lullAt: 17, lullDuration: 5, unlocked: true },
    { name: "Meridian Crossing", subtitle: "A crosswind tests the crank network. Stay in phase.", wind: 5.8, ratio: .72, lullAt: 14, lullDuration: 6 },
    { name: "The Skyfoundry", subtitle: "Longer lulls. A higher target. Keep the whole network alive.", wind: 6.1, ratio: .79, lullAt: 12, lullDuration: 7 }
  ];
  const towers = [
    { name: "BRASSWICK", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 286, color: "#b77e49" },
    { name: "OLD MERIDIAN", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 338, color: "#cf9c5d" },
    { name: "SKYFOUNDRY", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 305, color: "#a97447" }
  ];
  const state = {
    scene: "menu",
    level: 0,
    elapsed: 0,
    runTime: 0,
    wind: 0,
    windDirection: 0,
    windFactor: 1,
    lullRemaining: 0,
    lullWarning: false,
    nextLullIn: 0,
    actions: 0,
    gravityIndex: 0,
    stableTime: 0,
    paused: false,
    pointerTower: -1,
    dragging: false,
    dragAngle: 0,
    dragRotorStart: 0,
    dragChanged: false,
    selectedTower: -1,
    particles: [],
    completed: false,
    soundOn: true,
    audio: null,
    lastFrame: 0,
    lastUi: 0,
    score: 0,
    unlocked: 0
  };
  let toastTimer = 0;
  let resizeObserver;

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("aerogear-progress") || "{}");
      state.unlocked = Number.isInteger(saved.unlocked) ? Math.max(0, Math.min(levels.length - 1, saved.unlocked)) : 0;
      state.soundOn = saved.soundOn !== false;
    } catch (error) {
      console.warn("AEROGEAR could not read saved progress; starting a fresh expedition.", error);
      state.unlocked = 0;
    }
    document.getElementById("sound-toggle").classList.toggle("sound-off", !state.soundOn);
    document.getElementById("sound-toggle").setAttribute("aria-label", state.soundOn ? "Mute sound" : "Enable sound");
  }

  function saveProgress() {
    try {
      localStorage.setItem("aerogear-progress", JSON.stringify({ unlocked: state.unlocked, soundOn: state.soundOn }));
    } catch (error) {
      console.warn("AEROGEAR could not save progress.", error);
      showToast("Progress could not be saved on this device");
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2100);
  }

  function audioBeep(frequency, duration, type = "sine") {
    if (!state.soundOn) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!state.audio) state.audio = new AudioContextClass();
      if (state.audio.state === "suspended") state.audio.resume();
      const oscillator = state.audio.createOscillator();
      const gain = state.audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, state.audio.currentTime);
      gain.gain.setValueAtTime(.055, state.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, state.audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(state.audio.destination);
      oscillator.start();
      oscillator.stop(state.audio.currentTime + duration);
    } catch (error) {
      console.warn("AEROGEAR audio could not be started.", error);
    }
  }

  function setScene(scene) {
    state.scene = scene;
    menuScreen.classList.toggle("is-hidden", scene !== "menu");
    gameScreen.classList.toggle("is-hidden", scene !== "game");
    if (scene === "game") resizeCanvas();
  }

  function beginLevel(index) {
    if (!Number.isInteger(index) || index < 0 || index >= levels.length || index > state.unlocked) {
      showToast("That level is still locked");
      return;
    }
    state.level = index;
    state.elapsed = 0;
    state.runTime = 0;
    state.wind = levels[index].wind;
    state.windDirection = 0;
    state.windFactor = 1;
    state.lullRemaining = 0;
    state.lullWarning = false;
    state.actions = 0;
    state.gravityIndex = 0;
    state.stableTime = 0;
    state.paused = false;
    state.completed = false;
    state.score = 0;
    state.selectedTower = -1;
    towers.forEach((tower, i) => {
      tower.angle = [2.12, 2.12, 2.12][i] + (index ? (i - 1) * .16 : 0);
      tower.rotorSpeed = 0;
      tower.gauge = 0;
      tower.spin = .08;
    });
    state.particles = Array.from({ length: 68 }, (_, i) => ({
      x: (i * 193.7) % W,
      y: (i * 97.3) % 570,
      size: .5 + (i % 5) * .34,
      phase: (i * 1.71) % TAU,
      speed: 15 + (i % 7) * 7
    }));
    document.getElementById("level-number").textContent = String(index + 1).padStart(2, "0");
    document.getElementById("level-title").textContent = levels[index].name;
    document.getElementById("level-subtitle").textContent = levels[index].subtitle;
    document.getElementById("target-value").textContent = `${(levels[index].wind * levels[index].ratio).toFixed(1)} m/s`;
    setScene("game");
    closeModal();
    updateHud(true);
    audioBeep(520, .1);
  }

  function openModal(kind) {
    if (kind === "howto") {
      modalContent.innerHTML = `
        <p class="modal-eyebrow">FIELD MANUAL // 01</p><h3 class="modal-title" id="modal-title">Read the wind.</h3>
        <p class="modal-copy">Every tower drinks from the same wind. Turn each cup rotor until all three gauges meet the mint-green target.</p>
        <ul class="modal-list">
          <li><b>1. Tune a rotor.</b> Drag its hub or cups to change its facing. The gauge responds to wind alignment and rotor momentum.</li>
          <li><b>2. Follow the cranks.</b> Copper links pass a little momentum between neighboring towers. Adjust one and watch the others.</li>
          <li><b>3. Mind gravity.</b> Every fifth valid adjustment turns gravity 90° clockwise. The new load changes bearing resistance.</li>
          <li><b>4. Beat the lull.</b> An amber warning means weak wind is coming. Build momentum early, then let the cranks carry it.</li>
        </ul>
        <div class="modal-actions"><button class="button button-primary" data-action="${state.scene === "game" ? "close-modal" : "play"}">${state.scene === "game" ? "Back to the works" : "Start tuning"} <span>↗</span></button></div>`;
    } else if (kind === "levels") {
      modalContent.innerHTML = `<p class="modal-eyebrow">EXPEDITION MAP</p><h3 class="modal-title" id="modal-title">Choose a route.</h3><p class="modal-copy">Complete a tower network to open the next field test.</p><div class="level-list">${levels.map((level, index) => `
        <button class="level-choice" data-action="level" data-level="${index}" ${index > state.unlocked ? "disabled" : ""}>
          <strong><span class="tower-chip">${String(index + 1).padStart(2, "0")}</span> ${level.name}</strong><span>${index <= state.unlocked ? (index < state.unlocked ? "CLEARED ✓" : "AVAILABLE →") : "LOCKED · CLEAR PREVIOUS"}</span>
        </button>`).join("")}</div>`;
    } else if (kind === "pause") {
      modalContent.innerHTML = `<p class="modal-eyebrow">FIELD TEST PAUSED</p><h3 class="modal-title" id="modal-title">Take a breather.</h3><p class="modal-copy">The wind and cranks are holding their position. Resume when you’re ready.</p><div class="modal-actions"><button class="button button-primary" data-action="resume">Resume expedition <span>↗</span></button><button class="button button-quiet" data-action="restart">Restart level</button></div>`;
    } else if (kind === "credits") {
      modalContent.innerHTML = `<p class="modal-eyebrow">AEROGEAR // WINDWORKS</p><h3 class="modal-title" id="modal-title">Built for curious minds.</h3><p class="modal-copy">A small mechanical puzzle about wind, momentum, and changing perspective. Designed and developed as an original browser game.</p><ul class="modal-list"><li><b>Field engineering:</b> Rotor tuning, shared crank networks, and quarter-turn gravity.</li><li><b>Workshop tools:</b> Canvas, vanilla JavaScript, and Web Audio.</li></ul>`;
    } else if (kind === "settings") {
      modalContent.innerHTML = `<p class="modal-eyebrow">WORKSHOP SETTINGS</p><h3 class="modal-title" id="modal-title">Set the mood.</h3><p class="modal-copy">Sound is synthesized in your browser and never leaves this device.</p><div class="modal-actions"><button class="button button-primary" data-action="toggle-sound">${state.soundOn ? "Sound: on" : "Sound: off"} <span>♫</span></button><button class="button button-quiet" data-action="close-modal">Done</button></div>`;
    } else if (kind === "won") {
      const next = state.level + 1;
      modalContent.innerHTML = `<p class="modal-eyebrow">NETWORK EQUALIZED // FIELD TEST CLEARED</p><h3 class="modal-title" id="modal-title">The gears agree.</h3><p class="modal-copy">All three towers held the shared target through a wind cycle. The old network is singing again.</p><div class="modal-stat"><div><strong>${state.actions}</strong><span>VALID ADJUSTMENTS</span></div><div><strong>${formatTime(state.runTime)}</strong><span>FIELD TIME</span></div><div><strong>${state.score}</strong><span>FIELD SCORE</span></div></div><div class="modal-actions"><button class="button button-primary" data-action="${next < levels.length ? "next-level" : "levels"}">${next < levels.length ? "Next field test" : "Expedition map"} <span>↗</span></button><button class="button button-quiet" data-action="home">Return to menu</button></div>`;
    } else if (kind === "failed") {
      modalContent.innerHTML = `<p class="modal-eyebrow warn-text">NETWORK STALLED</p><h3 class="modal-title" id="modal-title">The wind has gone quiet.</h3><p class="modal-copy">The lull drained the tower network before it could recover. Tune the rotors again and build momentum before the warning fades.</p><div class="modal-actions"><button class="button button-primary" data-action="restart">Retry field test <span>↻</span></button><button class="button button-quiet" data-action="home">Return to menu</button></div>`;
    }
    modalBackdrop.classList.remove("is-hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("is-hidden");
  }

  function formatTime(seconds) {
    const whole = Math.floor(seconds);
    return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
  }

  function handleAction(action, target) {
    if (action === "home") {
      state.paused = false;
      closeModal();
      setScene("menu");
      return;
    }
    if (action === "play") {
      beginLevel(0);
      return;
    }
    if (action === "continue") {
      beginLevel(Math.min(state.unlocked, levels.length - 1));
      return;
    }
    if (action === "levels") {
      openModal("levels");
      return;
    }
    if (action === "level") {
      beginLevel(Number(target.dataset.level));
      return;
    }
    if (action === "howto") {
      openModal("howto");
      return;
    }
    if (action === "credits" || action === "settings") {
      openModal(action);
      return;
    }
    if (action === "pause") {
      if (state.scene === "game" && !state.paused) {
        state.paused = true;
        openModal("pause");
      }
      return;
    }
    if (action === "resume") {
      state.paused = false;
      closeModal();
      return;
    }
    if (action === "restart") {
      beginLevel(state.level);
      return;
    }
    if (action === "next-level") {
      beginLevel(state.level + 1);
      return;
    }
    if (action === "toggle-sound") {
      toggleSound();
      openModal("settings");
      return;
    }
    if (action === "close-modal") {
      if (state.paused) state.paused = false;
      closeModal();
    }
  }

  document.addEventListener("click", event => {
    const actionTarget = event.target.closest("[data-action]");
    if (!actionTarget) return;
    event.preventDefault();
    handleAction(actionTarget.dataset.action, actionTarget);
  });
  modalBackdrop.addEventListener("click", event => {
    if (event.target === modalBackdrop && !state.paused) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modalBackdrop.classList.contains("is-hidden")) {
      if (state.paused) state.paused = false;
      closeModal();
    } else if ((event.key === " " || event.key.toLowerCase() === "p") && state.scene === "game" && !event.repeat) {
      event.preventDefault();
      if (state.paused) handleAction("resume");
      else handleAction("pause");
    }
  });
  document.getElementById("pause-button").addEventListener("click", () => handleAction("pause"));
  document.getElementById("sound-toggle").addEventListener("click", toggleSound);

  function toggleSound() {
    state.soundOn = !state.soundOn;
    const button = document.getElementById("sound-toggle");
    button.classList.toggle("sound-off", !state.soundOn);
    button.setAttribute("aria-label", state.soundOn ? "Mute sound" : "Enable sound");
    saveProgress();
    if (state.soundOn) audioBeep(660, .08);
  }

  function validAdjustment(index, angle) {
    const tower = towers[index];
    const difference = Math.atan2(Math.sin(angle - tower.angle), Math.cos(angle - tower.angle));
    if (Math.abs(difference) < .045) return false;
    tower.angle = angle;
    recordValidAction(index);
    return true;
  }

  function recordValidAction(index) {
    state.actions += 1;
    state.selectedTower = index;
    audioBeep(260 + index * 75, .055, "triangle");
    showToast(`ROTOR ${String(index + 1).padStart(2, "0")} · ${Math.round(toDegrees(towers[index].angle))}°`);
    if (state.actions % 5 === 0) {
      state.gravityIndex = (state.gravityIndex + 1) % gravityStates.length;
      state.stableTime = 0;
      audioBeep(140, .22, "sawtooth");
      showToast(`GRAVITY SHIFT · ${gravityStates[state.gravityIndex].name}`);
    }
    updateHud(true);
  }

  function toDegrees(angle) {
    return ((angle * 180 / Math.PI % 360) + 360) % 360;
  }

  function pointerPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * W / bounds.width, y: (event.clientY - bounds.top) * H / bounds.height };
  }

  function hitRotor(point) {
    let best = -1;
    let distance = 48;
    towers.forEach((tower, index) => {
      const hubY = 624 - tower.height - 98;
      const current = Math.hypot(point.x - towerX[index], point.y - hubY);
      if (current < distance) {
        distance = current;
        best = index;
      }
    });
    return best;
  }

  canvas.addEventListener("pointerdown", event => {
    if (state.scene !== "game" || state.paused || !modalBackdrop.classList.contains("is-hidden")) return;
    const point = pointerPoint(event);
    const index = hitRotor(point);
    if (index < 0) return;
    event.preventDefault();
    state.pointerTower = index;
    state.selectedTower = index;
    state.dragging = true;
    state.dragRotorStart = towers[index].angle;
    state.dragChanged = false;
    canvas.setPointerCapture(event.pointerId);
    const hubY = 624 - towers[index].height - 98;
    state.dragAngle = Math.atan2(point.y - hubY, point.x - towerX[index]);
    canvas.style.cursor = "grabbing";
    draw();
  });
  canvas.addEventListener("pointermove", event => {
    const point = pointerPoint(event);
    if (!state.dragging) {
      canvas.style.cursor = hitRotor(point) >= 0 ? "grab" : "crosshair";
      return;
    }
    const index = state.pointerTower;
    const hubY = 624 - towers[index].height - 98;
    const angle = Math.atan2(point.y - hubY, point.x - towerX[index]);
    const diff = Math.atan2(Math.sin(angle - state.dragAngle), Math.cos(angle - state.dragAngle));
    state.dragAngle = angle;
    if (Math.abs(diff) >= .001) {
      towers[index].angle += diff;
      const total = Math.atan2(Math.sin(towers[index].angle - state.dragRotorStart), Math.cos(towers[index].angle - state.dragRotorStart));
      state.dragChanged = Math.abs(total) >= .045;
      if (!state.dragChanged) towers[index].angle = state.dragRotorStart + total;
    }
  });
  function endDrag() {
    if (state.dragging && state.pointerTower >= 0) {
      const index = state.pointerTower;
      const difference = Math.atan2(Math.sin(towers[index].angle - state.dragRotorStart), Math.cos(towers[index].angle - state.dragRotorStart));
      if (Math.abs(difference) >= .045) recordValidAction(index);
      else towers[index].angle = state.dragRotorStart;
    }
    state.dragging = false;
    state.pointerTower = -1;
    canvas.style.cursor = "crosshair";
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  canvas.addEventListener("wheel", event => {
    if (state.scene !== "game" || state.paused) return;
    const index = hitRotor(pointerPoint(event));
    if (index < 0) return;
    event.preventDefault();
    validAdjustment(index, towers[index].angle + (event.deltaY < 0 ? -.14 : .14));
  }, { passive: false });

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.width * H / W * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }
  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas);
  }

  function drawBackground() {
    const level = levels[state.level] || levels[0];
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, state.lullRemaining > 0 ? "#28363a" : "#26383c");
    gradient.addColorStop(.63, "#384341");
    gradient.addColorStop(1, "#222d2d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(840, 150, 8, 840, 150, 310);
    sun.addColorStop(0, "rgba(231,184,113,.21)");
    sun.addColorStop(1, "rgba(231,184,113,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(530, 0, 600, 450);
    ctx.fillStyle = "rgba(235,216,169,.65)";
    ctx.beginPath();
    ctx.arc(840, 150, 28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(221,194,143,.07)";
    ctx.beginPath();
    ctx.arc(840, 150, 49, 0, TAU);
    ctx.fill();
    drawCloud(210, 137, .76);
    drawCloud(520, 94, .46);
    drawCloud(1050, 245, .65);
    ctx.fillStyle = "#34413b";
    ctx.beginPath();
    ctx.moveTo(0, 456);
    ctx.lineTo(0, 399);
    ctx.lineTo(130, 360);
    ctx.lineTo(267, 424);
    ctx.lineTo(405, 354);
    ctx.lineTo(561, 425);
    ctx.lineTo(734, 348);
    ctx.lineTo(885, 425);
    ctx.lineTo(1050, 365);
    ctx.lineTo(1200, 420);
    ctx.lineTo(1200, 530);
    ctx.lineTo(0, 530);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#293630";
    ctx.beginPath();
    ctx.moveTo(0, 502);
    ctx.lineTo(170, 444);
    ctx.lineTo(365, 500);
    ctx.lineTo(572, 438);
    ctx.lineTo(765, 508);
    ctx.lineTo(973, 445);
    ctx.lineTo(1200, 487);
    ctx.lineTo(1200, 645);
    ctx.lineTo(0, 645);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1c2929";
    ctx.fillRect(0, 624, W, 96);
    ctx.strokeStyle = "rgba(196,156,97,.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 622);
    ctx.lineTo(W, 622);
    ctx.stroke();
    ctx.fillStyle = "rgba(215,189,136,.5)";
    for (let i = 0; i < 22; i++) {
      const x = (i * 127 + 21) % W;
      const y = 535 + ((i * 39) % 82);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = "rgba(229,199,147,.75)";
    ctx.font = "11px monospace";
    ctx.fillText(level.name.toUpperCase(), 28, 37);
    ctx.font = "9px monospace";
    ctx.fillStyle = "rgba(224,210,177,.58)";
    ctx.fillText("WINDWORKS · EASTERN BASIN", 28, 54);
  }

  function drawCloud(x, y, alpha) {
    ctx.fillStyle = `rgba(208,205,182,${alpha * .12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 85, 17, 0, 0, TAU);
    ctx.ellipse(x - 28, y + 3, 35, 18, 0, 0, TAU);
    ctx.ellipse(x + 24, y - 4, 45, 22, 0, 0, TAU);
    ctx.fill();
  }

  function drawWind() {
    const t = state.elapsed;
    state.particles.forEach(p => {
      const gust = state.lullRemaining > 0 ? .25 : state.windFactor;
      p.x += (p.speed * gust + 8) / 60;
      p.y += Math.sin(t * .7 + p.phase) * .16;
      if (p.x > W + 12) {
        p.x = -12;
        p.y = 90 + ((p.phase * 59) % 410);
      }
      const alpha = state.lullRemaining > 0 ? .12 : .12 + .2 * state.windFactor;
      ctx.strokeStyle = `rgba(224,223,196,${alpha})`;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 13 - gust * 10, p.y + Math.sin(t + p.phase) * 2);
      ctx.stroke();
    });
    if (state.lullWarning || state.lullRemaining > 0) {
      ctx.fillStyle = "rgba(224,155,101,.92)";
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.fillText(state.lullRemaining > 0 ? `GUST LULL · ${Math.ceil(state.lullRemaining)}s` : `GUST LULL APPROACHING · ${Math.ceil(state.nextLullIn)}s`, W - 29, 42);
      ctx.textAlign = "left";
    } else {
      ctx.strokeStyle = "rgba(134,195,167,.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W - 63, 39);
      ctx.lineTo(W - 32, 39);
      ctx.lineTo(W - 42, 33);
      ctx.moveTo(W - 32, 39);
      ctx.lineTo(W - 42, 45);
      ctx.stroke();
    }
  }

  function drawTower(index) {
    const tower = towers[index];
    const x = towerX[index];
    const baseY = 624;
    const topY = baseY - tower.height;
    const hubY = topY - 98;
    const selected = state.selectedTower === index;
    const metal = tower.color;
    ctx.save();
    ctx.translate(x, 0);

    // Foundation and lattice mast.
    ctx.fillStyle = "#6b533c";
    ctx.fillRect(-53, baseY - 12, 106, 12);
    ctx.fillStyle = "#534839";
    ctx.beginPath();
    ctx.moveTo(-44, baseY - 12);
    ctx.lineTo(-27, topY + 10);
    ctx.lineTo(27, topY + 10);
    ctx.lineTo(44, baseY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(221,173,110,.56)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, baseY - 18); ctx.lineTo(34, topY + 14);
    ctx.moveTo(34, baseY - 18); ctx.lineTo(-34, topY + 14);
    ctx.moveTo(-39, baseY - 81); ctx.lineTo(39, baseY - 81);
    ctx.moveTo(-34, baseY - 157); ctx.lineTo(34, baseY - 157);
    ctx.stroke();
    ctx.strokeStyle = "rgba(235,197,135,.67)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-19, topY + 10); ctx.lineTo(-15, baseY - 12);
    ctx.moveTo(19, topY + 10); ctx.lineTo(15, baseY - 12);
    ctx.stroke();

    // Anemometer housing.
    ctx.fillStyle = "#806243";
    ctx.fillRect(-27, topY - 7, 54, 46);
    ctx.fillStyle = "#29373a";
    ctx.fillRect(-21, topY, 42, 21);
    ctx.strokeStyle = "rgba(230,189,122,.78)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-27, topY - 7, 54, 46);
    ctx.fillStyle = "#e7bc74";
    ctx.font = "9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`0${index + 1}`, 0, topY + 15);
    ctx.textAlign = "left";

    // Counterweight and momentum crank visibly animate with rotor spin.
    const crankAngle = state.elapsed * (.4 + tower.rotorSpeed * .3) * (index % 2 ? -1 : 1);
    const crankX = x + (index === 1 ? 60 : -57);
    const crankY = topY + 88;
    ctx.strokeStyle = "rgba(206,151,84,.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(crankX, crankY, 19, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "#d29a5b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(crankX, crankY);
    ctx.lineTo(crankX + Math.cos(crankAngle) * 23, crankY + Math.sin(crankAngle) * 23);
    ctx.stroke();
    ctx.fillStyle = "#e5bd79";
    ctx.beginPath();
    ctx.arc(crankX + Math.cos(crankAngle) * 23, crankY + Math.sin(crankAngle) * 23, 6, 0, TAU);
    ctx.fill();

    // Rotor hub and three adjustable cups.
    ctx.strokeStyle = selected ? "rgba(239,197,121,.38)" : "rgba(239,197,121,.15)";
    ctx.lineWidth = selected ? 2 : 1;
    ctx.beginPath();
    ctx.arc(0, hubY, selected ? 48 : 41, 0, TAU);
    ctx.stroke();
    const rotorAngle = tower.angle + tower.spin * .055;
    for (let cup = 0; cup < 3; cup++) {
      const a = rotorAngle + cup * TAU / 3;
      const cx = Math.cos(a) * 37;
      const cy = hubY + Math.sin(a) * 37;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = metal;
      ctx.strokeStyle = "#e7b66f";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, -1);
      ctx.quadraticCurveTo(-8, -15, 0, -16);
      ctx.quadraticCurveTo(8, -15, 10, -1);
      ctx.quadraticCurveTo(0, 5, -10, -1);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#ecc27c";
    ctx.strokeStyle = "#55402d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, hubY, 9, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(239,197,121,.9)";
    ctx.font = "9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`ROTOR 0${index + 1}`, 0, hubY - 58);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawNetwork() {
    const hubs = towers.map((tower, i) => ({ x: towerX[i], y: 624 - tower.height - 98 }));
    ctx.save();
    ctx.setLineDash([7, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = state.lullRemaining > 0 ? "rgba(228,155,101,.43)" : "rgba(208,154,91,.58)";
    ctx.beginPath();
    ctx.moveTo(hubs[0].x, hubs[0].y + 22);
    ctx.bezierCurveTo(390, 133, 460, 267, hubs[1].x, hubs[1].y + 22);
    ctx.moveTo(hubs[1].x, hubs[1].y + 22);
    ctx.bezierCurveTo(739, 117, 828, 253, hubs[2].x, hubs[2].y + 22);
    ctx.stroke();
    ctx.restore();
    [0, 1].forEach(i => {
      const x = (hubs[i].x + hubs[i + 1].x) / 2;
      const y = Math.min(hubs[i].y, hubs[i + 1].y) + 64 + Math.sin(state.elapsed * 2 + i) * 5;
      ctx.fillStyle = "#283437";
      ctx.strokeStyle = "#c18a4f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e0b26e";
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(224,178,110,.55)";
      ctx.lineWidth = 1;
      for (let tooth = 0; tooth < 8; tooth++) {
        const a = tooth * TAU / 8 + state.elapsed * .12;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
        ctx.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15);
        ctx.stroke();
      }
    });
  }

  function drawGravity() {
    const gravity = gravityStates[state.gravityIndex];
    ctx.save();
    ctx.translate(1110, 555);
    ctx.strokeStyle = "rgba(233,196,130,.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "rgba(233,196,130,.76)";
    ctx.font = "24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(gravity.arrow, 0, 0);
    ctx.textBaseline = "alphabetic";
    ctx.font = "8px monospace";
    ctx.fillStyle = "rgba(233,196,130,.55)";
    ctx.fillText("GRAVITY", 0, 41);
    ctx.restore();
  }

  function draw() {
    if (!ctx || !canvas.width) return;
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawWind();
    drawNetwork();
    towers.forEach((_, i) => drawTower(i));
    drawGravity();
  }

  function updatePhysics(dt) {
    const level = levels[state.level];
    state.elapsed += dt;
    state.runTime += dt;
    const cycle = Math.sin(state.elapsed * .54) * .035 + Math.sin(state.elapsed * .19 + .8) * .025;
    state.windDirection = Math.sin(state.elapsed * .11) * .07;
    const lullCycle = level.lullAt + level.lullDuration + 13;
    const cyclePosition = state.elapsed % lullCycle;
    const untilLull = level.lullAt - cyclePosition;
    state.nextLullIn = Math.max(0, untilLull);
    state.lullWarning = untilLull > 0 && untilLull < 4;
    if (cyclePosition >= level.lullAt && cyclePosition < level.lullAt + level.lullDuration) {
      state.lullRemaining = level.lullAt + level.lullDuration - cyclePosition;
      state.windFactor = .54 + Math.sin((state.elapsed - level.lullAt) * 2.1) * .06;
    } else {
      state.lullRemaining = 0;
      state.windFactor = 1 + cycle;
    }
    state.wind = level.wind * state.windFactor;
    const gravity = gravityStates[state.gravityIndex];
    const rates = [];
    towers.forEach((tower, index) => {
      const facing = (1 + Math.cos(tower.angle - state.windDirection)) / 2;
      const gravityLoad = Math.abs(Math.sin(tower.angle - gravity.angle)) * .035;
      const drive = Math.max(.18, .3 + .7 * facing - gravityLoad);
      const targetSpin = drive * state.windFactor;
      const response = 1 - Math.exp(-dt * (state.lullRemaining > 0 ? .63 : 1.25));
      tower.spin += (targetSpin - tower.spin) * response;
      tower.rotorSpeed = tower.spin;
      rates[index] = level.wind * (.3 + .7 * facing - gravityLoad) * state.windFactor;
    });
    towers.forEach((tower, index) => {
      const neighbors = index === 0 ? [1] : index === 2 ? [1] : [0, 2];
      const mean = neighbors.reduce((sum, n) => sum + rates[n], 0) / neighbors.length;
      const crankTransfer = (mean - rates[index]) * (state.lullRemaining > 0 ? .17 : .11);
      const inertialRate = tower.gauge + (rates[index] + crankTransfer - tower.gauge) * (1 - Math.exp(-dt * (state.lullRemaining > 0 ? .58 : 2.6)));
      tower.gauge = Math.max(0, inertialRate);
    });
    const target = level.wind * level.ratio;
    const inBand = towers.every(tower => Math.abs(tower.gauge - target) <= .34);
    if (inBand && state.lullRemaining === 0 && state.windFactor > .94) state.stableTime += dt;
    else state.stableTime = Math.max(0, state.stableTime - dt * .75);
    if (state.stableTime >= 3.2 && !state.completed) completeLevel();
    const avg = towers.reduce((sum, tower) => sum + tower.gauge, 0) / towers.length;
    if (state.lullRemaining > 1 && avg < target * .48 && !state.completed) failLevel();
  }

  function completeLevel() {
    state.completed = true;
    state.paused = true;
    state.score = Math.max(100, Math.round(1200 - state.actions * 48 - state.runTime * 2));
    state.unlocked = Math.max(state.unlocked, Math.min(levels.length - 1, state.level + 1));
    saveProgress();
    audioBeep(740, .32);
    window.setTimeout(() => openModal("won"), 300);
  }

  function failLevel() {
    state.completed = true;
    state.paused = true;
    window.setTimeout(() => openModal("failed"), 250);
  }

  function updateHud(force = false) {
    if (!force && performance.now() - state.lastUi < 90) return;
    state.lastUi = performance.now();
    const level = levels[state.level];
    const gravity = gravityStates[state.gravityIndex];
    document.getElementById("wind-value").textContent = state.wind.toFixed(1);
    document.getElementById("wind-meter-fill").style.width = `${Math.max(4, Math.min(100, state.wind / 7 * 100))}%`;
    document.getElementById("wind-direction").textContent = `→ ${Math.round(state.windDirection * 180 / Math.PI) >= 0 ? "E" : "W"}`;
    const condition = document.getElementById("wind-condition");
    if (state.lullRemaining > 0) {
      condition.textContent = "GUST LULL";
      condition.classList.add("warn-text");
    } else if (state.lullWarning) {
      condition.textContent = "LULL APPROACHING";
      condition.classList.add("warn-text");
    } else {
      condition.textContent = state.windFactor > 1.015 ? "FRESH GUST" : "STEADY BREEZE";
      condition.classList.remove("warn-text");
    }
    towers.forEach((tower, index) => {
      const row = document.querySelector(`[data-gauge="${index}"]`);
      row.querySelector(".gauge-value").textContent = tower.gauge.toFixed(1);
      row.querySelector(".gauge-track i").style.width = `${Math.min(100, tower.gauge / (level.wind * 1.15) * 100)}%`;
      row.querySelector(".gauge-track b").style.left = `${Math.min(98, level.ratio / 1.15 * 100)}%`;
      row.classList.toggle("is-balanced", Math.abs(tower.gauge - level.wind * level.ratio) <= .34);
    });
    document.getElementById("gravity-direction").textContent = gravity.arrow;
    document.getElementById("gravity-arrow").textContent = gravity.arrow;
    document.getElementById("gravity-name").textContent = gravity.name;
    document.getElementById("action-count").textContent = state.actions % 5;
    document.querySelectorAll("#action-progress i").forEach((item, index) => item.classList.toggle("filled", index < state.actions % 5));
    const allBalanced = towers.every(tower => Math.abs(tower.gauge - level.wind * level.ratio) <= .34);
    document.getElementById("stability-label").innerHTML = `NETWORK STABILITY <strong>${allBalanced ? "IN BALANCE" : state.stableTime > 0 ? "SETTLING…" : "UNBALANCED"}</strong>`;
    document.getElementById("network-status").textContent = state.lullRemaining > 0 ? "CRANKS UNDER LOAD" : "NETWORK LIVE";
  }

  function frame(timestamp) {
    const dt = Math.min(.04, Math.max(0, (timestamp - state.lastFrame) / 1000 || 0));
    state.lastFrame = timestamp;
    if (state.scene === "game" && !state.paused && modalBackdrop.classList.contains("is-hidden")) {
      updatePhysics(dt);
      updateHud();
      draw();
    } else if (state.scene === "menu") {
      state.elapsed += dt;
    }
    requestAnimationFrame(frame);
  }

  loadProgress();
  setScene("menu");
  requestAnimationFrame(frame);
})();

(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  let ctx = canvas.getContext("2d");
  const menuScreen = document.getElementById("menu-screen");
  const gameScreen = document.getElementById("game-screen");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalContent = document.getElementById("modal-content");
  const toast = document.getElementById("toast");
  const TAU = Math.PI * 2;
  const W = 1200;
  const H = 720;
  const backgroundCanvas = document.createElement("canvas");
  backgroundCanvas.width = W;
  backgroundCanvas.height = H;
  const backgroundCtx = backgroundCanvas.getContext("2d");
  let backgroundCacheKey = "";
  const defaultTowerX = [250, 600, 950];
  const gravityStates = [
    { name: "SOUTH", arrow: "↓", angle: Math.PI / 2, x: 0, y: 1 },
    { name: "WEST", arrow: "←", angle: Math.PI, x: -1, y: 0 },
    { name: "NORTH", arrow: "↑", angle: -Math.PI / 2, x: 0, y: -1 },
    { name: "EAST", arrow: "→", angle: 0, x: 1, y: 0 }
  ];
  const achievementDefinitions = [
    { id: "first-balance", name: "First Balance", description: "Equalize your first tower network." },
    { id: "precision", name: "Clockwork Precision", description: "Clear a field test with three or fewer adjustments." },
    { id: "storm-rider", name: "Storm Rider", description: "Hold a network through a gust lull." },
    { id: "gravity-tour", name: "A Full Turn", description: "Use all four gravity directions in one field test." },
    { id: "world-walker", name: "World Walker", description: "Clear a level in all five mechanical worlds." }
  ];
  const worlds = [
    { name: "WINDMILL HIGHLANDS", className: "world-highlands", color: ["#26383c", "#34413b", "#293630"] },
    { name: "FLOATING GEAR ISLANDS", className: "world-islands", color: ["#263945", "#344650", "#293a40"] },
    { name: "STORM OBSERVATORY", className: "world-storm", color: ["#252e3d", "#303847", "#252b37"] },
    { name: "ANCIENT KINETIC GARDENS", className: "world-garden", color: ["#293b37", "#3a493c", "#29382e"] },
    { name: "CELESTIAL WIND TOWERS", className: "world-celestial", color: ["#242d42", "#34384d", "#282c3e"] }
  ];
  const levelNames = [
    ["The Copper Reach", "Meridian Crossing", "The Skyfoundry"],
    ["Cloudstep Causeway", "The Drifting Loom", "Gears Above"],
    ["The Blue Tempest", "Eye of the Gale", "Stormglass Array"],
    ["The Rootbound Wheel", "Moss & Momentum", "The Living Orrery"],
    ["Moonwell Station", "The Far Meridian", "Aether Crown"]
  ];
  const levelSubtitles = [
    ["Three old towers. One shared wind. Find their balance.", "A crosswind tests the crank network. Stay in phase.", "Longer lulls. A higher target. Keep the whole network alive."],
    ["Tune the floating bearings against a shifting crosswind.", "An extra crank link carries momentum across the islands.", "Three rotor sizes make the shared target harder to hold."],
    ["A turbulent source sweeps across the observatory.", "A short lull interrupts a powerful, shifting gust.", "Long recovery windows reward careful momentum management."],
    ["Gravity tugs on the garden's counterweighted rotors.", "Resistant bearings demand a more thoughtful alignment.", "A dense crank web can rescue a tower in a lull."],
    ["The wind turns with the stars; read the source indicators.", "Long and short lulls alternate in a reliable rhythm.", "The final array links every tower under all four gravities."]
  ];
  const levels = levelNames.flatMap((names, worldIndex) => names.map((name, withinWorld) => {
    const index = worldIndex * 3 + withinWorld;
    const wind = 5.2 + worldIndex * .3 + withinWorld * .22;
    const ratios = [.76, .72, .79, .70, .75, .73, .78, .71, .76, .74, .80, .72, .77, .73, .79];
    const sourceScales = [
      [1, .95, 1.04], [1.05, .96, 1], [.94, 1.03, 1.06], [1.08, .93, 1], [.96, 1.07, .94],
      [1, .92, 1.08], [1.06, 1, .94], [.93, 1.08, 1.02], [1.04, .96, 1.08], [.95, 1.03, .97],
      [1.08, .94, 1], [.97, 1.07, .93], [1.03, .95, 1.08], [.94, 1.05, .98], [1.06, .96, 1.04]
    ][index];
    return {
      name, subtitle: levelSubtitles[worldIndex][withinWorld], worldIndex,
      difficulty: index < 5 ? "BEGINNER" : index < 10 ? "INTERMEDIATE" : "ADVANCED",
      wind, ratio: ratios[index], lullAt: index < 3 ? 17 + withinWorld * 4 : 24 + withinWorld * 4,
      lullDuration: index % 3 === 1 ? 4 : 6 + (worldIndex > 1 ? 1 : 0),
      recoveryDuration: 12 + withinWorld * 2, lullSeverity: index > 5 ? .43 : .5,
      directionSwing: .045 + worldIndex * .012 + withinWorld * .01,
      sourceScales, crosswinds: [0, (index % 2 ? .11 : -.09), (index % 3 ? -.08 : .12)],
      positions: index % 3 === 1 ? [225, 600, 975] : index % 3 === 2 ? [265, 600, 935] : defaultTowerX.slice(),
      rotorSizes: index % 3 === 2 ? [1.08, .88, 1.16] : worldIndex === 3 ? [.92, 1.12, .96] : [1, 1, 1],
      resistance: [1 + worldIndex * .025, 1.04 + worldIndex * .01, .96 + worldIndex * .025],
      connections: index % 3 === 2 ? [[0, 1, .13], [1, 2, .13], [0, 2, .08]] : [[0, 1, .14], [1, 2, .14]],
      gravityStart: worldIndex === 3 && withinWorld === 1 ? 1 : worldIndex === 4 && withinWorld === 1 ? 2 : 0,
      theme: worlds[worldIndex],
      challengeSeconds: 100 - worldIndex * 4 - withinWorld * 3,
      challengeMoves: Math.max(8, 12 - Math.floor(index / 4))
    };
  }));
  const towers = [
    { name: "BRASSWICK", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 286, color: "#b77e49" },
    { name: "OLD MERIDIAN", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 338, color: "#cf9c5d" },
    { name: "SKYFOUNDRY", angle: 2.12, rotorSpeed: 0, gauge: 0, spin: .1, height: 305, color: "#a97447" }
  ];
  function validateCampaign() {
    const towerCount = towers.length;
    const expectedLevelCount = levelNames.reduce((count, names) => count + names.length, 0);
    if (levels.length !== expectedLevelCount) {
      throw new Error(`Campaign has ${levels.length} levels; expected ${expectedLevelCount}.`);
    }
    levels.forEach((level, index) => {
      const invalid = field => {
        throw new Error(`Invalid campaign configuration in level ${index + 1}: ${field}.`);
      };
      const towerFields = [
        ["source scales", level.sourceScales, value => value > 0],
        ["crosswinds", level.crosswinds, () => true],
        ["tower positions", level.positions, value => value >= 0 && value <= W],
        ["rotor sizes", level.rotorSizes, value => value > 0],
        ["bearing resistance", level.resistance, value => value > 0]
      ];
      towerFields.forEach(([name, values, isValid]) => {
        if (!Array.isArray(values) || values.length !== towerCount || !values.every(value => Number.isFinite(value) && isValid(value))) {
          invalid(name);
        }
      });
      if (!Number.isFinite(level.wind) || level.wind <= 0 ||
          !Number.isFinite(level.ratio) || level.ratio <= 0 || level.ratio >= 1 ||
          !Number.isFinite(level.lullAt) || level.lullAt <= 0 ||
          !Number.isFinite(level.lullDuration) || level.lullDuration <= 0 ||
          !Number.isFinite(level.recoveryDuration) || level.recoveryDuration <= 0 ||
          !Number.isFinite(level.lullSeverity) || level.lullSeverity <= 0 || level.lullSeverity >= 1 ||
          !Number.isInteger(level.gravityStart) || level.gravityStart < 0 || level.gravityStart >= gravityStates.length ||
          !Number.isFinite(level.challengeSeconds) || level.challengeSeconds <= 0 ||
          !Number.isInteger(level.challengeMoves) || level.challengeMoves <= 0) {
        invalid("wind, objective, gravity, or challenge settings");
      }
      if (level.sourceScales.some(scale => {
        const targetFacing = (level.ratio / scale - .3 + .015) / .7;
        return targetFacing < .025 || targetFacing > .975;
      })) {
        invalid("an unreachable tower target");
      }
      const adjacency = towers.map(() => []);
      if (!Array.isArray(level.connections)) invalid("tower connections");
      level.connections.forEach(connection => {
        if (!Array.isArray(connection) || connection.length !== 3) invalid("tower connection");
        const [from, to, strength] = connection;
        if (!Number.isInteger(from) || from < 0 || from >= towerCount ||
            !Number.isInteger(to) || to < 0 || to >= towerCount || from === to ||
            !Number.isFinite(strength) || strength <= 0 || strength > 1) {
          invalid("tower connection");
        }
        adjacency[from].push(to);
        adjacency[to].push(from);
      });
      const visited = new Set([0]);
      const pending = [0];
      while (pending.length) {
        adjacency[pending.pop()].forEach(neighbor => {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            pending.push(neighbor);
          }
        });
      }
      if (visited.size !== towerCount) invalid("disconnected tower network");
    });
  }
  validateCampaign();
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
    stallTime: 0,
    actions: 0,
    invalidAttempts: 0,
    gravityIndex: 0,
    gravityFromIndex: 0,
    sourceWind: [0, 0, 0],
    stableTime: 0,
    paused: false,
    pointerTower: -1,
    dragging: false,
    dragAngle: 0,
    dragRotorStart: 0,
    dragChanged: false,
    dragSnapshot: null,
    selectedTower: -1,
    particles: [],
    completed: false,
    failureReason: "",
    soundOn: true,
    audio: null,
    volumes: { master: .7, music: .22, effects: .65 },
    ambienceOscillator: null,
    ambienceGain: null,
    windNoiseGain: null,
    lastFrame: 0,
    lastUi: 0,
    score: 0,
    unlocked: 0,
    completedLevels: [],
    bestScores: {},
    levelStars: {},
    achievements: [],
    lastLevel: 0,
    undoStack: [],
    challengeMode: false,
    challengeRemaining: 0,
    challengeActions: 0,
    challengeGrace: 0,
    tutorialStep: -1,
    lullSurvived: false,
    gravityVisited: [0],
    hintTower: -1,
    sparks: [],
    gravityTransition: 0
  };
  let toastTimer = 0;
  let resultTimer = 0;
  let resizeObserver;

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("aerogear-progress") || "{}");
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new TypeError("Progress data has an invalid shape.");
      state.completedLevels = Array.isArray(saved.completedLevels) ? [...new Set(saved.completedLevels.filter(n => Number.isInteger(n) && n >= 0 && n < levels.length))] : [];
      state.unlocked = Number.isInteger(saved.unlocked) ? Math.max(0, Math.min(levels.length - 1, saved.unlocked)) : 0;
      state.unlocked = Math.max(state.unlocked, state.completedLevels.length ? Math.min(levels.length - 1, Math.max(...state.completedLevels) + 1) : 0);
      state.bestScores = {};
      if (saved.bestScores && typeof saved.bestScores === "object" && !Array.isArray(saved.bestScores)) {
        Object.keys(saved.bestScores).forEach(key => {
          const index = Number(key);
          const score = saved.bestScores[key];
          if (Number.isInteger(index) && index >= 0 && index < levels.length && Number.isFinite(score) && score >= 0) state.bestScores[index] = Math.floor(score);
        });
      }
      state.levelStars = {};
      if (saved.levelStars && typeof saved.levelStars === "object" && !Array.isArray(saved.levelStars)) {
        Object.keys(saved.levelStars).forEach(key => {
          const index = Number(key);
          const stars = saved.levelStars[key];
          if (Number.isInteger(index) && index >= 0 && index < levels.length && Number.isInteger(stars) && stars >= 0 && stars <= 3) state.levelStars[index] = stars;
        });
      }
      state.achievements = Array.isArray(saved.achievements) ? saved.achievements.filter(id => achievementDefinitions.some(item => item.id === id)) : [];
      state.lastLevel = Number.isInteger(saved.lastLevel) ? Math.max(0, Math.min(state.unlocked, saved.lastLevel)) : 0;
      state.soundOn = saved.soundOn !== false;
      if (saved.volumes && typeof saved.volumes === "object") {
        ["master", "music", "effects"].forEach(key => {
          if (Number.isFinite(saved.volumes[key])) state.volumes[key] = Math.max(0, Math.min(1, saved.volumes[key]));
        });
      }
    } catch (error) {
      console.warn("AEROGEAR could not read saved progress; starting a fresh expedition.", error);
      state.unlocked = 0;
      state.completedLevels = [];
      state.bestScores = {};
      state.levelStars = {};
      state.achievements = [];
      state.lastLevel = 0;
    }
    document.getElementById("sound-toggle").classList.toggle("sound-off", !state.soundOn);
    document.getElementById("sound-toggle").setAttribute("aria-label", state.soundOn ? "Mute sound" : "Enable sound");
  }

  function saveProgress() {
    try {
      localStorage.setItem("aerogear-progress", JSON.stringify({
        version: 3, unlocked: state.unlocked, completedLevels: state.completedLevels,
        bestScores: state.bestScores, levelStars: state.levelStars,
        achievements: state.achievements, lastLevel: state.lastLevel,
        soundOn: state.soundOn, volumes: state.volumes
      }));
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

  function scheduleResultModal(kind, delay) {
    window.clearTimeout(resultTimer);
    resultTimer = window.setTimeout(() => {
      resultTimer = 0;
      const expectedFailure = kind === "failed" ? Boolean(state.failureReason) : !state.failureReason;
      if (state.scene === "game" && state.completed && expectedFailure) openModal(kind);
    }, delay);
  }

  function ensureAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    try {
      if (!state.audio) {
        state.audio = new AudioContextClass();
        const master = state.audio.createGain();
        const effects = state.audio.createGain();
        const music = state.audio.createGain();
        effects.connect(master);
        music.connect(master);
        master.connect(state.audio.destination);
        state.audioMaster = master;
        state.audioEffects = effects;
        state.audioMusic = music;
        const bed = state.audio.createOscillator();
        const bedGain = state.audio.createGain();
        const filter = state.audio.createBiquadFilter();
        bed.type = "sawtooth";
        bed.frequency.value = 66;
        filter.type = "lowpass";
        filter.frequency.value = 150;
        bedGain.gain.value = 0.06;
        bed.connect(filter);
        filter.connect(bedGain);
        bedGain.connect(music);
        bed.start();
        state.ambienceOscillator = bed;
        state.ambienceGain = bedGain;
        const buffer = state.audio.createBuffer(1, state.audio.sampleRate * 2, state.audio.sampleRate);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * .22;
        const noise = state.audio.createBufferSource();
        const noiseFilter = state.audio.createBiquadFilter();
        const noiseGain = state.audio.createGain();
        noise.buffer = buffer;
        noise.loop = true;
        noiseFilter.type = "lowpass";
        noiseFilter.frequency.value = 480;
        noiseGain.gain.value = .012;
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(music);
        noise.start();
        state.windNoiseGain = noiseGain;
        syncAudioLevels();
      }
      if (state.audio.state === "suspended") state.audio.resume();
      return true;
    } catch (error) {
      console.warn("AEROGEAR audio initialization failed.", error);
      return false;
    }
  }

  function syncAudioLevels() {
    if (!state.audioMaster) return;
    state.audioMaster.gain.setTargetAtTime(state.soundOn ? state.volumes.master : 0, state.audio.currentTime, .04);
    state.audioMusic.gain.setTargetAtTime(state.volumes.music, state.audio.currentTime, .08);
    state.audioEffects.gain.setTargetAtTime(state.volumes.effects, state.audio.currentTime, .04);
  }

  function audioBeep(frequency, duration, type = "sine") {
    if (!state.soundOn) return;
    try {
      if (!ensureAudio()) return;
      const oscillator = state.audio.createOscillator();
      const gain = state.audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, state.audio.currentTime);
      gain.gain.setValueAtTime(.055, state.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, state.audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(state.audioEffects);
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
    if (scene === "menu") document.querySelector(".edition").textContent = "WINDWORKS // FIELD TEST 01";
    if (scene === "game") resizeCanvas();
  }

  function beginLevel(index, challenge = false) {
    if (!Number.isInteger(index) || index < 0 || index >= levels.length || index > state.unlocked) {
      showToast("That level is still locked");
      return;
    }
    window.clearTimeout(toastTimer);
    toastTimer = 0;
    toast.classList.remove("visible");
    toast.textContent = "";
    window.clearTimeout(resultTimer);
    resultTimer = 0;
    state.level = index;
    state.lastLevel = index;
    state.challengeMode = challenge;
    state.challengeRemaining = levels[index].challengeSeconds;
    state.challengeActions = levels[index].challengeMoves;
    state.challengeGrace = 0;
    state.elapsed = 0;
    state.runTime = 0;
    state.wind = levels[index].wind;
    state.windDirection = 0;
    state.windFactor = 1;
    state.lullRemaining = 0;
    state.lullWarning = false;
    state.stallTime = 0;
    state.actions = 0;
    state.invalidAttempts = 0;
    state.gravityIndex = levels[index].gravityStart;
    state.gravityFromIndex = state.gravityIndex;
    state.gravityVisited = [state.gravityIndex];
    state.gravityTransition = 0;
    state.pointerTower = -1;
    state.dragging = false;
    state.dragAngle = 0;
    state.dragRotorStart = 0;
    state.dragChanged = false;
    state.dragSnapshot = null;
    state.sparks = [];
    state.stableTime = 0;
    state.paused = false;
    state.completed = false;
    state.failureReason = "";
    state.score = 0;
    state.undoStack = [];
    state.hintTower = -1;
    state.lullSurvived = false;
    state.tutorialStep = -1;
    state.selectedTower = -1;
    towers.forEach((tower, i) => {
      const sourceFactor = levels[index].sourceScales[i];
      const targetFacing = (levels[index].ratio / sourceFactor - .3 + .015) / .7;
      const targetAngle = Math.acos(Math.max(-.95, Math.min(.95, targetFacing * 2 - 1)));
      tower.angle = targetAngle + [.58, -.52, .55][i] + (index ? (i - 1) * .035 : 0);
      tower.rotorSpeed = 0;
      tower.gauge = 0;
      tower.spin = .08;
      tower.rotorSize = levels[index].rotorSizes[i];
      tower.resistance = levels[index].resistance[i];
      tower.sourceScale = levels[index].sourceScales[i];
      tower.crosswind = levels[index].crosswinds[i];
      tower.crankPhase = 0;
      tower.rotorPhase = 0;
    });
    state.particles = Array.from({ length: 68 }, (_, i) => ({
      x: (i * 193.7) % W,
      y: (i * 97.3) % 570,
      size: .5 + (i % 5) * .34,
      phase: (i * 1.71) % TAU,
      speed: 15 + (i % 7) * 7
    }));
    document.getElementById("level-number").textContent = String(index + 1).padStart(2, "0");
    document.getElementById("level-difficulty").textContent = levels[index].difficulty;
    document.getElementById("level-title").textContent = levels[index].name;
    document.getElementById("level-subtitle").textContent = levels[index].subtitle;
    document.querySelector(".edition").textContent = `${levels[index].theme.name} // FIELD TEST ${String(index + 1).padStart(2, "0")}`;
    document.getElementById("target-value").textContent = `${(levels[index].wind * levels[index].ratio).toFixed(1)} m/s`;
    document.getElementById("playfield-wrap").className = `playfield-wrap ${levels[index].theme.className}`;
    document.getElementById("wind-source-readings").innerHTML = towers.map((tower, towerIndex) => `<div class="source-row"><span>SOURCE 0${towerIndex + 1} · ${Math.round(tower.crosswind * 180 / Math.PI)}°</span><span data-source-value="${towerIndex}">0.0 m/s</span><div class="source-track"><i></i></div></div>`).join("");
    document.getElementById("challenge-readout").classList.toggle("is-hidden", !challenge);
    document.getElementById("challenge-timer").textContent = `${levels[index].challengeSeconds}s`;
    document.getElementById("challenge-actions").textContent = levels[index].challengeMoves;
    document.getElementById("run-hint").textContent = challenge ? "Clear before time or moves run out." : "Select a rotor to reveal a tuning hint.";
    setScene("game");
    closeModal();
    saveProgress();
    updateHud(true);
    ensureAudio();
    audioBeep(520, .1);
  }

  function snapshotRun() {
    return {
      angles: towers.map(tower => tower.angle),
      actions: state.actions,
      gravityIndex: state.gravityIndex,
      gravityFromIndex: state.gravityFromIndex,
      gravityVisited: state.gravityVisited.slice(),
      stableTime: state.stableTime,
      challengeActions: state.challengeActions,
      challengeGrace: state.challengeGrace,
      hintTower: state.hintTower
    };
  }

  function rememberRun(snapshot = snapshotRun()) {
    state.undoStack.push(snapshot);
    if (state.undoStack.length > 30) state.undoStack.shift();
    updateToolButtons();
  }

  function undoAdjustment() {
    if (!state.undoStack.length || (state.completed && state.failureReason !== "moves") || state.scene !== "game") {
      showToast("Nothing to undo yet");
      return;
    }
    const snapshot = state.undoStack.pop();
    if (state.failureReason === "moves") {
      state.completed = false;
      state.paused = false;
      state.failureReason = "";
      closeModal();
    }
    towers.forEach((tower, index) => { tower.angle = snapshot.angles[index]; });
    state.actions = snapshot.actions;
    state.gravityIndex = snapshot.gravityIndex;
    state.gravityFromIndex = snapshot.gravityIndex;
    state.gravityVisited = snapshot.gravityVisited.slice();
    state.stableTime = snapshot.stableTime;
    state.challengeActions = snapshot.challengeActions;
    state.challengeGrace = snapshot.challengeGrace;
    state.hintTower = snapshot.hintTower;
    state.gravityTransition = .35;
    updateHud(true);
    updateToolButtons();
    draw();
    audioBeep(220, .08);
    showToast("LAST ROTOR ADJUSTMENT UNDONE");
  }

  function updateToolButtons() {
    const undo = document.querySelector('[data-action="undo"]');
    if (undo) undo.disabled = !state.undoStack.length || state.paused;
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
          <li><b>4. Read the sources.</b> Each tower receives a slightly different local wind; the source bars show those intensities.</li>
          <li><b>5. Beat the lull.</b> Amber warnings are scheduled. Build momentum early and let connected cranks carry it.</li>
        </ul>
        <div class="modal-actions"><button class="button button-primary" data-action="tutorial">Guided tutorial <span>↗</span></button><button class="button button-quiet" data-action="close-modal">Got it</button></div>`;
    } else if (kind === "levels") {
      modalContent.innerHTML = `<p class="modal-eyebrow">EXPEDITION MAP · ${state.completedLevels.length}/${levels.length} CLEARED</p><h3 class="modal-title" id="modal-title">Choose a route.</h3><p class="modal-copy">Five mechanical worlds. Fifteen hand-configured field tests. Earn up to three stars on each route.</p><div class="level-list">${worlds.map((world, worldIndex) => `
        <div class="world-heading"><span>${world.name}</span><span>${state.completedLevels.filter(index => levels[index].worldIndex === worldIndex).length}/3 CLEARED</span></div><div class="world-progress" role="progressbar" aria-label="${world.name} campaign progress" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${state.completedLevels.filter(index => levels[index].worldIndex === worldIndex).length}"><i style="width:${state.completedLevels.filter(index => levels[index].worldIndex === worldIndex).length / 3 * 100}%"></i></div>${levels.map((level, index) => ({ level, index })).filter(item => item.level.worldIndex === worldIndex).map(({ level, index }) => `
          <button class="level-choice" data-action="level" data-level="${index}" ${index > state.unlocked ? "disabled" : ""}>
            <strong class="level-name"><span class="tower-chip">${String(index + 1).padStart(2, "0")}</span> ${level.name}<span class="difficulty-tag">${level.difficulty}</span></strong>
            <span class="level-record"><span class="level-stars">${"★".repeat(state.levelStars[index] || 0)}${"☆".repeat(3 - (state.levelStars[index] || 0))}</span><small>${state.bestScores[index] ? `BEST ${state.bestScores[index]}` : index <= state.unlocked ? "NEW FIELD" : "LOCKED"}</small></span>
          </button>`).join("")}`).join("")}</div>`;
    } else if (kind === "pause") {
      modalContent.innerHTML = `<p class="modal-eyebrow">FIELD TEST PAUSED</p><h3 class="modal-title" id="modal-title">Take a breather.</h3><p class="modal-copy">The wind and cranks are holding their position. Resume when you’re ready.</p><div class="modal-actions"><button class="button button-primary" data-action="resume">Resume expedition <span>↗</span></button><button class="button button-quiet" data-action="undo">Undo last adjustment</button><button class="button button-quiet" data-action="restart">Restart level</button></div>`;
    } else if (kind === "credits") {
      modalContent.innerHTML = `<p class="modal-eyebrow">AEROGEAR // WINDWORKS</p><h3 class="modal-title" id="modal-title">Built for curious minds.</h3><p class="modal-copy">A small mechanical puzzle about wind, momentum, and changing perspective. Designed and developed as an original browser game.</p><ul class="modal-list"><li><b>Field engineering:</b> Rotor tuning, shared crank networks, and quarter-turn gravity.</li><li><b>Workshop tools:</b> Canvas, vanilla JavaScript, and Web Audio.</li></ul>`;
    } else if (kind === "settings") {
      modalContent.innerHTML = `<p class="modal-eyebrow">WORKSHOP SETTINGS</p><h3 class="modal-title" id="modal-title">Set the mood.</h3><p class="modal-copy">Audio is synthesized locally in your browser. You can tune each part of the sound mix.</p><div class="settings-controls"><label class="settings-row"><span>MASTER</span><input type="range" min="0" max="1" step=".01" value="${state.volumes.master}" data-volume="master"><output>${Math.round(state.volumes.master * 100)}%</output></label><label class="settings-row"><span>AMBIENCE</span><input type="range" min="0" max="1" step=".01" value="${state.volumes.music}" data-volume="music"><output>${Math.round(state.volumes.music * 100)}%</output></label><label class="settings-row"><span>EFFECTS</span><input type="range" min="0" max="1" step=".01" value="${state.volumes.effects}" data-volume="effects"><output>${Math.round(state.volumes.effects * 100)}%</output></label></div><div class="modal-actions"><button class="button button-primary" data-action="toggle-sound">${state.soundOn ? "Mute audio" : "Enable audio"} <span>♫</span></button><button class="button button-quiet" data-action="close-modal">Done</button></div>`;
    } else if (kind === "won") {
      const next = state.level + 1;
      const stars = state.levelStars[state.level] || 1;
      const unlockedAchievements = achievementDefinitions.filter(item => state.achievements.includes(item.id));
      modalContent.innerHTML = `<p class="modal-eyebrow">NETWORK EQUALIZED // FIELD TEST CLEARED</p><h3 class="modal-title" id="modal-title">The gears agree.</h3><p class="modal-copy">All three towers held the shared target through a steady tuning window. The old network is singing again.</p><div class="modal-stars" aria-label="${stars} of 3 stars">${[0, 1, 2].map(i => `<span class="${i < stars ? "earned" : ""}">★</span>`).join("")}</div><div class="modal-stat"><div><strong>${state.actions}</strong><span>VALID ADJUSTMENTS</span></div><div><strong>${state.invalidAttempts}</strong><span>MISSED TURNS</span></div><div><strong>${formatTime(state.runTime)}</strong><span>FIELD TIME</span></div><div><strong>${state.score}</strong><span>FIELD SCORE</span></div></div>${unlockedAchievements.length ? `<p class="modal-copy">Achievement unlocked: <b>${unlockedAchievements.map(item => item.name).join(", ")}</b></p>` : ""}<div class="modal-actions"><button class="button button-primary" data-action="${next < levels.length && !state.challengeMode ? "next-level" : "levels"}">${next < levels.length && !state.challengeMode ? "Next field test" : "Expedition map"} <span>↗</span></button><button class="button button-quiet" data-action="replay">Replay this level</button><button class="button button-quiet" data-action="achievements">Achievements</button></div>`;
    } else if (kind === "failed") {
      const failure = state.failureReason === "time"
        ? ["CHALLENGE CLOCK EXPIRED", "Time ran out.", "The challenge timer reached zero before the network stabilized. Try a cleaner sequence of rotor adjustments."]
        : state.failureReason === "moves"
          ? ["CHALLENGE MOVES EXHAUSTED", "No moves remain.", "All allowed adjustments are spent. Undo your last rotor turn to get one move back and try a different sequence."]
          : ["NETWORK STALLED", "The wind has gone quiet.", "The scheduled lull drained the tower network before it could recover. Tune the rotors again and build momentum before the warning fades."];
      modalContent.innerHTML = `<p class="modal-eyebrow warn-text">${failure[0]}</p><h3 class="modal-title" id="modal-title">${failure[1]}</h3><p class="modal-copy">${failure[2]}</p><div class="modal-actions">${state.failureReason === "moves" && state.undoStack.length ? `<button class="button button-quiet" data-action="undo">Undo last move</button>` : ""}<button class="button button-primary" data-action="restart">Retry field test <span>↻</span></button><button class="button button-quiet" data-action="home">Return to menu</button></div>`;
    } else if (kind === "tutorial") {
      modalContent.innerHTML = `<p class="modal-eyebrow">GUIDED FIELD MANUAL · ${state.tutorialStep + 1}/3</p><h3 class="modal-title" id="modal-title">${["Tune a rotor.", "Read the network.", "Watch gravity."][state.tutorialStep] || "Well balanced."}</h3><div class="tutorial-step">${[
        "Drag any tower's rotor cups around its hub. A deliberate adjustment counts as one action; tiny movements and clicks do not count.",
        "Gauge needles respond to local wind and linked crank momentum. Use the source bars and hint tool to judge which rotor needs tuning.",
        "Make one more valid adjustment to complete the lesson. The fifth valid adjustment turns gravity clockwise exactly one quarter-turn."
      ][state.tutorialStep] || "You have the controls. Keep the three gauges near their shared target and watch the scheduled lull."}</div><div class="modal-actions"><button class="button button-primary" data-action="${state.tutorialStep === 0 ? "tutorial-start" : "tutorial-next"}">${state.tutorialStep === 0 ? "Enter the workshop" : state.tutorialStep < 2 ? "Continue" : "Finish lesson"} <span>↗</span></button><button class="button button-quiet" data-action="close-modal">Not now</button></div>`;
    } else if (kind === "achievements") {
      modalContent.innerHTML = `<p class="modal-eyebrow">FIELD HONORS · ${state.achievements.length}/${achievementDefinitions.length}</p><h3 class="modal-title" id="modal-title">Workshop ledger.</h3><div class="achievement-list">${achievementDefinitions.map(item => `<div class="achievement ${state.achievements.includes(item.id) ? "earned" : ""}"><b>${state.achievements.includes(item.id) ? "✦ " : "◇ "}${item.name}</b> · ${item.description}</div>`).join("")}</div><div class="modal-actions"><button class="button button-quiet" data-action="close-modal">Close ledger</button></div>`;
    }
    modalBackdrop.classList.remove("is-hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("is-hidden");
  }

  function dismissModal() {
    if (state.completed) {
      state.completed = false;
      state.failureReason = "";
      state.paused = false;
      state.tutorialStep = -1;
      closeModal();
      setScene("menu");
      return;
    }
    if (state.paused) state.paused = false;
    state.tutorialStep = -1;
    closeModal();
  }

  function formatTime(seconds) {
    const whole = Math.floor(seconds);
    return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
  }

  function calculateScore() {
    const challengePenalty = state.challengeMode
      ? (levels[state.level].challengeSeconds - state.challengeRemaining) * .6
      : 0;
    return Math.max(100, Math.round(1400 - state.actions * 52 - state.invalidAttempts * 12 - state.runTime * 2.4 - challengePenalty));
  }

  function handleAction(action, target) {
    if (action === "home") {
      state.paused = false;
      state.tutorialStep = -1;
      closeModal();
      setScene("menu");
      return;
    }
    if (action === "play") {
      beginLevel(0);
      return;
    }
    if (action === "continue") {
      beginLevel(Math.min(state.lastLevel, state.unlocked));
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
    if (action === "challenge") {
      beginLevel(Math.min(state.lastLevel, state.unlocked), true);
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
    if (action === "tutorial") {
      beginLevel(0);
      state.tutorialStep = 0;
      openModal("tutorial");
      return;
    }
    if (action === "tutorial-start") {
      closeModal();
      return;
    }
    if (action === "tutorial-next") {
      state.tutorialStep += 1;
      if (state.tutorialStep >= 3) {
        state.tutorialStep = -1;
        closeModal();
        showToast("GUIDED LESSON COMPLETE");
      } else {
        openModal("tutorial");
      }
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
      beginLevel(state.level, state.challengeMode);
      return;
    }
    if (action === "replay") {
      beginLevel(state.level, state.challengeMode);
      return;
    }
    if (action === "next-level") {
      beginLevel(state.level + 1);
      return;
    }
    if (action === "undo") {
      undoAdjustment();
      return;
    }
    if (action === "hint") {
      giveHint();
      return;
    }
    if (action === "achievements") {
      openModal("achievements");
      return;
    }
    if (action === "toggle-sound") {
      toggleSound();
      openModal("settings");
      return;
    }
    if (action === "close-modal") {
      dismissModal();
    }
  }

  document.addEventListener("click", event => {
    const actionTarget = event.target.closest("[data-action]");
    if (!actionTarget) return;
    event.preventDefault();
    handleAction(actionTarget.dataset.action, actionTarget);
    if (actionTarget.dataset.action !== "play" && actionTarget.dataset.action !== "continue") audioBeep(480, .025, "triangle");
  });
  modalContent.addEventListener("input", event => {
    const slider = event.target.closest("[data-volume]");
    if (!slider) return;
    const key = slider.dataset.volume;
    state.volumes[key] = Math.max(0, Math.min(1, Number(slider.value)));
    slider.parentElement.querySelector("output").textContent = `${Math.round(state.volumes[key] * 100)}%`;
    syncAudioLevels();
    saveProgress();
  });
  modalBackdrop.addEventListener("click", event => {
    if (event.target === modalBackdrop && !state.paused) dismissModal();
  });
  document.addEventListener("keydown", event => {
    if (document.activeElement === canvas && state.scene === "game" && !state.paused &&
        modalBackdrop.classList.contains("is-hidden") && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (["1", "2", "3"].includes(event.key)) {
        state.selectedTower = Number(event.key) - 1;
        state.hintTower = -1;
        draw();
        showToast(`ROTOR ${String(state.selectedTower + 1).padStart(2, "0")} SELECTED · USE ←/→`);
        event.preventDefault();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (state.selectedTower < 0) {
          showToast("SELECT A ROTOR WITH 1, 2 OR 3");
          return;
        }
        const adjustment = event.key === "ArrowRight" ? .14 : -.14;
        if (!validAdjustment(state.selectedTower, towers[state.selectedTower].angle + adjustment)) {
          showToast("ROTOR ADJUSTMENT REJECTED · NOT COUNTED");
        }
      }
    }
    if (event.key === "Escape" && !modalBackdrop.classList.contains("is-hidden")) {
      dismissModal();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && state.scene === "game") {
      event.preventDefault();
      undoAdjustment();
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
    syncAudioLevels();
    saveProgress();
    if (state.soundOn) audioBeep(660, .08);
  }

  function validAdjustment(index, angle) {
    if (!Number.isInteger(index) || index < 0 || index >= towers.length || state.scene !== "game" || state.paused || state.completed) return false;
    const tower = towers[index];
    const difference = Math.atan2(Math.sin(angle - tower.angle), Math.cos(angle - tower.angle));
    if (Math.abs(difference) < .045) return false;
    const snapshot = snapshotRun();
    tower.angle = angle;
    return recordValidAction(index, snapshot);
  }

  function recordValidAction(index, snapshot = snapshotRun()) {
    if (!Number.isInteger(index) || index < 0 || index >= towers.length || state.scene !== "game" || state.paused || state.completed) return false;
    rememberRun(snapshot);
    state.actions += 1;
    if (state.challengeMode) state.challengeActions = Math.max(0, state.challengeActions - 1);
    if (state.challengeMode && state.challengeActions === 0) state.challengeGrace = 4;
    state.selectedTower = index;
    state.hintTower = -1;
    if (state.lullRemaining > 0) state.stallTime = Math.max(0, state.stallTime - .85);
    const hubY = 624 - towers[index].height - 98;
    for (let spark = 0; spark < 7; spark++) {
      const angle = Math.random() * TAU;
      const speed = 16 + Math.random() * 36;
      state.sparks.push({
        x: levels[state.level].positions[index] + Math.cos(angle) * 15,
        y: hubY + Math.sin(angle) * 15,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: .3 + Math.random() * .15
      });
    }
    audioBeep(260 + index * 75, .055, "triangle");
    showToast(`ROTOR ${String(index + 1).padStart(2, "0")} · ${Math.round(toDegrees(towers[index].angle))}°`);
    if (state.actions % 5 === 0) {
      state.gravityFromIndex = state.gravityIndex;
      state.gravityIndex = (state.gravityIndex + 1) % gravityStates.length;
      state.gravityVisited = [...new Set([...state.gravityVisited, state.gravityIndex])];
      state.stableTime = 0;
      state.gravityTransition = .72;
      const dial = document.querySelector(".gravity-dial");
      dial.classList.remove("gravity-transition");
      void dial.offsetWidth;
      dial.classList.add("gravity-transition");
      audioBeep(140, .22, "sawtooth");
      showToast(`GRAVITY SHIFT · ${gravityStates[state.gravityIndex].name}`);
    }
    if (state.tutorialStep >= 0) {
      state.tutorialStep += 1;
      if (state.tutorialStep >= 3) {
        state.tutorialStep = -1;
        showToast("GUIDED LESSON COMPLETE");
      } else {
        openModal("tutorial");
      }
    }
    updateHud(true);
    updateToolButtons();
    draw();
    return true;
  }

  function giveHint() {
    if (state.scene !== "game" || state.paused) return;
    const target = levels[state.level].wind * levels[state.level].ratio;
    let bestIndex = 0;
    for (let i = 1; i < towers.length; i++) {
      if (Math.abs(towers[i].gauge - target) > Math.abs(towers[bestIndex].gauge - target)) bestIndex = i;
    }
    const tower = towers[bestIndex];
    const direction = tower.gauge < target ? "toward the wind" : "away from the wind";
    state.hintTower = bestIndex;
    document.getElementById("run-hint").textContent = `Try rotor 0${bestIndex + 1}: turn it slightly ${direction}.`;
    state.selectedTower = bestIndex;
    draw();
    audioBeep(620, .08);
  }

  function toDegrees(angle) {
    return ((angle * 180 / Math.PI % 360) + 360) % 360;
  }

  function currentGravityAngle() {
    const from = gravityStates[state.gravityFromIndex].angle;
    const to = gravityStates[state.gravityIndex].angle;
    const progress = Math.max(0, Math.min(1, 1 - state.gravityTransition / .72));
    const eased = progress * progress * (3 - 2 * progress);
    const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + difference * eased;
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
      const current = Math.hypot(point.x - levels[state.level].positions[index], point.y - hubY);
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
    state.dragSnapshot = snapshotRun();
    state.dragChanged = false;
    canvas.setPointerCapture(event.pointerId);
    const hubY = 624 - towers[index].height - 98;
    state.dragAngle = Math.atan2(point.y - hubY, point.x - levels[state.level].positions[index]);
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
    const angle = Math.atan2(point.y - hubY, point.x - levels[state.level].positions[index]);
    const diff = Math.atan2(Math.sin(angle - state.dragAngle), Math.cos(angle - state.dragAngle));
    state.dragAngle = angle;
    if (Math.abs(diff) >= .001) {
      towers[index].angle += diff;
      const total = Math.atan2(Math.sin(towers[index].angle - state.dragRotorStart), Math.cos(towers[index].angle - state.dragRotorStart));
      state.dragChanged = Math.abs(total) >= .045;
      if (!state.dragChanged) towers[index].angle = state.dragRotorStart + total;
    }
  });
  function endDrag(event) {
    if (state.dragging && state.pointerTower >= 0) {
      const index = state.pointerTower;
      const difference = Math.atan2(Math.sin(towers[index].angle - state.dragRotorStart), Math.cos(towers[index].angle - state.dragRotorStart));
      if (event.type !== "pointerup") {
        towers[index].angle = state.dragRotorStart;
        if (Math.abs(difference) >= .045) showToast("ROTOR ADJUSTMENT CANCELLED · NOT COUNTED");
      } else if (Math.abs(difference) >= .045) {
        if (!recordValidAction(index, state.dragSnapshot)) towers[index].angle = state.dragRotorStart;
      } else {
        towers[index].angle = state.dragRotorStart;
        if (event.type === "pointerup" && Math.abs(difference) >= .001) {
          state.invalidAttempts += 1;
          updateHud(true);
          showToast("ROTOR TURN TOO SMALL · NOT COUNTED");
        }
      }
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
    const cacheKey = `${state.level}:${state.lullRemaining > 0 ? 1 : 0}`;
    if (cacheKey !== backgroundCacheKey) {
      const foregroundCtx = ctx;
      ctx = backgroundCtx;
      try {
        ctx.clearRect(0, 0, W, H);
        drawBackgroundScene(level);
        backgroundCacheKey = cacheKey;
      } finally {
        ctx = foregroundCtx;
      }
    }
    ctx.drawImage(backgroundCanvas, 0, 0, W, H);
  }

  function drawBackgroundScene(level) {
    const palette = level.theme.color;
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, state.lullRemaining > 0 ? "#283238" : palette[0]);
    gradient.addColorStop(.63, palette[1]);
    gradient.addColorStop(1, palette[2]);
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
    ctx.fillStyle = palette[1];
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
    ctx.fillStyle = palette[2];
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
    if (level.worldIndex === 1) {
      ctx.fillStyle = "rgba(207,179,128,.2)";
      [125, 480, 1055].forEach((x, i) => {
        const y = 470 + i % 2 * 28;
        ctx.beginPath();
        ctx.moveTo(x - 70, y); ctx.lineTo(x - 45, y - 22); ctx.lineTo(x + 54, y - 22); ctx.lineTo(x + 76, y); ctx.closePath();
        ctx.fill();
      });
    } else if (level.worldIndex === 2) {
      ctx.strokeStyle = "rgba(166,191,218,.12)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(970, 80); ctx.lineTo(1080, 320); ctx.moveTo(1100, 100); ctx.lineTo(1000, 270);
      ctx.stroke();
    } else if (level.worldIndex === 3) {
      ctx.fillStyle = "rgba(113,157,111,.17)";
      for (let i = 0; i < 10; i++) {
        const x = 35 + i * 122;
        ctx.beginPath();
        ctx.ellipse(x, 584 - (i % 3) * 15, 8, 24, (i % 2 ? .4 : -.4), 0, TAU);
        ctx.fill();
      }
    } else if (level.worldIndex === 4) {
      for (let i = 0; i < 65; i++) {
        const x = (i * 197 + 31) % W;
        const y = (i * 83 + 19) % 310;
        ctx.fillStyle = `rgba(233,222,189,${.2 + (i % 5) * .1})`;
        ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
      }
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
      const alpha = state.lullRemaining > 0 ? .12 : .12 + .2 * state.windFactor;
      ctx.strokeStyle = `rgba(224,223,196,${alpha})`;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 13 - gust * 10, p.y + Math.sin(t + p.phase) * 2);
      ctx.stroke();
    });
    state.sparks.forEach(spark => {
      const alpha = Math.max(0, spark.life / .45);
      ctx.fillStyle = `rgba(239,197,121,${alpha})`;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 1 + alpha * 2, 0, TAU);
      ctx.fill();
    });
    if (state.lullWarning || state.lullRemaining > 0) {
      ctx.fillStyle = "rgba(224,155,101,.92)";
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.fillText(state.lullRemaining > 0 ? `GUST LULL · ${Math.ceil(state.lullRemaining)}s` : `GUST LULL APPROACHING · ${Math.ceil(state.nextLullIn)}s`, W - 29, 42);
      if (state.lullWarning || state.lullRemaining > 0) {
        const pulse = .35 + (Math.sin(t * 7) + 1) * .22;
        ctx.fillStyle = `rgba(228,155,101,${pulse})`;
        ctx.beginPath();
        ctx.arc(W - 18, 38, 4, 0, TAU);
        ctx.fill();
      }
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
    const x = levels[state.level].positions[index];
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
    const crankAngle = currentGravityAngle() + state.elapsed * (.4 + tower.rotorSpeed * .3) * (index % 2 ? -1 : 1);
    const crankX = index < 2 ? 55 : -55;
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

    const gravityAngle = currentGravityAngle();
    ctx.strokeStyle = "rgba(228,193,131,.58)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, topY + 45);
    ctx.lineTo(Math.cos(gravityAngle) * 17, topY + 45 + Math.sin(gravityAngle) * 22);
    ctx.stroke();
    ctx.fillStyle = "#d1a063";
    ctx.beginPath();
    ctx.arc(Math.cos(gravityAngle) * 17, topY + 45 + Math.sin(gravityAngle) * 22, 5, 0, TAU);
    ctx.fill();

    // Rotor hub and three adjustable cups.
    ctx.strokeStyle = selected ? "rgba(239,197,121,.38)" : "rgba(239,197,121,.15)";
    ctx.lineWidth = selected ? 2 : 1;
    ctx.beginPath();
    ctx.arc(0, hubY, selected ? 48 : 41, 0, TAU);
    ctx.stroke();
    const rotorAngle = tower.angle + tower.rotorPhase;
    for (let cup = 0; cup < 3; cup++) {
      const a = rotorAngle + cup * TAU / 3;
      const rotorRadius = 37 * tower.rotorSize;
      const cx = Math.cos(a) * rotorRadius;
      const cy = hubY + Math.sin(a) * rotorRadius;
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
    if (state.hintTower === index) {
      ctx.strokeStyle = "rgba(134,195,167,.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, hubY, 53 * tower.rotorSize, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawNetwork() {
    const level = levels[state.level];
    const hubs = towers.map((tower, i) => ({ x: level.positions[i], y: 624 - tower.height - 98 }));
    ctx.save();
    ctx.setLineDash([7, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = state.lullRemaining > 0 ? "rgba(228,155,101,.43)" : "rgba(208,154,91,.58)";
    ctx.beginPath();
    level.connections.forEach(([from, to], linkIndex) => {
      ctx.moveTo(hubs[from].x, hubs[from].y + 22);
      const middleX = (hubs[from].x + hubs[to].x) / 2;
      const curve = 70 + linkIndex * 12;
      ctx.bezierCurveTo(middleX - 60, curve, middleX + 60, curve + 90, hubs[to].x, hubs[to].y + 22);
    });
    ctx.stroke();
    ctx.restore();
    level.connections.forEach(([from, to], i) => {
      const x = (hubs[from].x + hubs[to].x) / 2;
      const y = Math.min(hubs[from].y, hubs[to].y) + 64 + Math.sin(state.elapsed * (1.5 + towers[from].spin) + i) * 5;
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
    const gravityAngle = currentGravityAngle();
    ctx.save();
    ctx.translate(1110, 555);
    if (state.gravityTransition > 0) {
      ctx.strokeStyle = `rgba(239,197,121,${state.gravityTransition})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 31 + (1 - state.gravityTransition) * 15, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(233,196,130,.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "rgba(233,196,130,.76)";
    ctx.font = "24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.rotate(gravityAngle - gravity.angle);
    ctx.fillText(gravity.arrow, 0, 0);
    ctx.restore();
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

  function mechanismsReadyForCompletion() {
    return towers.every(tower =>
      Number.isFinite(tower.angle) &&
      Number.isFinite(tower.spin) &&
      tower.spin >= .2 &&
      Number.isFinite(tower.crankPhase) &&
      Number.isFinite(tower.rotorPhase)
    );
  }

  function updatePhysics(dt) {
    const level = levels[state.level];
    state.elapsed += dt;
    state.runTime += dt;
    if (state.challengeMode) {
      state.challengeRemaining = Math.max(0, state.challengeRemaining - dt);
      if (state.challengeRemaining <= 0 && !state.completed) {
        failLevel("time");
        return;
      }
      if (state.challengeActions === 0) state.challengeGrace = Math.max(0, state.challengeGrace - dt);
    }
    state.gravityTransition = Math.max(0, state.gravityTransition - dt);
    const cycle = Math.sin(state.elapsed * .54) * .035 + Math.sin(state.elapsed * .19 + .8) * .025;
    state.windDirection = Math.sin(state.elapsed * .11) * level.directionSwing;
    const lullCycle = level.lullAt + level.lullDuration + level.recoveryDuration;
    const cyclePosition = state.elapsed % lullCycle;
    const untilLull = level.lullAt - cyclePosition;
    state.nextLullIn = Math.max(0, untilLull);
    const previousLullWarning = state.lullWarning;
    state.lullWarning = untilLull > 0 && untilLull < 4;
    if (state.lullWarning && !previousLullWarning) audioBeep(330, .18, "triangle");
    const previousLullRemaining = state.lullRemaining;
    if (cyclePosition >= level.lullAt && cyclePosition < level.lullAt + level.lullDuration) {
      state.lullRemaining = level.lullAt + level.lullDuration - cyclePosition;
      const lullProgress = (cyclePosition - level.lullAt) / level.lullDuration;
      state.windFactor = level.lullSeverity + Math.sin(lullProgress * Math.PI) * .045;
    } else if (cyclePosition >= level.lullAt + level.lullDuration) {
      state.lullRemaining = 0;
      state.windFactor = level.lullSeverity + (1 - level.lullSeverity) * Math.min(1, (cyclePosition - level.lullAt - level.lullDuration) / level.recoveryDuration);
    } else {
      state.lullRemaining = 0;
      state.windFactor = 1 + cycle;
    }
    if (previousLullRemaining === 0 && state.lullRemaining > 0) audioBeep(220, .16, "sawtooth");
    else if (previousLullRemaining > 0 && state.lullRemaining === 0) audioBeep(440, .12);
    state.wind = level.wind * state.windFactor;
    if (cyclePosition > level.lullAt + level.lullDuration) state.lullSurvived = true;
    const gravityAngle = currentGravityAngle();
    const rates = [];
    towers.forEach((tower, index) => {
      const localDirection = state.windDirection + tower.crosswind + Math.sin(state.elapsed * .31 + index * 1.7) * level.directionSwing * .2;
      const sourcePulse = 1 + Math.sin(state.elapsed * .43 + index * 2.1) * .018;
      const localIntensity = state.windFactor * tower.sourceScale * sourcePulse;
      state.sourceWind[index] = level.wind * localIntensity;
      const facing = (1 + Math.cos(tower.angle - localDirection)) / 2;
      const gravityLoad = Math.abs(Math.sin(tower.angle - gravityAngle)) * (.025 + .012 * tower.resistance);
      const drive = Math.max(.12, .3 + .7 * facing - gravityLoad);
      const targetSpin = drive * localIntensity / tower.resistance;
      const response = 1 - Math.exp(-dt * (state.lullRemaining > 0 ? .56 : 1.05) / tower.resistance);
      tower.spin += (targetSpin - tower.spin) * response;
      if (state.lullRemaining > 0) tower.spin *= Math.exp(-dt * .045 * tower.resistance);
      tower.rotorSpeed = tower.spin;
      tower.rotorPhase += tower.spin * dt * 1.65;
      rates[index] = level.wind * (.3 + .7 * facing - gravityLoad) * localIntensity / tower.resistance;
    });
    towers.forEach((tower, index) => {
      const links = level.connections.filter(([a, b]) => a === index || b === index);
      let transfer = 0;
      links.forEach(([a, b, strength]) => {
        const neighbor = a === index ? b : a;
        const phase = Math.sin((tower.crankPhase || 0) - (towers[neighbor].crankPhase || 0));
        transfer += (rates[neighbor] - rates[index]) * strength * (1 + phase * .08);
      });
      tower.crankPhase += tower.spin * dt * (index % 2 ? -1 : 1);
      const crankTransfer = transfer * (state.lullRemaining > 0 ? .9 : 1);
      const inertialRate = tower.gauge + (rates[index] + crankTransfer - tower.gauge) * (1 - Math.exp(-dt * (state.lullRemaining > 0 ? .58 : 2.25) / tower.resistance));
      tower.gauge = Math.max(0, inertialRate);
    });
    state.particles.forEach(p => {
      const gust = state.lullRemaining > 0 ? .22 : state.windFactor;
      p.x += (p.speed * gust + 8) * dt;
      p.y += Math.sin(state.elapsed * .7 + p.phase) * dt * 5;
      if (p.x > W + 12) {
        p.x = -12;
        p.y = 90 + ((p.phase * 59) % 410);
      }
    });
    state.sparks.forEach(spark => {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
    });
    state.sparks = state.sparks.filter(spark => spark.life > 0);
    if (state.audioMusic) {
      const targetFrequency = 62 + state.windFactor * 9;
      state.ambienceOscillator.frequency.setTargetAtTime(targetFrequency, state.audio.currentTime, .35);
      state.ambienceGain.gain.setTargetAtTime(state.soundOn ? .035 + state.windFactor * .025 : 0, state.audio.currentTime, .3);
      state.windNoiseGain.gain.setTargetAtTime(state.soundOn ? (state.lullRemaining > 0 ? .004 : .008 + state.windFactor * .01) : 0, state.audio.currentTime, .25);
    }
    const target = level.wind * level.ratio;
    const inBand = towers.every(tower => Math.abs(tower.gauge - target) <= .34);
    const completionReady = inBand && mechanismsReadyForCompletion() &&
      state.lullRemaining === 0 && state.windFactor > .94 && !state.failureReason;
    if (completionReady) state.stableTime += dt;
    else state.stableTime = Math.max(0, state.stableTime - dt * .75);
    if (state.stableTime >= 3.2 && !state.completed) completeLevel();
    else if (state.challengeMode && state.challengeActions === 0 && state.challengeGrace <= 0 && !state.completed) failLevel("moves");
    const avg = towers.reduce((sum, tower) => sum + tower.gauge, 0) / towers.length;
    if (state.lullRemaining > 1 && avg < target * .35) state.stallTime += dt;
    else state.stallTime = Math.max(0, state.stallTime - dt * 1.5);
    if (state.stallTime >= 1.8 && !state.completed) failLevel("stall");
  }

  function completeLevel() {
    if (state.completed || state.failureReason || state.stableTime < 3.2 ||
        state.lullRemaining > 0 || state.windFactor <= .94 || !mechanismsReadyForCompletion() ||
        !towers.every(tower => Math.abs(tower.gauge - levels[state.level].wind * levels[state.level].ratio) <= .34)) return;
    state.completed = true;
    state.paused = true;
    state.score = calculateScore();
    state.unlocked = Math.max(state.unlocked, Math.min(levels.length - 1, state.level + 1));
    state.lastLevel = Math.min(state.unlocked, state.level + 1);
    if (!state.completedLevels.includes(state.level)) state.completedLevels.push(state.level);
    const previousBest = Number(state.bestScores[state.level]) || 0;
    state.bestScores[state.level] = Math.max(previousBest, state.score);
    const stars = state.challengeMode ? (state.score > 650 ? 3 : state.score > 300 ? 2 : 1) : (state.actions <= 3 ? 3 : state.actions <= 6 ? 2 : 1);
    state.levelStars[state.level] = Math.max(Number(state.levelStars[state.level]) || 0, stars);
    if (state.completedLevels.length >= 1) awardAchievement("first-balance");
    if (state.actions <= 3) awardAchievement("precision");
    if (state.lullSurvived) awardAchievement("storm-rider");
    if (state.gravityVisited.length >= 4) awardAchievement("gravity-tour");
    if (worlds.every((_, worldIndex) => state.completedLevels.some(index => levels[index].worldIndex === worldIndex))) awardAchievement("world-walker");
    saveProgress();
    audioBeep(740, .32);
    scheduleResultModal("won", 300);
  }

  function awardAchievement(id) {
    if (!state.achievements.includes(id)) {
      state.achievements.push(id);
      const achievement = achievementDefinitions.find(item => item.id === id);
      if (achievement) showToast(`ACHIEVEMENT · ${achievement.name.toUpperCase()}`);
    }
  }

  function failLevel(reason = "stall") {
    state.completed = true;
    state.paused = true;
    state.failureReason = reason;
    scheduleResultModal("failed", 250);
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
    const lullCycle = level.lullAt + level.lullDuration + level.recoveryDuration;
    const cyclePosition = state.elapsed % lullCycle;
    const recoveringGust = cyclePosition >= level.lullAt + level.lullDuration && state.windFactor < .995;
    if (state.lullRemaining > 0) {
      condition.textContent = "GUST LULL";
    } else if (state.lullWarning) {
      condition.textContent = "LULL APPROACHING";
    } else if (recoveringGust) {
      condition.textContent = "RECOVERING GUST";
    } else {
      condition.textContent = state.windFactor > 1.015 ? "FRESH GUST" : "STEADY BREEZE";
    }
    condition.classList.toggle("warn-text", state.lullRemaining > 0 || state.lullWarning);
    condition.classList.toggle("recover-text", recoveringGust && state.lullRemaining === 0 && !state.lullWarning);
    towers.forEach((tower, index) => {
      const row = document.querySelector(`[data-gauge="${index}"]`);
      row.querySelector(".gauge-value").textContent = tower.gauge.toFixed(1);
      row.querySelector(".gauge-track i").style.width = `${Math.min(100, tower.gauge / (level.wind * 1.15) * 100)}%`;
      row.querySelector(".gauge-track b").style.left = `${Math.min(98, level.ratio / 1.15 * 100)}%`;
      const momentum = Math.round(Math.max(0, Math.min(1, tower.spin / 1.1)) * 100);
      const momentumMeter = row.querySelector(".momentum-track");
      momentumMeter.setAttribute("aria-valuenow", String(momentum));
      momentumMeter.setAttribute("aria-valuetext", `${momentum}% rotor momentum`);
      momentumMeter.querySelector("i").style.width = `${momentum}%`;
      const difference = tower.gauge - level.wind * level.ratio;
      row.classList.toggle("is-balanced", Math.abs(difference) <= .34);
      row.classList.toggle("is-low", difference < -.34);
      row.classList.toggle("is-high", difference > .34);
    });
    document.getElementById("gravity-direction").textContent = gravity.arrow;
    document.getElementById("gravity-arrow").textContent = gravity.arrow;
    document.getElementById("gravity-name").textContent = gravity.name;
    document.getElementById("action-count").textContent = state.actions % 5;
    const actionsUntilShift = state.actions % 5;
    const actionProgress = document.getElementById("action-progress");
    actionProgress.setAttribute("aria-valuenow", String(actionsUntilShift));
    document.getElementById("next-gravity-direction").textContent = gravityStates[(state.gravityIndex + 1) % gravityStates.length].name;
    actionProgress.querySelectorAll("i").forEach((item, index) => item.classList.toggle("filled", index < actionsUntilShift));
    const allBalanced = towers.every(tower => Math.abs(tower.gauge - level.wind * level.ratio) <= .34);
    document.getElementById("stability-label").innerHTML = `NETWORK STABILITY <strong>${allBalanced ? "IN BALANCE" : state.stableTime > 0 ? "SETTLING…" : "UNBALANCED"}</strong>`;
    document.getElementById("network-status").textContent = state.lullRemaining > 0 ? "CRANKS UNDER LOAD" : "NETWORK LIVE";
    document.getElementById("challenge-timer").textContent = `${Math.ceil(state.challengeRemaining)}s`;
    document.getElementById("challenge-actions").textContent = state.challengeActions;
    document.getElementById("score-value").textContent = calculateScore();
    document.getElementById("best-score-value").textContent = state.bestScores[state.level] || "—";
    document.getElementById("total-actions").textContent = state.actions;
    document.getElementById("invalid-attempts").textContent = state.invalidAttempts;
    document.getElementById("context-hint").innerHTML = state.stallTime >= .6
      ? "Momentum is fading.<br>Adjust a rotor to <b>recover</b>."
      : state.lullWarning
        ? "Lull incoming.<br>Build rotor <b>momentum</b>."
        : state.lullRemaining > 0
          ? "Wind is weak.<br>Trust the <b>crank network</b>."
          : recoveringGust
            ? "Gust recovering.<br>Fine-tune as <b>wind returns</b>."
          : "Balance every tower.<br>Watch for the <b>gust lull.</b>";
    document.querySelectorAll(".source-row").forEach((row, index) => {
      const source = state.sourceWind[index] || 0;
      row.querySelector("[data-source-value]").textContent = `${source.toFixed(1)} m/s`;
      row.querySelector(".source-track i").style.width = `${Math.min(100, source / (level.wind * 1.2) * 100)}%`;
      row.classList.toggle("lull-active", state.lullRemaining > 0);
    });
    updateToolButtons();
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

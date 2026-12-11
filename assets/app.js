"use strict";
(function () {
/* ================= Sprache ================= */
const LANG = document.documentElement.lang === "de" ? "de" : "en";
const TEXT = {
  de: {
    hint: "Tippe eine Note auf Griffbrett, Notenzeile oder Klaviatur an.",
    kbd: "Tastatur: ← → blättert durch die Töne, Leertaste spielt erneut.",
    settings: "Einstellungen",
    pos: "Lage", scale: "Tonleiter", names: "Notennamen",
    acc: "Vorzeichen", sound: "Ton",
    board: "Griffbrett", boardSub: "Sattel oben, E-Saite links",
    staff: "Notenzeile", staffSub: "notiert, klingt eine Oktave tiefer",
    piano: "Klaviatur", pianoSub: "klingende Tonhöhe",
    finger: "Finger", chrom: "Alle Töne (chromatisch)",
    major: n => n + "-Dur", string: n => n + "-Saite",
    fingers: { 0: "leere Saite", 1: "1. Finger (Zeigefinger)",
      2: "2. Finger (Mittelfinger)", 4: "4. Finger (kleiner Finger)" },
    open: "leere Saite",
    positions: ["Halbe + I. Lage (Übersicht)", "Halbe Lage", "I. Lage",
      "II. Lage", "II½. Lage", "III. Lage", "III½. Lage", "IV. Lage"],
    altHalf: f => "In der halben Lage: " + f + ". Finger.",
    or: "oder", sounds: "klingt", written: "notiert",
    enh: "enharmonisch", none: "Noch keine Note ausgewählt."
  },
  en: {
    hint: "Tap a note on the fingerboard, the staff or the piano.",
    kbd: "Keyboard: ← → step through the notes, Space plays again.",
    settings: "Settings",
    pos: "Position", scale: "Scale", names: "Note names",
    acc: "Accidentals", sound: "Sound",
    board: "Fingerboard", boardSub: "nut at the top, E string on the left",
    staff: "Staff", staffSub: "written, sounds one octave lower",
    piano: "Piano", pianoSub: "sounding pitch",
    finger: "Finger", chrom: "All notes (chromatic)",
    major: n => n + " major", string: n => n + " string",
    fingers: { 0: "open string", 1: "1st finger (index)",
      2: "2nd finger (middle)", 4: "4th finger (little finger)" },
    open: "open string",
    positions: ["Half + 1st position (overview)", "Half position",
      "1st position", "2nd position", "2nd½ position", "3rd position",
      "3rd½ position", "4th position"],
    altHalf: f => "In half position: finger " + f + ".",
    or: "or", sounds: "sounds", written: "written",
    enh: "enharmonic", none: "No note selected yet."
  }
};
const T = TEXT[LANG];

/* ================= Daten ================= */
const SVGNS = "http://www.w3.org/2000/svg";
const C = { ink: "#4A3F3E", pink: "#FAA49A", yellow: "#F8E68F",
            grey: "#A69D9B", paper: "#FFFDF9", mute: "#6f6462" };
const STRINGS = [             // klingende MIDI-Nummern
  { midi: 28, color: C.grey, w: 5 },       // E1
  { midi: 33, color: C.yellow, w: 4 },     // A1
  { midi: 38, color: C.pink, w: 3 },       // D2
  { midi: 43, color: C.paper, w: 2.2 }     // G2
];
// p = Halbtonabstand des 1. Fingers zur leeren Saite.
// Neue Lagen: hier ergänzen und in TEXT.*.positions benennen.
const POSITIONS = [
  { id: "ov" }, { id: "p1", p: 1 }, { id: "p2", p: 2 }, { id: "p3", p: 3 },
  { id: "p4", p: 4 }, { id: "p5", p: 5 }, { id: "p6", p: 6 },
  { id: "p7", p: 7 }
];
const KEYS = [                // Dur-Tonleitern
  { pc: 0, flat: false }, { pc: 7, flat: false }, { pc: 2, flat: false },
  { pc: 9, flat: false }, { pc: 4, flat: false }, { pc: 5, flat: true },
  { pc: 10, flat: true }, { pc: 3, flat: true }, { pc: 8, flat: true }
];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
// [Stammton-Index (C=0 .. B/H=6), Vorzeichen]
const SHARP = [[0,0],[0,1],[1,0],[1,1],[2,0],[3,0],[3,1],[4,0],[4,1],[5,0],
               [5,1],[6,0]];
const FLAT  = [[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[4,-1],[4,0],[5,-1],
               [5,0],[6,-1],[6,0]];

/* ================= Zustand ================= */
const STORE = "kontrabass-settings";
const state = { pos: "ov", key: "chrom", naming: "de", acc: "sharp",
                sound: true, sel: null, selString: null };
try {
  const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
  ["pos", "key", "naming", "acc", "sound"].forEach(k => {
    if (saved[k] !== undefined) state[k] = saved[k];
  });
} catch (e) { /* kein Speicher verfügbar */ }
if (!POSITIONS.some(p => p.id === state.pos)) state.pos = "ov";
if (state.key !== "chrom" && !KEYS[+state.key]) state.key = "chrom";
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ pos: state.pos,
      key: state.key, naming: state.naming, acc: state.acc,
      sound: state.sound }));
  } catch (e) { /* ignorieren */ }
}

/* ================= Hilfsfunktionen ================= */
const $ = id => document.getElementById(id);
function el(name, attrs, text) {
  const e = document.createElementNS(SVGNS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
}
function naming() { return LANG === "en" ? "int" : state.naming; }
function useFlats() {
  if (state.key !== "chrom") return KEYS[+state.key].flat;
  return state.acc === "flat";
}
function spell(midi, flats) {
  const pc = ((midi % 12) + 12) % 12;
  const pair = (flats ? FLAT : SHARP)[pc];
  return { letter: pair[0], acc: pair[1],
           octave: Math.floor(midi / 12) - 1 };
}
function noteName(midi, flats) {
  if (flats === undefined) flats = useFlats();
  const s = spell(midi, flats);
  if (naming() === "de") {
    const L = "CDEFGAH"[s.letter];
    if (s.acc === 1) return L + "is";
    if (s.acc === -1) {
      if (L === "H") return "B";
      if (L === "E") return "Es";
      if (L === "A") return "As";
      return L + "es";
    }
    return L;
  }
  return "CDEFGAB"[s.letter] + (s.acc === 1 ? "♯" : s.acc === -1 ? "♭" : "");
}
function octaveOf(midi) { return Math.floor(midi / 12) - 1; }
function inKey(midi) {
  if (state.key === "chrom") return true;
  const root = KEYS[+state.key].pc;
  return MAJOR.includes((((midi - root) % 12) + 12) % 12);
}
function getData() {
  const idx = POSITIONS.findIndex(p => p.id === state.pos);
  const pos = POSITIONS[idx];
  const rows = pos.id === "ov"
    ? [[1, 1], [2, 1], [3, 2], [4, 4]]
    : [[pos.p, 1], [pos.p + 1, 2], [pos.p + 2, 4]];
  const spots = [];
  STRINGS.forEach((str, s) => {
    spots.push({ s, st: 0, finger: 0, midi: str.midi });
    rows.forEach(r => spots.push({ s, st: r[0], finger: r[1],
                                   midi: str.midi + r[0] }));
  });
  spots.forEach(sp => { sp.active = inKey(sp.midi); });
  const set = new Set(spots.filter(s => s.active).map(s => s.midi));
  const notes = Array.from(set).sort((a, b) => a - b);
  return { spots, rows, pos, posLabel: T.positions[idx], notes };
}
function primarySpot(spots, midi) {
  const m = spots.filter(s => s.active && s.midi === midi);
  return m.find(s => s.s === state.selString) || m[0];
}
function lageLabel(sp, data) {
  if (sp.st === 0) return T.open;
  if (data.pos.id !== "ov") return data.posLabel;
  return sp.st === 1 ? T.positions[1] : T.positions[2];
}
function altText(sp, data) {
  if (data.pos.id !== "ov") return "";
  if (sp.st === 2) return T.altHalf(2);
  if (sp.st === 3) return T.altHalf(4);
  return "";
}

/* ================= Ton (WebAudio) ================= */
// Für echte Samples später nur diese Funktion ersetzen.
let audioCtx = null;
function play(midi) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext ||
                                window.webkitAudioContext)();
    const start = () => {
      const t = audioCtx.currentTime + 0.02;
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const gain = audioCtx.createGain();
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 1100;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.35, t + 0.06);
      gain.gain.setValueAtTime(0.35, t + 0.9);
      gain.gain.linearRampToValueAtTime(0, t + 1.4);
      lp.connect(gain); gain.connect(audioCtx.destination);
      [[f, 1], [f * 2, 0.35]].forEach(pair => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = "sawtooth"; o.frequency.value = pair[0];
        g.gain.value = pair[1];
        o.connect(g); g.connect(lp);
        o.start(t); o.stop(t + 1.45);
      });
    };
    if (audioCtx.state === "running") start();
    else audioCtx.resume().then(start)
      .catch(e => console.warn("Audio:", e));
  } catch (e) { console.warn("Audio:", e); }
}

/* ================= Seitengerüst ================= */
function buildPage() {
  $("app").innerHTML = `
    <section class="controls" aria-label="${T.settings}">
      <label class="field wide"><span>${T.pos}</span>
        <select id="selPos"></select></label>
      <label class="field wide"><span>${T.scale}</span>
        <select id="selKey"></select></label>
      <div class="field" ${LANG === "en" ? "hidden" : ""}>
        <span>${T.names}</span>
        <div class="seg" data-seg="naming">
          <button type="button" data-v="de">H / B</button>
          <button type="button" data-v="int">B / B♭</button>
        </div>
      </div>
      <div class="field"><span>${T.acc}</span>
        <div class="seg" data-seg="acc">
          <button type="button" data-v="sharp">♯</button>
          <button type="button" data-v="flat">♭</button>
        </div>
      </div>
      <label class="field"><span>${T.sound}</span>
        <span class="switch"><input type="checkbox" id="chkSound">
          <i></i></span></label>
    </section>
    <p class="hint">${T.kbd}</p>
    <main>
      <section class="card a-board">
        <h2>${T.board}<small>${T.boardSub}</small></h2>
        <svg id="board" role="img" aria-label="${T.board}"></svg>
      </section>
      <section class="card a-staff">
        <h2>${T.staff}<small>${T.staffSub}</small></h2>
        <div class="scroll" id="staffScroll">
          <svg id="staff" viewBox="0 0 780 140" role="img"
               aria-label="${T.staff}"></svg></div>
      </section>
      <section class="card a-piano">
        <h2>${T.piano}<small>${T.pianoSub}</small></h2>
        <div class="scroll"><svg id="piano" role="img"
             aria-label="${T.piano}"></svg></div>
      </section>
      <section class="card a-info" id="info" aria-live="polite"></section>
    </main>`;
}

/* ================= Griffbrett ================= */
function renderBoard(data) {
  const svg = $("board");
  svg.innerHTML = "";
  const nutY = 62, X = [95, 145, 195, 245];
  const yOf = st => nutY + 1000 * (1 - Math.pow(2, -st / 12));
  const lastSt = data.rows[data.rows.length - 1][0];
  const H = yOf(Math.max(5, lastSt + 1)) + 20;
  svg.setAttribute("viewBox", "0 0 290 " + H);

  svg.appendChild(el("rect", { x: 70, y: nutY, width: 200,
    height: H - nutY, fill: C.ink }));
  svg.appendChild(el("rect", { x: 66, y: nutY - 7, width: 208, height: 7,
    fill: C.paper, stroke: C.grey }));
  svg.appendChild(el("text", { x: 30, y: 12, "text-anchor": "middle",
    "font-size": 11, fill: C.mute }, T.finger));

  const labels = [[0, "0"]].concat(data.rows.map(r => {
    let t = String(r[1]);
    if (data.pos.id === "ov" && r[0] === 2) t = "1 (2)";
    if (data.pos.id === "ov" && r[0] === 3) t = "2 (4)";
    return [r[0], t];
  }));
  labels.forEach(l => {
    const y = l[0] === 0 ? 32 : yOf(l[0]);
    svg.appendChild(el("rect", { x: 6, y: y - 11, width: 48, height: 22,
      rx: 11, fill: "#f1ece8", stroke: C.grey }));
    svg.appendChild(el("text", { x: 30, y: y + 4.5,
      "text-anchor": "middle", "font-size": 13, "font-weight": 600,
      fill: C.ink }, l[1]));
    if (l[0] > 0) svg.appendChild(el("line", { x1: 70, x2: 270, y1: y,
      y2: y, stroke: "#fff", "stroke-opacity": .22,
      "stroke-dasharray": "4 4" }));
  });

  STRINGS.forEach((str, s) => {
    svg.appendChild(el("line", { x1: X[s], x2: X[s], y1: nutY - 7, y2: H,
      stroke: "#d8d1cd", "stroke-width": str.w }));
  });

  data.spots.forEach(sp => {
    const x = X[sp.s], y = sp.st === 0 ? 32 : yOf(sp.st);
    const col = STRINGS[sp.s].color;
    if (!sp.active) {
      svg.appendChild(el("circle", { cx: x, cy: y, r: 5, fill: C.grey,
        "fill-opacity": .55 }));
      return;
    }
    const isSel = sp.midi === state.sel;
    const isMain = isSel && primarySpot(data.spots, sp.midi) === sp;
    const g = el("g", { class: "click" });
    // unsichtbare, größere Tippfläche
    g.appendChild(el("circle", { cx: x, cy: y, r: 22,
      fill: "transparent" }));
    if (isSel) {
      // doppelter Ring: auf dem Griffbrett und über dem Sattel sichtbar
      g.appendChild(el("circle", { cx: x, cy: y, r: 20.5, fill: "none",
        stroke: C.ink, "stroke-width": 6,
        "stroke-opacity": isMain ? 1 : .5 }));
      g.appendChild(el("circle", { cx: x, cy: y, r: 20.5, fill: "none",
        stroke: "#fff", "stroke-width": 3,
        "stroke-opacity": isMain ? 1 : .6 }));
    }
    g.appendChild(el("circle", { cx: x, cy: y, r: 15, fill: col,
      stroke: C.ink, "stroke-width": 1.5 }));
    const name = noteName(sp.midi);
    g.appendChild(el("text", { x: x, y: y + 4.5, "text-anchor": "middle",
      "font-size": name.length > 2 ? 10.5 : 13, "font-weight": 700,
      fill: C.ink }, name));
    g.addEventListener("click", () => select(sp.midi, sp.s));
    svg.appendChild(g);
  });
}

/* ================= Notenzeile ================= */
function renderStaff(data) {
  const svg = $("staff");
  svg.innerHTML = "";
  const flats = useFlats(), notes = data.notes;
  const yOf = d => 85 - (d - 18) * 5;        // d = 18 -> G2, unterste Linie
  for (let i = 0; i < 5; i++) {
    const y = 85 - i * 10;
    svg.appendChild(el("line", { x1: 8, x2: 772, y1: y, y2: y,
      stroke: C.ink, "stroke-width": 1 }));
  }
  // Bassschlüssel (F-Linie bei y = 55)
  svg.appendChild(el("circle", { cx: 24, cy: 56, r: 5, fill: C.ink }));
  svg.appendChild(el("path", { d: "M 20 56 C 18 42, 44 38, 45 56 " +
    "C 46 70, 32 80, 16 87", fill: "none", stroke: C.ink,
    "stroke-width": 3.5, "stroke-linecap": "round" }));
  svg.appendChild(el("circle", { cx: 54, cy: 50, r: 2.6, fill: C.ink }));
  svg.appendChild(el("circle", { cx: 54, cy: 60, r: 2.6, fill: C.ink }));

  const step = Math.min(40, 680 / Math.max(notes.length, 1));
  let selX = null;
  notes.forEach((midi, i) => {
    const x = 90 + i * step;
    const w = spell(midi + 12, flats);       // notiert = Oktave höher
    const d = w.octave * 7 + w.letter;
    const y = yOf(d);
    const isSel = midi === state.sel;
    const sp = primarySpot(data.spots, midi);
    const g = el("g", { class: "click" });
    if (isSel) {
      selX = x;
      g.appendChild(el("rect", { x: x - step / 2 + 1, y: 2,
        width: step - 2, height: 136, rx: 5, fill: STRINGS[sp.s].color,
        "fill-opacity": .6, stroke: C.ink, "stroke-width": 1.5 }));
    }
    for (let k = 16; k >= d; k -= 2) g.appendChild(el("line", {
      x1: x - 11, x2: x + 11, y1: yOf(k), y2: yOf(k), stroke: C.ink }));
    for (let k = 28; k <= d; k += 2) g.appendChild(el("line", {
      x1: x - 11, x2: x + 11, y1: yOf(k), y2: yOf(k), stroke: C.ink }));
    g.appendChild(el("ellipse", { cx: x, cy: y, rx: 6.8, ry: 4.8,
      fill: C.ink, transform: "rotate(-20 " + x + " " + y + ")" }));
    if (w.acc !== 0) g.appendChild(el("text", { x: x - 17, y: y + 5.5,
      "font-size": 17, fill: C.ink, "text-anchor": "middle" },
      w.acc === 1 ? "♯" : "♭"));
    g.appendChild(el("text", { x: x, y: 133, "text-anchor": "middle",
      "font-size": 11, "font-weight": isSel ? 700 : 400,
      fill: isSel ? C.ink : C.mute }, noteName(midi)));
    g.appendChild(el("rect", { x: x - step / 2, y: 0, width: step,
      height: 140, fill: "transparent" }));
    g.addEventListener("click", () => select(midi));
    svg.appendChild(g);
  });

  // auf schmalen Bildschirmen zur gewählten Note scrollen
  const sc = $("staffScroll");
  if (selX !== null && sc.scrollWidth > sc.clientWidth) {
    const left = selX / 780 * sc.scrollWidth - sc.clientWidth / 2;
    try { sc.scrollTo({ left: left, behavior: "smooth" }); }
    catch (e) { sc.scrollLeft = left; }
  }
}

/* ================= Klaviatur ================= */
function renderPiano(data) {
  const svg = $("piano");
  svg.innerHTML = "";
  const ww = 26, wh = 120, bw = 16, bh = 72;
  const whitePcs = [0, 2, 4, 5, 7, 9, 11];
  const all = data.spots.map(s => s.midi);
  const lo = Math.floor(Math.min.apply(null, all) / 12) * 12;
  const octs = Math.ceil((Math.max.apply(null, all) + 1 - lo) / 12);
  const count = octs * 7;
  svg.setAttribute("viewBox", "0 0 " + count * ww + " " + wh);
  svg.style.minWidth = count * 22 + "px";
  svg.style.maxWidth = count * 40 + "px";

  const active = new Set(data.notes);
  const whites = [], blacks = [];
  for (let i = 0; i < count; i++) {
    const pc = whitePcs[i % 7];
    const midi = lo + Math.floor(i / 7) * 12 + pc;
    whites.push({ midi: midi, x: i * ww });
    if ([0, 2, 5, 7, 9].includes(pc))
      blacks.push({ midi: midi + 1, x: (i + 1) * ww - bw / 2 });
  }
  const draw = (k, black) => {
    const on = active.has(k.midi), isSel = k.midi === state.sel;
    const sp = on ? primarySpot(data.spots, k.midi) : null;
    const col = sp ? STRINGS[sp.s].color : null;
    const kw = black ? bw : ww, kh = black ? bh : wh;
    const g = el("g", on ? { class: "click" } : {});
    g.appendChild(el("rect", { x: k.x, y: 0, width: kw, height: kh, rx: 2,
      stroke: C.ink,
      fill: isSel ? col : black ? (on ? C.ink : C.grey)
                                : (on ? C.paper : "#ece6e2") }));
    if (isSel) g.appendChild(el("rect", { x: k.x + 2, y: 2, width: kw - 4,
      height: kh - 4, rx: 2, fill: "none", stroke: C.ink,
      "stroke-width": 2.5 }));
    if (on) {
      const cx = k.x + kw / 2;
      const cy = black ? bh - 12 : wh - 30;
      g.appendChild(el("circle", { cx: cx, cy: cy, r: 4.5,
        fill: isSel ? C.ink : col, stroke: C.ink, "stroke-width": 1 }));
      if (!black) g.appendChild(el("text", { x: cx, y: wh - 8,
        "text-anchor": "middle", "font-size": 10.5, "font-weight": 600,
        fill: C.ink }, noteName(k.midi) + octaveOf(k.midi)));
      g.addEventListener("click", () => select(k.midi));
    }
    svg.appendChild(g);
  };
  whites.forEach(k => draw(k, false));
  blacks.forEach(k => draw(k, true));
}

/* ================= Info ================= */
function renderInfo(data) {
  const box = $("info");
  if (state.sel === null) {
    box.innerHTML = "<div class='info-empty'>" + T.none + " " + T.hint +
      "</div>";
    return;
  }
  const main = primarySpot(data.spots, state.sel);
  const all = data.spots.filter(s => s.active && s.midi === state.sel);
  const describe = sp =>
    "<span class='info-tag' style='background:" + STRINGS[sp.s].color +
    "'>" + T.string(noteName(STRINGS[sp.s].midi)) + "</span> <b>" +
    T.fingers[sp.finger] + "</b>" +
    (sp.st === 0 ? "" : " · " + lageLabel(sp, data));
  const name = noteName(state.sel);
  let html = "<div class='info-row'><div class='info-big'>" + name +
    "</div><div><div class='info-line'>" + describe(main) + "</div>";
  all.filter(sp => sp !== main).forEach(sp => {
    html += "<div class='info-line'>" + T.or + ": " + describe(sp) +
      "</div>";
  });
  const alt = altText(main, data);
  if (alt) html += "<div class='info-sub'>" + alt + "</div>";
  html += "<div class='info-sub'>" + T.sounds + " " + name +
    octaveOf(state.sel) + " · " + T.written + " " + name +
    (octaveOf(state.sel) + 1);
  const other = noteName(state.sel, !useFlats());
  if (other !== name) html += " · " + T.enh + ": " + other;
  html += "</div></div></div>";
  box.innerHTML = html;
}

/* ================= Steuerung ================= */
function select(midi, stringIdx) {
  state.sel = midi;
  state.selString = stringIdx === undefined ? null : stringIdx;
  render();
  play(midi);
}
function render() {
  const data = getData();
  if (state.sel !== null && !data.notes.includes(state.sel))
    state.sel = null;
  renderBoard(data);
  renderStaff(data);
  renderPiano(data);
  renderInfo(data);
}
function fillSelects() {
  const selPos = $("selPos"), selKey = $("selKey");
  selPos.innerHTML = ""; selKey.innerHTML = "";
  POSITIONS.forEach((p, i) => selPos.add(new Option(T.positions[i], p.id)));
  selPos.value = state.pos;
  selKey.add(new Option(T.chrom, "chrom"));
  KEYS.forEach((k, i) => selKey.add(new Option(
    T.major(noteName(k.pc + 60, k.flat)), String(i))));
  selKey.value = state.key;
}
function syncControls() {
  document.querySelectorAll("[data-seg]").forEach(seg => {
    const key = seg.dataset.seg;
    seg.querySelectorAll("button").forEach(btn => {
      const on = btn.dataset.v === state[key];
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (key === "acc") btn.disabled = state.key !== "chrom";
    });
  });
  // bei gewählter Tonleiter bestimmt die Tonart die Vorzeichen
  if (state.key !== "chrom") {
    const flat = KEYS[+state.key].flat;
    document.querySelectorAll("[data-seg='acc'] button").forEach(btn => {
      btn.classList.toggle("on", (btn.dataset.v === "flat") === flat);
    });
  }
  $("chkSound").checked = state.sound;
}
function init() {
  // lokal (Doppelklick) brauchen Ordner-Links ein index.html
  if (location.protocol === "file:") {
    document.querySelectorAll("a[href$='/']").forEach(a => {
      a.setAttribute("href", a.getAttribute("href") + "index.html");
    });
  }
  buildPage();
  fillSelects();
  syncControls();

  $("selPos").addEventListener("change", e => {
    state.pos = e.target.value; save(); render(); });
  $("selKey").addEventListener("change", e => {
    state.key = e.target.value; save(); syncControls(); render(); });
  $("chkSound").addEventListener("change", e => {
    state.sound = e.target.checked; save(); });
  document.querySelectorAll("[data-seg] button").forEach(btn => {
    btn.addEventListener("click", () => {
      state[btn.parentNode.dataset.seg] = btn.dataset.v;
      save(); fillSelects(); syncControls(); render();
    });
  });
  document.addEventListener("keydown", e => {
    const tag = e.target.tagName;
    if (["SELECT", "INPUT", "BUTTON", "SUMMARY", "A"].includes(tag)) return;
    const notes = getData().notes;
    if (!notes.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      let i = notes.indexOf(state.sel);
      if (i < 0) i = e.key === "ArrowRight" ? -1 : notes.length;
      i += e.key === "ArrowRight" ? 1 : -1;
      select(notes[Math.max(0, Math.min(notes.length - 1, i))]);
    } else if (e.key === " " && state.sel !== null) {
      e.preventDefault(); play(state.sel);
    }
  });
  render();
}
init();
})();
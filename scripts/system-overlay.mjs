import { MODULE_ID } from "./constants.mjs";

const alertQueue = [];
let isShowingAlert = false;
let audioCtx = null;

function ensureOverlayRoot() {
  let root = document.getElementById("lumiel-system-overlay-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "lumiel-system-overlay-root";
    root.className = "lumiel-overlay-root";
    root.setAttribute("aria-live", "polite");
    document.body.appendChild(root);
  }
  return root;
}

export function playSystemSound(kind = "notify") {
  try {
    if (!game.settings.get(MODULE_ID, "playSystemSounds")) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const patterns = {
      notify: [
        { freq: 587.33, dur: 0.09, delay: 0, type: "sine", gain: 0.06 },
        { freq: 880, dur: 0.14, delay: 0.08, type: "triangle", gain: 0.07 }
      ],
      rank: [
        { freq: 523.25, dur: 0.08, delay: 0, type: "triangle", gain: 0.06 },
        { freq: 659.25, dur: 0.08, delay: 0.08, type: "triangle", gain: 0.06 },
        { freq: 783.99, dur: 0.09, delay: 0.16, type: "triangle", gain: 0.07 },
        { freq: 1046.5, dur: 0.22, delay: 0.24, type: "sine", gain: 0.08 }
      ],
      title: [
        { freq: 659.25, dur: 0.08, delay: 0, type: "sine", gain: 0.06 },
        { freq: 987.77, dur: 0.18, delay: 0.09, type: "sine", gain: 0.07 }
      ],
      awakening: [
        { freq: 440, dur: 0.09, delay: 0, type: "sine", gain: 0.06 },
        { freq: 554.37, dur: 0.09, delay: 0.09, type: "sine", gain: 0.06 },
        { freq: 659.25, dur: 0.1, delay: 0.18, type: "triangle", gain: 0.07 },
        { freq: 880, dur: 0.26, delay: 0.28, type: "triangle", gain: 0.08 }
      ],
      glitch: [
        { freq: 210, dur: 0.07, delay: 0, type: "sawtooth", gain: 0.05 },
        { freq: 145, dur: 0.09, delay: 0.06, type: "square", gain: 0.05 },
        { freq: 310, dur: 0.07, delay: 0.14, type: "sawtooth", gain: 0.05 },
        { freq: 110, dur: 0.18, delay: 0.21, type: "square", gain: 0.06 }
      ]
    };

    const notes = patterns[kind] ?? patterns.notify;
    for (const n of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.0001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(n.gain, now + n.delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }
  } catch {
    // Web Audio API can fail silently when autoplay policy blocks audio before user gesture
  }
}

async function processAlertQueue() {
  if (isShowingAlert || alertQueue.length === 0) return;
  isShowingAlert = true;

  const payload = alertQueue.shift();
  const root = ensureOverlayRoot();
  const accent = payload.color || "#00e5ff";
  const duration = Number(payload.duration ?? 4500);

  const card = document.createElement("div");
  card.className = `lumiel-alert-toast ${payload.glitch ? "is-glitch" : ""}`;
  card.style.setProperty("--lumiel-alert-accent", accent);
  card.setAttribute("role", "status");
  card.setAttribute("tabindex", "0");

  const headerEsc = foundry.utils.escapeHTML(payload.header ?? "NOTIFICATION SYSTÈME");
  const titleEsc = foundry.utils.escapeHTML(payload.title ?? "");
  const subtitleEsc = foundry.utils.escapeHTML(payload.subtitle ?? "");
  const detailEsc = foundry.utils.escapeHTML(payload.detail ?? "");

  card.innerHTML = `
    <div class="lumiel-alert-scanline" aria-hidden="true"></div>
    <div class="lumiel-alert-top">
      <span class="lumiel-alert-badge"><i class="fa-solid ${payload.glitch ? "fa-triangle-exclamation" : "fa-microchip"}"></i> ${headerEsc}</span>
      <span class="lumiel-alert-close" aria-hidden="true"><i class="fa-solid fa-xmark"></i></span>
    </div>
    <div class="lumiel-alert-title">${titleEsc}</div>
    ${subtitleEsc ? `<div class="lumiel-alert-subtitle">${subtitleEsc}</div>` : ""}
    ${detailEsc ? `<div class="lumiel-alert-detail">${detailEsc}</div>` : ""}
  `;

  root.replaceChildren(card);
  playSystemSound(payload.sound ?? (payload.glitch ? "glitch" : "notify"));

  requestAnimationFrame(() => {
    card.classList.add("is-visible");
  });

  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      card.classList.remove("is-visible");
      card.classList.add("is-leaving");
      setTimeout(() => {
        card.remove();
        resolve();
      }, 280);
    };

    const timer = setTimeout(finish, duration);
    card.addEventListener("click", () => {
      clearTimeout(timer);
      finish();
    });
    card.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" || ev.key === "Enter" || ev.key === " ") {
        clearTimeout(timer);
        finish();
      }
    });
  });

  isShowingAlert = false;
  if (alertQueue.length > 0) {
    processAlertQueue();
  }
}

export function showSystemAlert(payload) {
  alertQueue.push(payload);
  processAlertQueue();
}

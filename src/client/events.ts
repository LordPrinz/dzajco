// Loads the effect of the seasonal event the server picked (`data-event` on this script's tag).
// The server only adds the tag inside an event window. Nothing runs under reduced motion, and the
// effect stops if the preference turns on later. A toggle in the top bar turns the effect off and on;
// the choice stays in localStorage, so it never reaches the server.

import { EVENT_NAMES, type EventName } from "../shared/events";
import { pageText } from "./lib/lang";

interface Effect {
  start(options?: { text?: boolean }): () => void;
}

const STORAGE_KEY = "effects";
const SVG_NS = "http://www.w3.org/2000/svg";

function isEventName(value: string | undefined): value is EventName {
  return EVENT_NAMES.includes(value as EventName);
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function saveEnabled(enabled: boolean): void {
  try {
    if (enabled) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    // Storage blocked: the choice still holds for this page.
  }
}

/** A switch styled like the theme one, put first in the top bar. Null on pages without a top bar. */
function createToggle(enabled: boolean): HTMLButtonElement | null {
  const topbar = document.querySelector(".topbar");
  if (!topbar) return null;
  const label = pageText().effects;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "switch__option";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", String(enabled));

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "switch__icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute(
    "d",
    "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z",
  );
  svg.append(path);
  button.append(svg);

  const group = document.createElement("div");
  group.className = "switch__group";
  group.append(button);
  const wrapper = document.createElement("div");
  wrapper.className = "switch";
  wrapper.append(group);
  topbar.prepend(wrapper);
  return button;
}

async function run(): Promise<void> {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  const name = document.querySelector<HTMLScriptElement>("script[data-event]")?.dataset.event;
  if (!isEventName(name)) return;
  const file = name === "anniversary" ? "confetti" : name;

  let stop: (() => void) | null = null;
  let loading = false;
  const begin = async () => {
    if (stop || loading) return;
    loading = true;
    try {
      // A variable path keeps each effect in its own bundle, fetched only now.
      const effect = (await import(`/assets/event-${file}.js`)) as Effect;
      // The visitor may have switched it off, or turned on reduced motion, while the bundle loaded.
      if (enabled && !reduced.matches) {
        stop = effect.start(name === "anniversary" ? { text: true } : undefined);
      }
    } finally {
      loading = false;
    }
  };
  const end = () => {
    stop?.();
    stop = null;
  };

  let enabled = readEnabled();
  const toggle = createToggle(enabled);
  toggle?.addEventListener("click", () => {
    enabled = !enabled;
    saveEnabled(enabled);
    toggle.setAttribute("aria-pressed", String(enabled));
    if (enabled) begin().catch(() => {});
    else end();
  });

  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      end();
      toggle?.parentElement?.parentElement?.remove();
    }
  });

  if (enabled) await begin();
}

run().catch(() => {});

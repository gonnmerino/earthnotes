import {avatarSrc} from "./images.js";

const GLIDE_MS = 180;
const GLIDE_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const MAX_DETACHED_FRAMES = 60;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function position(caret) {
  const root = caret.closest(".tiptap");
  const rect = caret.getBoundingClientRect();
  const origin = root ? root.getBoundingClientRect() : {left: 0, top: 0};
  return {x: rect.left - origin.left, y: rect.top - origin.top};
}

function currentOffset(pin) {
  if (pin.getAnimations().length === 0) return {x: 0, y: 0};
  const [x = 0, y = 0] = getComputedStyle(pin).translate.split(" ").map(parseFloat);
  return {x: x || 0, y: y || 0};
}

function glide(pin, fromX, fromY) {
  pin.getAnimations().forEach((animation) => animation.cancel());
  pin.animate(
    [{translate: `${fromX}px ${fromY}px`}, {translate: "0px 0px"}],
    {duration: GLIDE_MS, easing: GLIDE_EASING},
  );
}

const states = new Map();

function follow(caret, pin, clientId) {
  const state = states.get(clientId) ?? {};
  states.set(clientId, state);
  state.owner = caret;
  let detached = 0;
  let fresh = true;

  const tick = () => {
    if (!caret.isConnected) {
      detached += 1;
      if (detached > MAX_DETACHED_FRAMES) {
        if (state.owner === caret) states.delete(clientId);
        return;
      }
    } else if (state.owner === caret) {
      detached = 0;
      const now = position(caret);
      const layoutMoved = state.layout && (now.x !== state.layout.x || now.y !== state.layout.y);
      if (state.visual && (layoutMoved || fresh) && !reducedMotion()) {
        const fromX = state.visual.x - now.x;
        const fromY = state.visual.y - now.y;
        if (fromX !== 0 || fromY !== 0) glide(pin, fromX, fromY);
      }
      const offset = currentOffset(pin);
      state.layout = now;
      state.visual = {x: now.x + offset.x, y: now.y + offset.y};
      fresh = false;
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

export function renderCaret(user) {
  const caret = document.createElement("span");
  caret.className = "collaboration-carets__caret";

  const pin = document.createElement("span");
  pin.className = "collaboration-carets__pin";

  const line = document.createElement("span");
  line.className = "collaboration-carets__line";

  const avatar = document.createElement("span");
  avatar.className = "collaboration-carets__avatar";
  avatar.title = user.name;

  if (user.avatar_id) {
    const image = document.createElement("img");
    image.src = avatarSrc(user.avatar_id);
    image.alt = "";
    avatar.append(image);
  } else {
    avatar.textContent = user.name.charAt(0).toUpperCase();
  }

  pin.append(line, avatar);
  caret.append(pin);
  follow(caret, pin, user.clientId);
  return caret;
}

const GLYPHS = '.:-+*=/\\|[]<>_~';
const activeRuns = new WeakMap<HTMLElement, number>();

export interface ScrambleOptions {
  duration?: number;
  delay?: number;
}

/**
 * Smoothly decodes text from monochrome ASCII glyphs into the final string.
 */
export function scrambleText(
  el: HTMLElement,
  finalText?: string,
  options: ScrambleOptions = {}
): void {
  const target = finalText ?? el.dataset.scrambleText ?? el.textContent ?? '';
  if (!el.dataset.scrambleText) {
    el.dataset.scrambleText = target;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || !target) {
    el.textContent = target;
    return;
  }

  const prev = activeRuns.get(el);
  if (prev) cancelAnimationFrame(prev);

  const duration = options.duration ?? 520;
  const delay = options.delay ?? 0;
  const startTime = performance.now() + delay;

  const step = (now: number) => {
    if (now < startTime) {
      activeRuns.set(el, requestAnimationFrame(step));
      return;
    }

    const progress = Math.min(1, (now - startTime) / duration);
    // Smooth ease-out curve for the reveal frontier
    const eased = 1 - Math.pow(1 - progress, 3);
    const revealedCount = Math.floor(eased * target.length);

    let out = '';
    for (let i = 0; i < target.length; i++) {
      const ch = target[i];
      if (ch === ' ' || ch === '\n') {
        out += ch;
      } else if (i < revealedCount) {
        out += ch;
      } else if (i < revealedCount + 4) {
        out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      } else {
        out += progress < 0.2 ? '·' : GLYPHS[(i + Math.floor(now / 45)) % GLYPHS.length];
      }
    }

    el.textContent = out;

    if (progress < 1) {
      activeRuns.set(el, requestAnimationFrame(step));
    } else {
      el.textContent = target;
      activeRuns.delete(el);
    }
  };

  activeRuns.set(el, requestAnimationFrame(step));
}

export function bindHoverScramble(root: ParentNode = document): void {
  const elements = root.querySelectorAll<HTMLElement>('[data-scramble-hover]');
  elements.forEach((el) => {
    const original = el.textContent ?? '';
    el.dataset.scrambleText = original;
    el.addEventListener('mouseenter', () => {
      scrambleText(el, original, { duration: 340 });
    });
  });
}

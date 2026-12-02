import { gsap } from 'gsap';

interface WindowRecord {
  id: string;
  el: HTMLElement;
  label: string;
  open: boolean;
  minimized: boolean;
  maximized: boolean;
  x: number;
  y: number;
  w: number;
  prevRect?: { x: number; y: number; w: number; h: string };
}

const DESKTOP_BP = 960;
const TASKBAR_H = 38;
const LEFT_RAIL_W = 104;

export function initWindowManager(): void {
  const winElements = Array.from(document.querySelectorAll<HTMLElement>('.xp-window'));
  const taskbarContainer = document.getElementById('taskbar-tasks');
  const startBtn = document.getElementById('start-btn');
  const startMenu = document.getElementById('start-menu');
  const resetLayoutBtn = document.getElementById('start-reset-layout');

  const records = new Map<string, WindowRecord>();
  let zTop = 20;
  let activeId: string | null = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isDesktop = () => window.innerWidth >= DESKTOP_BP;

  function computeDefaultLayout(): Record<string, { x: number; y: number; w: number }> {
    const vw = window.innerWidth;
    const vh = window.innerHeight - TASKBAR_H;

    const stageX = LEFT_RAIL_W;
    const stageW = Math.max(760, vw - stageX - 24);

    // Balanced two-column gallery composition with airy white ASCII margins
    const leftW = Math.min(494, Math.max(452, Math.round(stageW * 0.44)));
    const rightW = Math.min(324, Math.max(296, Math.round(stageW * 0.29)));
    const gapX = 22;
    const clusterW = leftW + gapX + rightW;

    const baseX = Math.max(stageX + 12, stageX + Math.round((stageW - clusterW) / 2));

    // Estimate vertical cluster height (~595px) to center comfortably
    const estClusterH = 595;
    const baseY = Math.max(18, Math.min(82, Math.round((vh - estClusterH) / 2)));

    const profileEl = document.getElementById('win-profile');
    const asciiEl = document.getElementById('win-ascii');
    const profileH = profileEl?.offsetHeight || 425;
    const asciiH = asciiEl?.offsetHeight || 346;

    return {
      'win-profile': { x: baseX, y: baseY, w: leftW },
      'win-discord': {
        x: baseX,
        y: Math.min(vh - 145, baseY + profileH + 16),
        w: leftW,
      },
      'win-ascii': {
        x: baseX + leftW + gapX,
        y: baseY + 8,
        w: rightW,
      },
      'win-music': {
        x: baseX + leftW + gapX,
        y: Math.min(vh - 220, baseY + 8 + asciiH + 16),
        w: rightW,
      },
      'win-calendar': {
        x: Math.max(stageX + 20, vw - 310),
        y: Math.max(24, vh - 335),
        w: 280,
      },
      'win-terminal': {
        x: Math.max(stageX + 24, baseX + 64),
        y: Math.max(36, baseY + 72),
        w: Math.min(500, stageW - 40),
      },
    };
  }

  function applyPosition(rec: WindowRecord) {
    if (!isDesktop()) return;
    rec.el.style.width = `${rec.w}px`;
    rec.el.style.left = `${rec.x}px`;
    rec.el.style.top = `${rec.y}px`;
  }

  function focusWindow(id: string) {
    const rec = records.get(id);
    if (!rec || !rec.open || rec.minimized) return;

    zTop += 1;
    rec.el.style.zIndex = String(zTop);
    activeId = id;

    records.forEach((r) => {
      r.el.classList.toggle('is-active', r.id === id);
    });
    renderTaskbar();
  }

  function renderTaskbar() {
    if (!taskbarContainer) return;
    taskbarContainer.innerHTML = '';

    records.forEach((rec) => {
      if (!rec.open) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'task-tab';
      if (rec.id === activeId && !rec.minimized) btn.classList.add('is-active');
      if (rec.minimized) btn.classList.add('is-minimized');
      btn.textContent = rec.label;
      btn.setAttribute('aria-pressed', String(rec.id === activeId && !rec.minimized));

      btn.addEventListener('click', () => {
        if (rec.minimized) {
          restoreWindow(rec.id);
        } else if (activeId === rec.id) {
          minimizeWindow(rec.id);
        } else {
          focusWindow(rec.id);
        }
      });

      taskbarContainer.appendChild(btn);
    });
  }

  function openWindow(id: string) {
    const rec = records.get(id);
    if (!rec) return;

    if (!rec.open) {
      rec.open = true;
      rec.minimized = false;
      rec.el.classList.remove('is-closed', 'is-minimized');
      rec.el.style.display = '';
      if (isDesktop()) {
        applyPosition(rec);
        if (!reducedMotion) {
          gsap.fromTo(
            rec.el,
            { opacity: 0, scale: 0.94, y: 12 },
            { opacity: 1, scale: 1, y: 0, duration: 0.34, ease: 'power3.out' }
          );
        } else {
          gsap.set(rec.el, { opacity: 1, scale: 1, y: 0 });
        }
      } else {
        rec.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      focusWindow(id);
    } else if (rec.minimized) {
      restoreWindow(id);
    } else {
      focusWindow(id);
      if (!isDesktop()) {
        rec.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    if (id === 'win-terminal') {
      setTimeout(() => document.getElementById('term-input')?.focus(), 120);
    }
  }

  function minimizeWindow(id: string) {
    const rec = records.get(id);
    if (!rec || !rec.open) return;

    if (!isDesktop()) {
      rec.minimized = !rec.minimized;
      rec.el.classList.toggle('is-minimized', rec.minimized);
      renderTaskbar();
      return;
    }

    rec.minimized = true;
    rec.el.classList.add('is-minimized');
    rec.el.classList.remove('is-active');
    if (activeId === id) activeId = null;

    if (!reducedMotion) {
      gsap.to(rec.el, {
        opacity: 0,
        scale: 0.88,
        y: 28,
        duration: 0.24,
        ease: 'power2.in',
      });
    } else {
      gsap.set(rec.el, { opacity: 0 });
    }
    renderTaskbar();
  }

  function restoreWindow(id: string) {
    const rec = records.get(id);
    if (!rec) return;

    rec.open = true;
    rec.minimized = false;
    rec.el.classList.remove('is-minimized', 'is-closed');
    rec.el.style.display = '';

    if (isDesktop()) {
      if (!reducedMotion) {
        gsap.fromTo(
          rec.el,
          { opacity: 0, scale: 0.9, y: 24 },
          { opacity: 1, scale: 1, y: 0, duration: 0.32, ease: 'power3.out' }
        );
      } else {
        gsap.set(rec.el, { opacity: 1, scale: 1, y: 0 });
      }
    }
    focusWindow(id);
  }

  function toggleMaximize(id: string) {
    const rec = records.get(id);
    if (!rec || !isDesktop()) return;

    if (!rec.maximized) {
      rec.prevRect = {
        x: rec.x,
        y: rec.y,
        w: rec.w,
        h: rec.el.style.height,
      };
      rec.maximized = true;
      rec.el.classList.add('is-maximized');

      const targetW = Math.min(720, window.innerWidth - LEFT_RAIL_W - 48);
      const targetX = LEFT_RAIL_W + Math.round((window.innerWidth - LEFT_RAIL_W - targetW) / 2);
      const targetY = 22;

      rec.x = targetX;
      rec.y = targetY;
      rec.w = targetW;

      gsap.to(rec.el, {
        left: targetX,
        top: targetY,
        width: targetW,
        duration: reducedMotion ? 0 : 0.34,
        ease: 'power3.out',
      });
    } else {
      rec.maximized = false;
      rec.el.classList.remove('is-maximized');
      if (rec.prevRect) {
        rec.x = rec.prevRect.x;
        rec.y = rec.prevRect.y;
        rec.w = rec.prevRect.w;
        gsap.to(rec.el, {
          left: rec.x,
          top: rec.y,
          width: rec.w,
          duration: reducedMotion ? 0 : 0.32,
          ease: 'power3.out',
        });
      }
    }
    focusWindow(id);
  }

  function closeWindow(id: string) {
    const rec = records.get(id);
    if (!rec) return;

    rec.open = false;
    rec.minimized = false;
    rec.maximized = false;
    rec.el.classList.remove('is-active', 'is-maximized');
    if (activeId === id) activeId = null;

    if (isDesktop() && !reducedMotion) {
      gsap.to(rec.el, {
        opacity: 0,
        scale: 0.94,
        y: 8,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => {
          rec.el.classList.add('is-closed');
          rec.el.style.display = 'none';
        },
      });
    } else {
      rec.el.classList.add('is-closed');
      rec.el.style.display = 'none';
    }
    renderTaskbar();
  }

  function resetLayout(animate = true) {
    const layout = computeDefaultLayout();
    records.forEach((rec) => {
      const def = layout[rec.id];
      if (!def) return;
      rec.x = def.x;
      rec.y = def.y;
      rec.w = def.w;
      rec.maximized = false;
      rec.el.classList.remove('is-maximized');

      const shouldOpen = rec.el.dataset.defaultOpen === 'true';
      if (shouldOpen) {
        rec.open = true;
        rec.minimized = false;
        rec.el.classList.remove('is-closed', 'is-minimized');
        rec.el.style.display = '';
        if (isDesktop()) {
          if (animate && !reducedMotion) {
            gsap.to(rec.el, {
              left: rec.x,
              top: rec.y,
              width: rec.w,
              opacity: 1,
              scale: 1,
              y: 0,
              duration: 0.45,
              ease: 'power3.out',
            });
          } else {
            applyPosition(rec);
          }
        }
      }
    });
    focusWindow('win-profile');
  }

  // Register all windows & attach drag + button handlers
  winElements.forEach((el) => {
    const id = el.dataset.windowId || el.id;
    const label = el.dataset.taskbarLabel || el.dataset.windowTitle || id;
    const defaultOpen = el.dataset.defaultOpen === 'true';

    const rec: WindowRecord = {
      id,
      el,
      label,
      open: defaultOpen,
      minimized: false,
      maximized: false,
      x: 120,
      y: 40,
      w: 440,
    };
    records.set(id, rec);

    if (!defaultOpen) {
      el.classList.add('is-closed');
      el.style.display = 'none';
    }

    el.addEventListener('pointerdown', () => focusWindow(id));

    // Action buttons
    el.querySelectorAll<HTMLButtonElement>('[data-window-action]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.windowAction;
        if (action === 'minimize') minimizeWindow(id);
        else if (action === 'maximize') toggleMaximize(id);
        else if (action === 'close') closeWindow(id);
      });
    });

    // Smooth pointer dragging by titlebar
    const handle = el.querySelector<HTMLElement>('[data-window-drag]');
    if (handle) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let origX = 0;
      let origY = 0;

      handle.addEventListener('pointerdown', (e) => {
        if (!isDesktop() || e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button')) return;
        dragging = true;
        focusWindow(id);
        startX = e.clientX;
        startY = e.clientY;
        origX = rec.x;
        origY = rec.y;
        handle.setPointerCapture(e.pointerId);
      });

      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const maxX = Math.max(20, window.innerWidth - Math.min(rec.w, 220));
        const maxY = Math.max(20, window.innerHeight - TASKBAR_H - 42);
        rec.x = Math.max(8, Math.min(maxX, origX + (e.clientX - startX)));
        rec.y = Math.max(8, Math.min(maxY, origY + (e.clientY - startY)));
        el.style.left = `${rec.x}px`;
        el.style.top = `${rec.y}px`;
      });

      const endDrag = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        if (handle.hasPointerCapture(e.pointerId)) {
          handle.releasePointerCapture(e.pointerId);
        }
      };

      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);

      handle.addEventListener('dblclick', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        toggleMaximize(id);
      });
    }
  });

  // Initial layout placement (two-pass after browser renders heights cleanly)
  const applyInitialLayout = () => {
    const layout = computeDefaultLayout();
    records.forEach((rec) => {
      const def = layout[rec.id];
      if (!def) return;
      rec.x = def.x;
      rec.y = def.y;
      rec.w = def.w;
      if (isDesktop()) applyPosition(rec);
    });
    // Second pass using true rendered heights of Profile & ASCII windows
    requestAnimationFrame(() => {
      const refined = computeDefaultLayout();
      records.forEach((rec) => {
        const def = refined[rec.id];
        if (!def) return;
        rec.x = def.x;
        rec.y = def.y;
        rec.w = def.w;
        if (isDesktop()) applyPosition(rec);
      });
    });
  };

  applyInitialLayout();
  focusWindow('win-profile');

  // Keep windows inside viewport on window resize
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  window.addEventListener('resize', () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!isDesktop()) return;
      records.forEach((rec) => {
        const maxX = Math.max(20, window.innerWidth - rec.w - 12);
        const maxY = Math.max(20, window.innerHeight - TASKBAR_H - 80);
        rec.x = Math.max(12, Math.min(maxX, rec.x));
        rec.y = Math.max(12, Math.min(maxY, rec.y));
        applyPosition(rec);
      });
    }, 120);
  });

  // Start menu open/close logic
  function setStartMenu(open: boolean) {
    startMenu?.classList.toggle('is-open', open);
    startMenu?.setAttribute('aria-hidden', String(!open));
    startBtn?.classList.toggle('is-open', open);
    startBtn?.setAttribute('aria-expanded', String(open));
  }

  startBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = startMenu?.classList.contains('is-open') ?? false;
    setStartMenu(!isOpen);
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (!target.closest('#start-menu') && !target.closest('#start-btn')) {
      setStartMenu(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setStartMenu(false);
  });

  resetLayoutBtn?.addEventListener('click', () => {
    setStartMenu(false);
    resetLayout(true);
  });

  // Wire up desktop icons, Start menu items, and internal buttons with [data-open-window]
  document.querySelectorAll<HTMLElement>('[data-open-window]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const targetId = trigger.dataset.openWindow;
      if (targetId) {
        setStartMenu(false);
        openWindow(targetId);
      }
    });
  });

  // Prepare hidden entrance state before IntroGate is dismissed
  const openWindows = winElements.filter((el) => el.dataset.defaultOpen === 'true');
  const iconItems = document.querySelectorAll('.desktop-icon');
  const taskbar = document.getElementById('xp-taskbar');

  if (!reducedMotion) {
    gsap.set(openWindows, { opacity: 0, y: 22, scale: 0.97 });
    gsap.set(iconItems, { opacity: 0, x: -12 });
    if (taskbar) gsap.set(taskbar, { y: 44, opacity: 0 });
  }

  document.addEventListener(
    'profile:enter',
    () => {
      // Ensure accurate initial positions right before animating in
      if (isDesktop()) applyInitialLayout();

      if (reducedMotion) {
        gsap.set(openWindows, { opacity: 1, y: 0, scale: 1 });
        gsap.set(iconItems, { opacity: 1, x: 0 });
        if (taskbar) gsap.set(taskbar, { y: 0, opacity: 1 });
        return;
      }

      const tl = gsap.timeline();

      if (taskbar) {
        tl.to(taskbar, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' }, 0.05);
      }

      tl.to(
        iconItems,
        {
          opacity: 1,
          x: 0,
          duration: 0.42,
          stagger: 0.045,
          ease: 'power3.out',
        },
        0.08
      );

      tl.to(
        openWindows,
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.54,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
        },
        0.12
      );
    },
    { once: true }
  );
}

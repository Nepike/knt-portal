// 2 декабря: хлопушка в шапке (quest/_popper.html) — залп конфетти из кнопки вниз-влево.
// Грузится только в этот день. Шаг — по часам, а не по кадрам: на экране 144 Гц залп
// иначе пролетал бы вдвое-втрое быстрее. Холст живёт, пока летят частицы.
(() => {
  const COLORS = ["#fb923c", "#f472b6", "#a78bfa", "#facc15", "#38bdf8"];
  const COUNT = 90;
  const FRAME = 1000 / 60; // параметры подобраны под 60 кадров в секунду
  const LIFE = 95; // кадров
  const STILL = 1200; // мс неподвижной россыпи, когда движение мешает
  let canvas = null;
  let ctx = null;
  let parts = [];
  let last = 0;

  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function layer() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", zIndex: "50", pointerEvents: "none" });
    document.body.append(canvas);
    ctx = canvas.getContext("2d");
    fit();
  }

  function fit() {
    const ratio = devicePixelRatio || 1;
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drop() {
    canvas?.remove();
    canvas = ctx = null;
    parts = [];
  }

  function burst(button) {
    layer();
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const fresh = [];
    for (let i = 0; i < COUNT; i++) {
      const angle = 2.35 + (Math.random() - 0.5) * 1.8;
      const speed = 5 + Math.random() * 8;
      fresh.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        w: 4 + Math.random() * 5, h: 2.5 + Math.random() * 3,
        color: COLORS[i % COLORS.length], round: Math.random() < 0.35, life: 1,
      });
    }
    if (calm()) {
      // Без полёта: частицы сразу там, где были бы через ~14 кадров, и гаснут разом.
      for (const p of fresh) { p.x += p.vx * 14; p.y += p.vy * 14 + 30; }
      parts.push(...fresh);
      draw();
      clearTimeout(burst.still);
      burst.still = setTimeout(drop, STILL);
      return;
    }
    const idle = !parts.length;
    parts.push(...fresh);
    if (idle) {
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.h, 0, 7);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
  }

  function tick(now) {
    if (!canvas) return;
    // Шаг в «кадрах по 60 Гц»; после свёрнутой вкладки — не больше трёх, иначе скачок.
    const k = Math.min(3, (now - last) / FRAME);
    last = now;
    const drag = 0.975 ** k;
    for (const p of parts) {
      p.vy += 0.3 * k;
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.rot += p.vr * k;
      p.life -= k / LIFE;
    }
    parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 20);
    if (!parts.length) return drop();
    draw();
    requestAnimationFrame(tick);
  }

  // Делегировано: кнопка переживает и перерисовку htmx.
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-popper]");
    if (button) burst(button);
  });
  addEventListener("resize", () => { if (canvas) fit(); });
})();

(() => {
  const CFG = window.VOUCHER_CONFIG;
  const KEY = "minimal_voucher_claimed_v1";

  let activeIdx = 0;
  let claimed = {};
  try {
    claimed = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    claimed = {};
  }

  const $ = (id) => document.getElementById(id);
  const el = {
    canvas: $("snowCanvas"),
    dateLine: $("dateLine"),
    heading: $("heading"),
    tabs: $("tabs"),
    ticket: $("ticket"),
    ticketNum: $("ticketNum"),
    ticketToFrom: $("ticketToFrom"),
    ticketTitle: $("ticketTitle"),
    ticketDesc: $("ticketDesc"),
    ticketMeta: $("ticketMeta"),
    stamp: $("stamp"),
    claimBtn: $("claimBtn"),
    saveBtn: $("saveBtn"),
    toast: $("toast")
  };

  // Soft low-key stamp thud
  let audioCtx = null;
  function playStamp() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Ignore audio errors
    }
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.remove("show"), 1900);
  }

  function renderTabs() {
    el.tabs.innerHTML = "";
    CFG.vouchers.forEach((v, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tab";
      if (i === activeIdx) b.classList.add("active");
      if (claimed[v.id]) b.classList.add("claimed");
      b.textContent = v.label;
      b.setAttribute("aria-pressed", String(i === activeIdx));
      b.addEventListener("click", () => {
        if (i === activeIdx) return;
        activeIdx = i;
        el.ticket.classList.add("swap");
        setTimeout(() => {
          renderTicket();
          renderTabs();
          el.ticket.classList.remove("swap");
        }, 120);
      });
      el.tabs.appendChild(b);
    });
  }

  function renderTicket() {
    const v = CFG.vouchers[activeIdx];
    const isClaimed = Boolean(claimed[v.id]);
    el.ticketNum.textContent = `NO. ${v.num}`;
    el.ticketToFrom.textContent = `for ${CFG.to} · from ${CFG.from}`;
    el.ticketTitle.textContent = v.title;
    el.ticketDesc.textContent = v.desc;
    el.ticketMeta.textContent = v.meta;
    el.stamp.classList.toggle("show", isClaimed);
    el.claimBtn.disabled = isClaimed;
    el.claimBtn.textContent = isClaimed ? "Claimed" : "Claim voucher";
  }

  el.claimBtn.addEventListener("click", () => {
    const v = CFG.vouchers[activeIdx];
    if (claimed[v.id]) return;
    claimed[v.id] = CFG.date;
    try {
      localStorage.setItem(KEY, JSON.stringify(claimed));
    } catch {
      // Ignore storage errors
    }
    el.stamp.classList.add("show");
    el.claimBtn.disabled = true;
    el.claimBtn.textContent = "Claimed";
    el.ticket.classList.remove("bump");
    void el.ticket.offsetWidth;
    el.ticket.classList.add("bump");
    playStamp();
    renderTabs();
    showToast("Saved. Just show me when you want to use it.");
  });

  // Clean zero-dependency PNG export of the active ticket
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/);
    const out = [];
    let line = "";
    for (const w of words) {
      const next = line ? line + " " + w : w;
      if (ctx.measureText(next).width > maxW && line) {
        out.push(line);
        line = w;
      } else {
        line = next;
      }
    }
    if (line) out.push(line);
    return out;
  }

  el.saveBtn.addEventListener("click", () => {
    const v = CFG.vouchers[activeIdx];
    const isClaimed = Boolean(claimed[v.id]);
    const W = 440;
    const H = 315;
    const dpr = 2;
    const pad = 34;

    const canvas = document.createElement("canvas");
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // Cream card with rounded corners
    const r = 16;
    ctx.fillStyle = "#f8f3e9";
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(W - r, 0);
    ctx.quadraticCurveTo(W, 0, W, r);
    ctx.lineTo(W, H - r);
    ctx.quadraticCurveTo(W, H, W - r, H);
    ctx.lineTo(r, H);
    ctx.quadraticCurveTo(0, H, 0, H - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle side ticket notches
    ctx.fillStyle = "#131c18";
    ctx.beginPath();
    ctx.arc(0, H - 72, 10, 0, Math.PI * 2);
    ctx.arc(W, H - 72, 10, 0, Math.PI * 2);
    ctx.fill();

    // Header metadata
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillStyle = "#6c6458";
    ctx.textAlign = "left";
    ctx.fillText(`NO. ${v.num}`, pad, 42);
    ctx.textAlign = "right";
    ctx.fillText(`FOR ${CFG.to.toUpperCase()} · FROM ${CFG.from.toUpperCase()}`, W - pad, 42);

    // Title
    ctx.font = '600 30px "Fraunces", Georgia, serif';
    ctx.fillStyle = "#1e1c18";
    ctx.textAlign = "left";
    ctx.fillText(v.title, pad, 92);

    // Description
    ctx.font = '13.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = "#3a352e";
    let y = 128;
    wrap(ctx, v.desc, W - pad * 2).forEach((ln) => {
      ctx.fillText(ln, pad, y);
      y += 22;
    });

    // Dashed perforation rule
    ctx.strokeStyle = "rgba(30,28,24,0.2)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, H - 72);
    ctx.lineTo(W - pad, H - 72);
    ctx.stroke();
    ctx.setLineDash([]);

    // Footer meta
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillStyle = "#6c6458";
    ctx.textAlign = "left";
    ctx.fillText(v.meta.toUpperCase(), pad, H - 34);
    ctx.textAlign = "right";
    ctx.fillText(CFG.date.toUpperCase(), W - pad, H - 34);

    if (isClaimed) {
      ctx.save();
      ctx.translate(W - 102, H - 104);
      ctx.rotate(-0.17);
      ctx.fillStyle = "rgba(248,243,233,0.88)";
      ctx.strokeStyle = "#a83232";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-58, -18, 116, 36);
      ctx.strokeRect(-58, -18, 116, 36);
      ctx.font = '600 15px "IBM Plex Mono", monospace';
      ctx.fillStyle = "#a83232";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CLAIMED", 0, 1);
      ctx.restore();
    }

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `voucher-${v.num}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Saved as image.");
    }, "image/png");
  });

  // Ultra-subtle ambient snow (24 tiny slow specks)
  function initSnow() {
    const c = el.canvas;
    const ctx = c.getContext("2d");
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const flakes = Array.from({ length: 24 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + Math.random() * 1.4,
      v: 0.22 + Math.random() * 0.42,
      a: 0.14 + Math.random() * 0.3
    }));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      flakes.forEach((f) => {
        if (!reduced) {
          f.y += f.v;
          if (f.y > h + 6) {
            f.y = -6;
            f.x = Math.random() * w;
          }
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 243, 232, ${f.a})`;
        ctx.fill();
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  el.dateLine.textContent = CFG.date;
  el.heading.textContent = CFG.heading;
  renderTabs();
  renderTicket();
  initSnow();
})();

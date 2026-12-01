(() => {
  "use strict";

  const DATA = window.CCNA_DATA || [];
  const SESSION_SIZE = 11; // preguntas aproximadas por sesión
  const STORE_KEY = "ccna-itn-progress-v1";

  // ---------- Construcción de sesiones ----------
  const SESSIONS = [];
  for (const mod of DATA) {
    const qs = mod.questions;
    const k = Math.max(1, Math.ceil(qs.length / SESSION_SIZE));
    const base = Math.floor(qs.length / k);
    const extra = qs.length % k;
    let start = 0;
    for (let i = 0; i < k; i++) {
      const size = base + (i < extra ? 1 : 0);
      SESSIONS.push({
        id: `m${mod.id}s${i + 1}`,
        module: mod,
        index: i + 1,
        count: k,
        questions: qs.slice(start, start + size),
      });
      start += size;
    }
  }
  const sessionById = (id) => SESSIONS.find((s) => s.id === id);

  // ---------- Progreso (localStorage, tolerante a fallos) ----------
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const p = raw ? JSON.parse(raw) : null;
      return p && p.sessions ? p : { sessions: {} };
    } catch (e) {
      return { sessions: {} };
    }
  }
  let progress = loadProgress();
  function saveProgress() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(progress)); } catch (e) { /* sin almacenamiento */ }
  }
  function sp(id) {
    if (!progress.sessions[id]) progress.sessions[id] = { done: false, best: 0, attempts: 0 };
    return progress.sessions[id];
  }

  // ---------- Utilidades ----------
  const $app = document.getElementById("app");
  const $topRight = document.getElementById("topbarRight");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LETTERS = "ABCDEFGH";
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

  // ---------- Estado de juego ----------
  let play = null;
  /*
    play = {
      session, order: [q...], idx, attempt, phase: 'answer'|'feedback'|'done',
      cur: { q, opts: [{k,t}], selected: Set<k>, match: {k: itemIndex} },
      result: { ok }
    }
  */

  function prepare(q) {
    return { q, opts: shuffle(q.options), selected: new Set(), match: {} };
  }

  function startSession(id) {
    const session = sessionById(id);
    if (!session) return renderHome();
    const s = sp(id);
    s.attempts += 1;
    saveProgress();
    play = {
      session,
      order: shuffle(session.questions),
      idx: 0,
      attempt: s.attempts,
      fails: 0,
      phase: "answer",
      cur: null,
      result: null,
    };
    play.cur = prepare(play.order[0]);
    renderQuiz();
    window.scrollTo({ top: 0 });
  }

  function restartSession() {
    const s = sp(play.session.id);
    s.attempts += 1;
    saveProgress();
    play.order = shuffle(play.session.questions);
    play.idx = 0;
    play.attempt = s.attempts;
    play.phase = "answer";
    play.result = null;
    play.cur = prepare(play.order[0]);
    renderQuiz();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function canCheck() {
    const { q, selected, match } = play.cur;
    if (q.type === "match") return q.options.every((o) => match[o.k] !== undefined);
    return selected.size > 0;
  }

  function isCorrect() {
    const { q, selected, match } = play.cur;
    if (q.type === "match") return q.options.every((o) => match[o.k] === q.map[o.k]);
    return sameSet(selected, new Set(q.answer));
  }

  function check() {
    if (play.phase !== "answer" || !canCheck()) return;
    const ok = isCorrect();
    play.phase = "feedback";
    play.result = { ok };
    const s = sp(play.session.id);
    if (ok) {
      s.best = Math.max(s.best, play.idx + 1);
    } else {
      play.fails += 1;
    }
    saveProgress();
    renderQuiz();
    const fb = document.getElementById("feedback");
    if (fb) fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (!ok) {
      const card = document.querySelector(".card");
      card && card.classList.add("shake");
    }
  }

  function next() {
    if (play.phase !== "feedback") return;
    if (!play.result.ok) return restartSession();
    play.idx += 1;
    if (play.idx >= play.order.length) {
      const s = sp(play.session.id);
      const firstTime = !s.done;
      s.done = true;
      s.best = play.order.length;
      s.completedAt = Date.now();
      saveProgress();
      play.phase = "done";
      play.firstTime = firstTime;
      renderDone();
      window.scrollTo({ top: 0 });
      return;
    }
    play.phase = "answer";
    play.result = null;
    play.cur = prepare(play.order[play.idx]);
    renderQuiz();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goHome() {
    play = null;
    renderHome();
    window.scrollTo({ top: 0 });
  }

  // ---------- Render: inicio ----------
  function renderHome() {
    $topRight.innerHTML = "";
    const total = SESSIONS.length;
    const done = SESSIONS.filter((s) => progress.sessions[s.id]?.done).length;
    const pct = Math.round((done / total) * 100);
    const nextUp = SESSIONS.find((s) => !progress.sessions[s.id]?.done);

    let html = `
      <section class="hero">
        <h1>Practica CCNA por sesiones</h1>
        <p>250 preguntas divididas en ${total} sesiones de ~${SESSION_SIZE}. Responde todas seguidas sin fallar:
        <b>si te equivocas, vuelves a 0</b> y las preguntas se mezclan de nuevo. Cada respuesta trae su explicación.</p>
        <div class="overall">
          <span><strong>${done}/${total}</strong> sesiones completadas</span>
          <div class="bar ${done === total ? "ok" : ""}"><span style="width:${pct}%"></span></div>
          ${nextUp ? `<button class="btn primary" data-start="${nextUp.id}">${done ? "Continuar" : "Empezar"} · ${esc(shortName(nextUp))}</button>` : `<span>🎉 ¡Todo completado!</span>`}
        </div>
      </section>`;

    for (const mod of DATA) {
      const sess = SESSIONS.filter((s) => s.module === mod);
      const mDone = sess.filter((s) => progress.sessions[s.id]?.done).length;
      html += `
        <section class="module">
          <div class="module-head">
            <h2><span class="num">${String(mod.id).padStart(2, "0")}</span>${esc(mod.title)}</h2>
            <span class="meta">${mod.questions.length} preguntas · ${mDone}/${sess.length}</span>
          </div>
          <div class="sessions">
            ${sess.map((s) => {
              const st = progress.sessions[s.id];
              const sub = st?.done
                ? `Completada${st.attempts > 1 ? ` · ${st.attempts} intentos` : " a la primera"}`
                : st?.attempts
                  ? `Mejor racha ${st.best}/${s.questions.length}`
                  : `${s.questions.length} preguntas`;
              return `<button class="session-btn ${st?.done ? "done" : ""}" data-start="${s.id}">
                <div class="s-title"><span>Sesión ${s.index}</span></div>
                <div class="s-sub">${sub}</div>
              </button>`;
            }).join("")}
          </div>
        </section>`;
    }
    html += `<div class="home-actions"><button class="btn small ghost" id="resetAll">Borrar progreso</button></div>`;
    $app.innerHTML = html;

    $app.querySelectorAll("[data-start]").forEach((b) => b.addEventListener("click", () => startSession(b.dataset.start)));
    document.getElementById("resetAll").addEventListener("click", () => {
      if (confirm("¿Borrar todo el progreso guardado en este navegador?")) {
        progress = { sessions: {} };
        saveProgress();
        renderHome();
      }
    });
  }

  function shortName(s) {
    return `Módulo ${s.module.id} · Sesión ${s.index}`;
  }

  // ---------- Render: pregunta ----------
  function renderQuiz() {
    const { session, order, idx, cur, phase, result } = play;
    const q = cur.q;
    const total = order.length;

    $topRight.innerHTML = `<button class="btn small ghost" id="exitBtn">Salir</button>`;
    document.getElementById("exitBtn").addEventListener("click", () => {
      if (play.idx > 0 && !confirm("¿Salir de la sesión? Perderás la racha actual.")) return;
      goHome();
    });

    const dots = order.map((_, i) => {
      let c = "";
      if (i < idx) c = "done";
      else if (i === idx) c = phase === "feedback" ? (result.ok ? "done" : "fail") : "now";
      return `<span class="dot ${c}"></span>`;
    }).join("");

    const reveal = phase === "feedback";
    let body = "";
    const need = q.type === "multi" ? (q.stem.match(/Elige (\d+)/) || [])[1] : null;
    const stem = q.stem.replace(/\s*\((Elige \d+ opciones|Selecciona todas las que correspondan)\.\)\s*$/, "");
    const hint = q.type === "single" ? "Una respuesta"
      : q.type === "multi" ? (need ? `Elige ${need}` : "Marca todas las que correspondan")
      : "Asigna cada opción a su número";

    if (q.type === "match") {
      body += `<div class="legend">${q.items.map((it, i) => `<div class="legend-item"><span class="n">${i + 1}</span><span>${esc(it)}</span></div>`).join("")}</div>`;
      body += cur.opts.map((o) => {
        const chosen = cur.match[o.k];
        const right = q.map[o.k];
        const cls = reveal ? (chosen === right ? "correct" : "wrong") : "";
        return `<div class="match-row ${cls}">
          <div class="txt">${esc(o.t)}</div>
          <div class="seg" role="group" aria-label="Asignar a">
            ${q.items.map((_, i) => `<button type="button" data-mk="${o.k}" data-mi="${i}" class="${chosen === i ? "on" : ""} ${reveal && right === i && chosen !== i ? "right" : ""}" ${reveal ? "disabled" : ""} aria-pressed="${chosen === i}">${i + 1}</button>`).join("")}
          </div>
        </div>`;
      }).join("");
      if (reveal && !result.ok) body += `<div class="match-note">El número con contorno verde es el correcto.</div>`;
    } else {
      const ans = new Set(q.answer);
      body += `<div class="options">${cur.opts.map((o, i) => {
        const sel = cur.selected.has(o.k);
        let cls = sel ? "selected" : "";
        if (reveal) {
          if (ans.has(o.k) && sel) cls = "correct";
          else if (ans.has(o.k) && !sel) cls = "correct missed";
          else if (sel) cls = "wrong";
          else cls = "";
        }
        return `<button type="button" class="opt ${cls}" data-ok="${o.k}" ${reveal ? "disabled" : ""} aria-pressed="${sel}">
          <span class="key">${LETTERS[i]}</span><span class="txt">${esc(o.t)}</span></button>`;
      }).join("")}</div>`;
    }

    let feedback = "";
    if (reveal) {
      const correctList = q.type === "match"
        ? q.items.map((it, i) => {
            const opts = q.options.filter((o) => q.map[o.k] === i).map((o) => esc(o.t)).join(" · ");
            return `<li><b>${i + 1}. ${esc(it)}</b> → ${opts}</li>`;
          }).join("")
        : q.options.filter((o) => q.answer.includes(o.k)).map((o) => `<li>${esc(o.t)}</li>`).join("");
      feedback = `
        <div class="feedback ${result.ok ? "ok" : "bad"}" id="feedback">
          <h3>${result.ok ? "✔ ¡Correcto!" : "✘ Incorrecto — vuelves a 0"}</h3>
          ${result.ok ? "" : `<p>Llevabas ${idx} de ${total}. Lee bien la explicación y vuelve a intentarlo (las preguntas se mezclan).</p>`}
          <div class="label">Respuesta correcta</div>
          <ul class="answer-list">${correctList}</ul>
          <div class="label">Explicación</div>
          <p>${esc(q.explanation)}</p>
          ${q.why ? `<div class="label">Por qué</div><p>${esc(q.why)}</p>` : ""}
        </div>`;
    }

    const actionBtn = reveal
      ? (result.ok
          ? `<button class="btn primary" id="nextBtn">${idx + 1 >= total ? "Terminar sesión" : "Siguiente"} →</button>`
          : `<button class="btn danger" id="nextBtn">↺ Reiniciar sesión</button>`)
      : `<button class="btn primary" id="checkBtn" ${canCheck() ? "" : "disabled"}>Comprobar</button>`;

    $app.innerHTML = `
      <div class="q-top">
        <div class="q-crumb"><b>Módulo ${session.module.id}</b> · ${esc(session.module.title)} · Sesión ${session.index}/${session.count}</div>
        <div class="q-crumb">Intento #${play.attempt}</div>
      </div>
      <div class="dots" aria-label="Progreso de la sesión">${dots}</div>
      <article class="card">
        <div class="q-num">Pregunta ${idx + 1} de ${total} · Nº ${q.n} del cuestionario</div>
        <h2 class="q-stem">${esc(stem)}</h2>
        <span class="q-hint">${hint}</span>
        ${q.context ? `<div class="q-context"><b>Ilustración:</b> ${esc(q.context)}</div>` : ""}
        ${body}
        ${feedback}
        <div class="actions">
          <span class="left">${reveal ? "" : `Racha actual: ${idx}/${total}`}</span>
          ${actionBtn}
        </div>
      </article>`;

    // Eventos
    $app.querySelectorAll("[data-ok]").forEach((b) => b.addEventListener("click", () => toggleOpt(b.dataset.ok)));
    $app.querySelectorAll("[data-mk]").forEach((b) => b.addEventListener("click", () => {
      play.cur.match[b.dataset.mk] = Number(b.dataset.mi);
      renderQuiz();
    }));
    const cb = document.getElementById("checkBtn");
    cb && cb.addEventListener("click", check);
    const nb = document.getElementById("nextBtn");
    nb && nb.addEventListener("click", next);
    nb && nb.focus({ preventScroll: true });
  }

  function toggleOpt(k) {
    if (play.phase !== "answer") return;
    const { q, selected } = play.cur;
    if (q.type === "single") {
      selected.clear();
      selected.add(k);
    } else if (selected.has(k)) {
      selected.delete(k);
    } else {
      selected.add(k);
    }
    renderQuiz();
  }

  // ---------- Render: sesión completada ----------
  function renderDone() {
    const { session, attempt } = play;
    const s = sp(session.id);
    const idx = SESSIONS.indexOf(session);
    const nextS = SESSIONS.slice(idx + 1).find((x) => !progress.sessions[x.id]?.done) || SESSIONS[idx + 1];
    const doneCount = SESSIONS.filter((x) => progress.sessions[x.id]?.done).length;
    $topRight.innerHTML = "";
    $app.innerHTML = `
      <article class="card done-card">
        <div class="big">🏆</div>
        <h2>¡Sesión completada!</h2>
        <p>Módulo ${session.module.id} · ${esc(session.module.title)} · Sesión ${session.index}</p>
        <div class="stats">
          <div class="stat"><b>${session.questions.length}/${session.questions.length}</b><span>seguidas sin fallar</span></div>
          <div class="stat"><b>${s.attempts}</b><span>${s.attempts === 1 ? "intento" : "intentos en total"}</span></div>
          <div class="stat"><b>${doneCount}/${SESSIONS.length}</b><span>sesiones listas</span></div>
        </div>
        <div class="row">
          <button class="btn" id="homeBack">Volver al inicio</button>
          <button class="btn ghost" id="again">Repetir esta sesión</button>
          ${nextS ? `<button class="btn primary" id="nextSession">Siguiente: ${esc(shortName(nextS))} →</button>` : ""}
        </div>
      </article>`;
    document.getElementById("homeBack").addEventListener("click", goHome);
    document.getElementById("again").addEventListener("click", () => startSession(session.id));
    const ns = document.getElementById("nextSession");
    if (ns) {
      ns.addEventListener("click", () => startSession(nextS.id));
      ns.focus({ preventScroll: true });
    }
    play.nextId = nextS ? nextS.id : null;
  }

  // ---------- Teclado ----------
  document.addEventListener("keydown", (e) => {
    if (!play || e.metaKey || e.ctrlKey || e.altKey) return;
    if (play.phase === "answer" && play.cur.q.type !== "match") {
      const n = parseInt(e.key, 10);
      const letter = LETTERS.indexOf(e.key.toUpperCase());
      const i = !isNaN(n) ? n - 1 : letter;
      if (i >= 0 && i < play.cur.opts.length) {
        e.preventDefault();
        toggleOpt(play.cur.opts[i].k);
        return;
      }
    }
    if (e.key === "Enter") {
      if (document.activeElement && document.activeElement.tagName === "BUTTON" && play.phase !== "answer") return; // el botón enfocado ya maneja Enter
      e.preventDefault();
      if (play.phase === "answer") check();
      else if (play.phase === "feedback") next();
    }
  });

  document.getElementById("homeBtn").addEventListener("click", () => {
    if (play && play.phase !== "done" && play.idx > 0 && !confirm("¿Salir de la sesión? Perderás la racha actual.")) return;
    goHome();
  });

  renderHome();
})();

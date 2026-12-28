"use strict";
const TIPOS = { cima: { TS: "Camiseta", CS: "Camisa social", CA: "Camisa casual", PL: "Polo", BL: "Blusa", ML: "Moletom", SU: "Suéter", JQ: "Jaqueta" },
  baixo: { CJ: "Calça jeans", CL: "Calça social", CG: "Calça cargo", CC: "Calça casual", BM: "Bermuda", SH: "Short", SA: "Saia" } };
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const hoje = () => new Date().toLocaleDateString("sv");           // AAAA-MM-DD no horário local

/* dados: tudo no IndexedDB do aparelho */
let pecas = [], usos = {}, notas = {}, banco;
const travado = { cima: false, baixo: false };
const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
async function abrir() {
  const r = indexedDB.open("cabide", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  banco = await pedido(r);
  const ler = k => pedido(banco.transaction("kv").objectStore("kv").get(k));
  pecas = (await ler("pecas")) || []; usos = (await ler("usos")) || {}; notas = (await ler("notas")) || {};
  if (!(await ler("semeado"))) {                                // coloca as peças de teste uma única vez, sem repetir códigos
    for (const x of EXEMPLOS) pecas.push({ ...x, codigo: proximoCodigo(x.codigo.split("-")[0]) });
    const t = banco.transaction("kv", "readwrite"); t.objectStore("kv").put(true, "semeado"); gravar();
  }
}
function gravar() {
  const t = banco.transaction("kv", "readwrite"), s = t.objectStore("kv");
  s.put(pecas, "pecas"); s.put(usos, "usos"); s.put(notas, "notas");
  t.onabort = () => avisar("Não foi possível salvar. Verifique o espaço do aparelho.");
}

let timer;
function avisar(m) { const a = $("#aviso"); a.textContent = m; a.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => a.classList.remove("on"), 2600); }

const daParte = p => pecas.filter(x => x.parte === p);
/* cabideiros giratórios: cada peça ocupa um ponto de um círculo visto de frente e um pouco de cima */
const giro = { cima: { pos: 0, anim: 0 }, baixo: { pos: 0, anim: 0 } };
const resto = (a, n) => ((a % n) + n) % n;
const CABIDES = {
  cima: '<svg viewBox="0 0 150 52"><path d="M75 26v-6c10-2 9-16 0-16-6 0-9 5-8 9M75 26 34 46q-4 4 2 4h78q6 0 2-4Z"/></svg>',
  baixo: '<svg viewBox="0 0 150 52"><path d="M75 30v-10c10-2 9-16 0-16-6 0-9 5-8 9M38 40h74M38 40v12M112 40v12M75 30 48 40M75 30l27 10"/></svg>'
};
function atual(p) { const l = daParte(p); return l.length ? l[resto(Math.round(giro[p].pos), l.length)] : null; }
function posicionar(p) {
  const r = $("#" + p), l = daParte(p), n = l.length;
  if (!n || !r.clientWidth || !r.querySelector(".barra")) return;
  const R = Math.min(r.clientWidth * .37, 340), passo = 2 * Math.PI / Math.max(n, 6), barra = r.querySelector(".barra");
  barra.style.width = 2 * R + "px"; barra.style.height = "40px";
  r.querySelectorAll(".cabide").forEach((c, i) => {
    let d = resto(i - giro[p].pos, n); if (d > n / 2) d -= n;          // distância até a frente, pelo lado mais curto
    const a = d * passo, z = Math.cos(a), perto = (z + 1) / 2;
    c.style.transform = "translate3d(" + (R * Math.sin(a)) + "px," + (-34 * (1 - perto)) + "px,0) scale(" + (.48 + .52 * perto) + ") perspective(600px) rotateY(" + (-Math.sin(a) * 52) + "deg)";
    c.style.zIndex = Math.round(perto * 100);
    c.style.opacity = Math.abs(a) > Math.PI + .01 ? 0 : .18 + .82 * perto * perto;
  });
  const x = atual(p), et = r.querySelector(".etiqueta");
  if (giro[p].ultima !== x.id) { if (giro[p].ultima) clique(p === "baixo"); giro[p].ultima = x.id; ler(); }
  et.textContent = x.codigo + (x.suja ? " · suja" : "");
}
function girarAte(p, alvo, ms = 450) {
  const g = giro[p], de = g.pos, t0 = performance.now();
  cancelAnimationFrame(g.anim);
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) ms = 0;
  const quadro = t => {
    const u = ms ? Math.max(0, Math.min(1, (t - t0) / ms)) : 1;
    g.pos = de + (alvo - de) * (1 - Math.pow(1 - u, 3)); posicionar(p);
    if (u < 1) g.anim = requestAnimationFrame(quadro);
  };
  if (ms) g.anim = requestAnimationFrame(quadro); else quadro(t0);
}
function irPara(p, id, suave, voltas = 0) {
  const l = daParte(p), i = l.findIndex(x => x.id === id), n = l.length;
  if (i < 0) return;
  let d = resto(i - giro[p].pos, n); if (d > n / 2) d -= n;
  if (voltas) d = resto(i - giro[p].pos, n) + voltas * n;
  girarAte(p, Math.round(giro[p].pos + d), suave ? (voltas ? (p === "cima" ? 1500 : 2100) : 450) : 0);
}
for (const p of ["cima", "baixo"]) {
  const r = $("#" + p), g = giro[p];
  let a = null;
  r.addEventListener("pointerdown", e => {
    cancelAnimationFrame(g.anim);
    a = { x: e.clientX, pos: g.pos, ux: e.clientX, ut: e.timeStamp, v: 0, moveu: false, alvo: e.target.closest(".cabide") };
    r.setPointerCapture(e.pointerId);
  });
  r.addEventListener("pointermove", e => {
    if (!a || daParte(p).length < 2) return;
    const dx = e.clientX - a.x; if (Math.abs(dx) > 6) a.moveu = true;
    if (!a.moveu) return;
    if (e.timeStamp > a.ut) a.v = (a.ux - e.clientX) / 110 / (e.timeStamp - a.ut);
    a.ux = e.clientX; a.ut = e.timeStamp; g.pos = a.pos - dx / 110; posicionar(p);
  });
  const soltar = e => {
    if (!a) return; const d = a; a = null;
    if (!d.moveu && d.alvo && e.type === "pointerup") return irPara(p, d.alvo.dataset.id, true);
    const impulso = e.timeStamp - d.ut < 90 ? Math.max(-4, Math.min(4, d.v * 220)) : 0;
    girarAte(p, Math.round(g.pos + impulso), 450 + Math.abs(impulso) * 180);
  };
  r.addEventListener("pointerup", soltar); r.addEventListener("pointercancel", soltar);
  r.addEventListener("keydown", e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); girarAte(p, Math.round(g.pos) + (e.key === "ArrowRight" ? 1 : -1)); } });
}
new ResizeObserver(() => { posicionar("cima"); posicionar("baixo"); }).observe($("#look"));
function proximoCodigo(sigla) { let n = 1; while (pecas.some(x => x.codigo === sigla + "-" + String(n).padStart(2, "0"))) n++; return sigla + "-" + String(n).padStart(2, "0"); }

function desenhar() {
  for (const p of ["cima", "baixo"]) {
    const r = $("#" + p), l = daParte(p);
    cancelAnimationFrame(giro[p].anim); giro[p].pos = l.length ? resto(Math.round(giro[p].pos), l.length) : 0;
    if (l.length) {
      r.replaceChildren(el("div", { className: "barra" }), ...l.map(x => {
        const c = el("div", { className: "cabide" + (x.suja ? " suja" : "") }); c.dataset.id = x.id; c.innerHTML = CABIDES[p];
        c.append(el("img", { src: x.foto, alt: x.nome, draggable: false })); return c;
      }), el("span", { className: "etiqueta" }));
      posicionar(p);
    } else r.replaceChildren(el("p", { textContent: "Adicione na aba Peças" }));
  }
  $("#surpresa").disabled = $("#usar").disabled = !daParte("cima").length || !daParte("baixo").length;
  const limpas = p => daParte(p).filter(x => !x.suja).length;
  $("#resumo").textContent = daParte("cima").length + " de cima × " + daParte("baixo").length + " de baixo · " + limpas("cima") * limpas("baixo") + " looks limpos";

  const q = $("#busca").value.trim().toLowerCase();
  const vistas = pecas.filter(x => (filtro === "todas" || (filtro === "sujas" ? x.suja : x.parte === filtro)) && (x.nome + " " + x.codigo).toLowerCase().includes(q));
  $("#lista").replaceChildren(...vistas.map(x => el("li", { className: x.suja ? "suja" : "" },
    el("div", { className: "quadro" }, el("img", { src: x.foto, alt: "" }), ...(x.suja ? [el("em", { textContent: "SUJA" })] : [])),
    el("strong", { textContent: x.codigo }), el("span", { textContent: x.nome }),
    el("div", { className: "bts" },
      el("button", { textContent: x.suja ? "Lavada" : "Sujou", onclick: () => { x.suja = !x.suja; gravar(); desenhar(); } }),
      el("button", { textContent: "Excluir", onclick: () => { if (!confirm("Excluir " + x.codigo + "?")) return; pecas = pecas.filter(y => y !== x); gravar(); desenhar(); } })))));
  [...$("#lista").children].forEach((li, i) => li.dataset.id = vistas[i].id);
  $("#tiraTeste").hidden = !pecas.some(x => x.teste);

}

let filtro = "todas";
for (const [v, nome] of [["todas", "Todas"], ["cima", "Parte de cima"], ["baixo", "Parte de baixo"], ["sujas", "Sujas"]])
  $("#filtros").append(el("button", { textContent: nome, ariaPressed: String(v === filtro), onclick: e => { filtro = v; for (const b of $("#filtros").children) b.setAttribute("aria-pressed", b === e.target); desenhar(); } }));
$("#busca").oninput = () => desenhar();
$("#tiraTeste").onclick = () => { pecas = pecas.filter(x => !x.teste); gravar(); desenhar(); avisar("Peças de teste removidas"); };

/* apaga o fundo liso: parte das bordas e avança enquanto a cor for parecida com a das bordas */
function recortar(g, w, h, tolerancia = 42) {
  const img = g.getImageData(0, 0, w, h), d = img.data, borda = [];
  for (let x = 0; x < w; x++) borda.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) borda.push(y * w, y * w + w - 1);
  const cor = [0, 1, 2].map(c => borda.map(i => d[i * 4 + c]).sort((a, b) => a - b)[borda.length >> 1]);
  const igual = i => Math.hypot(d[i * 4] - cor[0], d[i * 4 + 1] - cor[1], d[i * 4 + 2] - cor[2]) < tolerancia;
  if (borda.filter(igual).length < borda.length * .6) return false;   // fundo irregular: fica a foto inteira
  const visto = new Uint8Array(w * h), fila = borda.filter(igual);
  fila.forEach(i => visto[i] = 1);
  while (fila.length) {
    const i = fila.pop(), x = i % w; d[i * 4 + 3] = 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
      if (j >= 0 && j < w * h && !visto[j] && igual(j)) { visto[j] = 1; fila.push(j); }
  }
  /* fica só a maior parte contínua: some com sobras soltas do fundo */
  const rot = new Int32Array(w * h), tam = [0]; let maior = 0;
  for (let i = 0; i < w * h; i++) {
    if (!d[i * 4 + 3] || rot[i]) continue;
    const id = tam.length, pilha = [i]; rot[i] = id; let n = 0;
    while (pilha.length) {
      const k = pilha.pop(), x = k % w; n++;
      for (const j of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w])
        if (j >= 0 && j < w * h && d[j * 4 + 3] && !rot[j]) { rot[j] = id; pilha.push(j); }
    }
    tam.push(n); if (n > tam[maior] || !maior) maior = id;
  }
  for (let i = 0; i < w * h; i++) if (rot[i] && rot[i] !== maior) d[i * 4 + 3] = 0;
  let sobra = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) sobra++;
  if (sobra < w * h * .05) return false;
  g.putImageData(img, 0, 0); return true;
}

/* foto: reduz: reduz e grava como texto, o que também facilita a cópia de segurança */
function reduzir(arquivo, cortar, tolerancia) {
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(arquivo), img = new Image();
    img.onload = () => {
      const f = Math.min(1, 700 / Math.max(img.width, img.height)), c = el("canvas", { width: Math.round(img.width * f), height: Math.round(img.height * f) }), g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const cortou = cortar && recortar(g, c.width, c.height, tolerancia);
      ok(cortou || /png|webp|gif/.test(arquivo.type) ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error("foto")); };
    img.src = url;
  });
}

for (const [parte, tipos] of Object.entries(TIPOS))
  $("#tipo").append(el("optgroup", { label: parte === "cima" ? "Parte de cima" : "Parte de baixo" }, ...Object.entries(tipos).map(([s, n]) => el("option", { value: parte + ":" + s, textContent: n + " (" + s + ")" }))));

let fila = [], fotoPronta = null, codigoDigitado = false, pedidoFoto = 0;
const sugerir = () => { if (!codigoDigitado) $("#codigo").value = proximoCodigo($("#tipo").value.split(":")[1]); };

/* editor da foto: original guarda a foto inteira, mascara guarda o que fica visível */
const ED = { original: null, mascara: null, modo: "enquadrar", hist: [], toque: null, ret: null };
const editor = $("#editor"), ctxEd = editor.getContext("2d");
function pintarEditor() {
  const w = editor.width, h = editor.height, tmp = el("canvas", { width: w, height: h }), t = tmp.getContext("2d");
  t.drawImage(ED.original, 0, 0); t.globalCompositeOperation = "destination-in"; t.drawImage(ED.mascara, 0, 0);
  ctxEd.clearRect(0, 0, w, h);
  if (ED.modo === "restaurar") { ctxEd.globalAlpha = .25; ctxEd.drawImage(ED.original, 0, 0); ctxEd.globalAlpha = 1; }
  ctxEd.drawImage(tmp, 0, 0);
  if (ED.ret) { const r = ED.ret; ctxEd.save(); ctxEd.fillStyle = "rgba(16,17,19,.45)"; ctxEd.beginPath(); ctxEd.rect(0, 0, w, h); ctxEd.rect(r.x, r.y, r.w, r.h); ctxEd.fill("evenodd");
    ctxEd.strokeStyle = "#d3261d"; ctxEd.lineWidth = Math.max(2, w / 200); ctxEd.strokeRect(r.x, r.y, r.w, r.h); ctxEd.restore(); }
}
function guardarPasso() { const c = el("canvas", { width: editor.width, height: editor.height }); c.getContext("2d").drawImage(ED.mascara, 0, 0); ED.hist.push(c); if (ED.hist.length > 20) ED.hist.shift(); }
function exportar() {
  const w = editor.width, h = editor.height, c = el("canvas", { width: w, height: h }), g = c.getContext("2d");
  g.drawImage(ED.original, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(ED.mascara, 0, 0);
  const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const f = el("canvas", { width: x1 - x0 + 1, height: y1 - y0 + 1 }); f.getContext("2d").drawImage(c, -x0, -y0);
  return f.toDataURL("image/png");
}
function pontoNo(e) { const r = editor.getBoundingClientRect(); return { x: (e.clientX - r.left) * editor.width / r.width, y: (e.clientY - r.top) * editor.height / r.height }; }
function pincel(p) {
  const g = ED.mascara.getContext("2d"), raio = +$("#pincel").value * editor.width / editor.getBoundingClientRect().width / 2;
  g.globalCompositeOperation = ED.modo === "apagar" ? "destination-out" : "source-over"; g.fillStyle = "#000"; g.strokeStyle = "#000";
  g.lineWidth = raio * 2; g.lineCap = "round";
  g.beginPath(); g.moveTo(ED.toque.x, ED.toque.y); g.lineTo(p.x, p.y); g.stroke();
  ED.toque = p; pintarEditor();
}
editor.addEventListener("pointerdown", e => {
  if (!ED.original) return; e.preventDefault(); editor.setPointerCapture(e.pointerId);
  const p = pontoNo(e); guardarPasso(); ED.toque = p;
  if (ED.modo === "enquadrar") ED.ret = { x0: p.x, y0: p.y, x: p.x, y: p.y, w: 0, h: 0 }; else pincel(p);
});
editor.addEventListener("pointermove", e => {
  if (!ED.toque) return; const p = pontoNo(e);
  if (ED.modo === "enquadrar") { const r = ED.ret; r.x = Math.min(r.x0, p.x); r.y = Math.min(r.y0, p.y); r.w = Math.abs(p.x - r.x0); r.h = Math.abs(p.y - r.y0); pintarEditor(); }
  else pincel(p);
});
const soltarEditor = () => {
  if (!ED.toque) return; ED.toque = null;
  if (ED.modo === "enquadrar" && ED.ret) {
    const r = ED.ret; ED.ret = null;
    if (r.w > 10 && r.h > 10) { const g = ED.mascara.getContext("2d"), m = el("canvas", { width: editor.width, height: editor.height }), mg = m.getContext("2d");
      mg.drawImage(ED.mascara, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, editor.width, editor.height); g.drawImage(m, 0, 0); }
    else ED.hist.pop();
  }
  pintarEditor(); fotoPronta = true;
};
editor.addEventListener("pointerup", soltarEditor); editor.addEventListener("pointercancel", soltarEditor);
document.querySelectorAll("#ferramentasFoto [data-modo]").forEach(b => b.onclick = () => {
  ED.modo = b.dataset.modo; document.querySelectorAll("#ferramentasFoto [data-modo]").forEach(o => o.setAttribute("aria-pressed", o === b)); pintarEditor();
});
$("#desfazer").onclick = () => { const c = ED.hist.pop(); if (!c) return; const g = ED.mascara.getContext("2d"); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, editor.width, editor.height); g.drawImage(c, 0, 0); pintarEditor(); };

function carregarImagem(src) { return new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; }); }
async function previa() {
  const n = ++pedidoFoto; fotoPronta = null;
  $("#previa").hidden = !fila.length;
  if (!fila.length) return;
  try {
    const arq = fila[0], url = URL.createObjectURL(arq), img = await carregarImagem(url); URL.revokeObjectURL(url);
    if (n !== pedidoFoto) return;
    const f = Math.min(1, 900 / Math.max(img.width, img.height)), w = Math.round(img.width * f), h = Math.round(img.height * f);
    const orig = el("canvas", { width: w, height: h }); orig.getContext("2d").drawImage(img, 0, 0, w, h);
    const corte = el("canvas", { width: w, height: h }), g = corte.getContext("2d", { willReadFrequently: true }); g.drawImage(orig, 0, 0);
    if (!($("#recorte").checked && recortar(g, w, h, +$("#tolerancia").value))) { g.fillStyle = "#000"; g.globalCompositeOperation = "source-in"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    ED.original = orig; ED.mascara = corte; ED.hist = []; editor.width = w; editor.height = h;
    pintarEditor(); fotoPronta = true;
    $("#fila").textContent = fila.length > 1 ? fila.length - 1 + " foto(s) na fila" : ""; sugerir();
  } catch (e) { if (n !== pedidoFoto) return; avisar("Não foi possível ler essa foto."); fila.shift(); previa(); }
}
$("#foto").onchange = e => { fila = [...e.target.files]; codigoDigitado = false; previa(); };
$("#recorte").onchange = $("#tolerancia").onchange = previa;
$("#tipo").onchange = sugerir;
$("#codigo").oninput = () => codigoDigitado = !!$("#codigo").value;
$("#nova").onsubmit = e => {
  e.preventDefault();
  if (!fotoPronta) return avisar("Aguarde a prévia da foto.");
  const [parte, sigla] = $("#tipo").value.split(":");
  const x = { id: Date.now().toString(36), parte, codigo: $("#codigo").value.trim().toUpperCase() || proximoCodigo(sigla), nome: $("#nome").value.trim() || TIPOS[parte][sigla], foto: exportar(), suja: false };
  if (!x.foto) return avisar("A peça ficou vazia. Use Desfazer ou Restaurar.");
  pecas.push(x); gravar(); desenhar(); avisar(x.codigo + " adicionada");
  fila.shift(); $("#nome").value = ""; codigoDigitado = false; $("#codigo").value = "";
  if (!fila.length) $("#foto").value = "";
  previa();
};

$("#surpresa").onclick = () => {
  for (const p of ["cima", "baixo"]) {
    if (travado[p]) continue;
    const agora = atual(p), limpas = daParte(p).filter(x => !x.suja), outras = limpas.filter(x => x !== agora), l = outras.length ? outras : limpas;
    if (!l.length) { avisar("Não há parte de " + p + " limpa."); continue; }
    irPara(p, l[Math.floor(Math.random() * l.length)].id, true, 2);
  }
};
$("#usar").onclick = () => { usos[hoje()] = [atual("cima").id, atual("baixo").id]; gravar(); desenhar(); avisar("Look de hoje registrado"); abrirPalco(); };
document.querySelectorAll(".travar").forEach(b => b.onclick = () => {
  const p = b.dataset.t; travado[p] = !travado[p];
  b.setAttribute("aria-pressed", travado[p]); b.textContent = travado[p] ? "Travada" : "Travar";
});
document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  for (const s of ["look", "pecas", "hist"]) $("#" + s).hidden = s !== b.dataset.s;
  document.querySelectorAll("nav button").forEach(o => o === b ? o.setAttribute("aria-current", "page") : o.removeAttribute("aria-current"));
  if (b.dataset.s === "look") desenhar();
});

$("#salvar").onclick = async () => {
  const arq = new File([JSON.stringify({ pecas, usos, notas })], "cabide-copia-" + hoje() + ".json", { type: "application/json" });
  if (navigator.canShare?.({ files: [arq] })) { try { await navigator.share({ files: [arq] }); } catch (e) { } return; }
  const a = el("a", { href: URL.createObjectURL(arq), download: arq.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("#restaurar").onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    const ok = Array.isArray(d.pecas) && d.pecas.every(x => TIPOS[x.parte] && typeof x.id === "string" && /^data:image\//.test(x.foto));
    if (!ok || typeof d.usos !== "object") throw 0;
    if (confirm("Substituir os dados atuais pela cópia?")) { pecas = d.pecas; usos = d.usos || {}; notas = d.notas || {}; gravar(); desenhar(); avisar("Cópia restaurada"); }
  } catch (err) { avisar("Arquivo de cópia inválido."); }
  e.target.value = "";
};

/* ---------- som: um clique a cada peça que passa na frente ---------- */
let audio = null, ligado = true, ultimoClique = 0;
try { ligado = localStorage.getItem("cabide-som") !== "nao"; } catch (e) { }
function clique(grave) {
  if (!ligado) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== "running") { audio.resume(); return; }
    const t = audio.currentTime; if (t - ultimoClique < .03) return; ultimoClique = t;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "triangle"; o.frequency.value = grave ? 700 : 1100;
    g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.001, t + .04);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + .05);
  } catch (e) { }
}
addEventListener("pointerdown", () => { if (ligado) try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { } }, { once: true });
function mostraSom() { $("#som").textContent = ligado ? "Som ligado" : "Som desligado"; $("#som").setAttribute("aria-pressed", ligado); }
$("#som").onclick = () => { ligado = !ligado; try { localStorage.setItem("cabide-som", ligado ? "sim" : "nao"); } catch (e) { } mostraSom(); clique(); };
mostraSom();

/* ---------- cor média de cada peça, para a leitura do look e o mapa ---------- */
const cores = new Map();
function corDe(x) {
  if (!cores.has(x.foto)) {
    cores.set(x.foto, [160, 160, 160]);
    const img = new Image();
    img.onload = () => {
      const c = el("canvas", { width: 40, height: 40 }), g = c.getContext("2d"); g.drawImage(img, 0, 0, 40, 40);
      const d = g.getImageData(0, 0, 40, 40).data; let r = 0, v = 0, a = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; v += d[i + 1]; a += d[i + 2]; n++; }
      if (n) { cores.set(x.foto, [r / n, v / n, a / n].map(Math.round)); ler(); mapa(); }
    };
    img.src = x.foto;
  }
  return cores.get(x.foto);
}
const luz = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
const vivo = c => Math.max(...c) - Math.min(...c);
function descrever(a, b) {
  const la = luz(corDe(a)), lb = luz(corDe(b)), d = la - lb;
  let t = la < 80 && lb < 80 ? "Tudo escuro" : d > 60 ? "Claro sobre escuro" : d < -60 ? "Escuro sobre claro" : Math.abs(d) < 22 ? "Tom sobre tom" : "Pouco contraste";
  if (Math.max(vivo(corDe(a)), vivo(corDe(b))) > 110) t += " · cor em destaque";
  return t;
}
function ler() {
  const a = atual("cima"), b = atual("baixo");
  mostrarNota();
  $("#codigos").textContent = (a ? a.codigo : "—") + " × " + (b ? b.codigo : "—");
  for (const [p, x] of [["cima", a], ["baixo", b]]) $("#nome-" + p).replaceChildren(...(x ? [el("b", { textContent: x.codigo }), " " + x.nome] : ["Sem peça"]));
  $("#leitura").textContent = a && b ? descrever(a, b) + (usos[hoje()]?.join() === a.id + "," + b.id ? " · usado hoje ✓" : "") : "";
  document.querySelectorAll(".sujar").forEach(bt => { const x = atual(bt.dataset.t); bt.hidden = !x; if (x) { bt.textContent = x.suja ? "Suja ✓" : "Marcar suja"; bt.toggleAttribute("data-suja", x.suja); } });
}
function trocaSujeira(x) { x.suja = !x.suja; gravar(); desenhar(); }
document.querySelectorAll(".sujar").forEach(bt => bt.onclick = () => { const x = atual(bt.dataset.t); if (x) trocaSujeira(x); });
$("#lavar").onclick = () => { const n = pecas.filter(x => x.suja).length; pecas.forEach(x => x.suja = false); gravar(); desenhar(); avisar(n + " peça(s) de volta ao sorteio"); };

/* ---------- registro: números, mapa de uso e últimos dias ---------- */
function mapa() {
  const cima = daParte("cima"), baixo = daParte("baixo"), m = $("#mapa"), dia = usos[hoje()], vezes = {}, cabides = atual("cima")?.id + "," + atual("baixo")?.id;
  for (const d in usos) vezes[usos[d].join()] = (vezes[usos[d].join()] || 0) + 1;
  m.style.gridTemplateColumns = "40px repeat(" + baixo.length + ",minmax(30px,1fr))";
  m.replaceChildren();
  if (!cima.length || !baixo.length) { $("#mapaTotal").textContent = "Cadastre uma parte de cima e uma de baixo para ver o mapa."; return; }
  let usados = 0;
  const cabeca = x => { const s = el("span", { textContent: x.codigo }), i = el("i"); i.style.background = "rgb(" + corDe(x) + ")"; s.append(i); return s; };
  m.append(el("span"), ...baixo.map(cabeca));
  for (const a of cima) m.append(el("span", { textContent: a.codigo }), ...baixo.map(b => {
    const chave = a.id + "," + b.id, rotulo = a.codigo + " + " + b.codigo + (vezes[chave] ? " · usado " + vezes[chave] + "×" : "");
    if (vezes[chave]) usados++;
    const bt = el("button", { title: rotulo, ariaLabel: rotulo, onclick: () => verLook(a.id, b.id),
      className: [vezes[chave] && "usado", dia?.join() === chave && "hoje", cabides === chave && "atual", (a.suja || b.suja) && "sujo"].filter(Boolean).join(" ") });
    bt.style.background = "linear-gradient(rgb(" + corDe(a) + ") 50%,rgb(" + corDe(b) + ") 50%)";
    return bt;
  }));
  $("#mapaTotal").textContent = usados + " de " + cima.length * baixo.length + " looks usados";
}
function verLook(a, b) {
  $('nav [data-s="look"]').click();
  requestAnimationFrame(() => { irPara("cima", a, true); irPara("baixo", b, true); });
}
function registro() {
  const cima = daParte("cima"), baixo = daParte("baixo"), limpos = cima.filter(x => !x.suja).length * baixo.filter(x => !x.suja).length;
  const usados = new Set(Object.values(usos).map(u => u.join()).filter(k => k.split(",").every(id => pecas.some(x => x.id === id)))).size;
  $("#numeros").replaceChildren(...[[limpos, "looks limpos"], [usados + "/" + cima.length * baixo.length, "já usados"], [pecas.filter(x => x.suja).length, "peças sujas"]]
    .map(([n, t]) => el("div", {}, el("b", { textContent: n }), t)));
  const achar = id => pecas.find(x => x.id === id);
  $("#dias").replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map(k => {
    const d = new Date(); d.setDate(d.getDate() - k);
    const chave = d.toLocaleDateString("sv"), u = usos[chave], nome = k ? d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric" }) : "Hoje";
    if (!u) return el("li", {}, el("div", { textContent: nome + " · —" }));
    return el("li", {}, ...u.map(achar).filter(Boolean).map(x => el("img", { src: x.foto, alt: x.nome })),
      el("div", { onclick: () => verLook(...u) }, el("strong", { textContent: nome }), el("br"), u.map(id => achar(id)?.codigo || "excluída").join(" + "), ...(notas[u.join()] ? [el("br"), "“" + notas[u.join()] + "”"] : [])),
      el("button", { textContent: "Tirar", onclick: () => { delete usos[chave]; gravar(); desenhar(); } }));
  }));
  const vezes = {}; Object.values(usos).flat().forEach(id => vezes[id] = (vezes[id] || 0) + 1);
  document.querySelectorAll("#lista li").forEach(li => { const x = pecas.find(y => y.id === li.dataset.id); if (x) li.querySelector("span").textContent = x.nome + " · " + (vezes[x.id] || 0) + "×"; });
  const sujas = pecas.filter(x => x.suja).length;
  $("#lavar").disabled = !sujas; $("#lavar").textContent = "Roupa lavada (" + sujas + ")";
  $("#voltaTeste").hidden = EXEMPLOS.every(x => pecas.some(y => y.id === x.id));
}
$("#voltaTeste").onclick = () => {
  for (const x of EXEMPLOS) if (!pecas.some(y => y.id === x.id)) pecas.push({ ...x, codigo: proximoCodigo(x.codigo.split("-")[0]) });
  gravar(); desenhar();
};

/* ---------- o look em 3D: camadas da própria foto empilhadas para dar espessura ---------- */
let angulo = -20, arrasto = null, noPalco = null;
const girarBoneco = () => $("#boneco").style.transform = "rotateY(" + angulo + "deg)";
function abrirPalco() {
  const a = atual("cima"), b = atual("baixo"); if (!a || !b) return;
  noPalco = [a, b];
  $("#palcoInfo").textContent = a.codigo + " + " + b.codigo + " · " + descrever(a, b);
  const camadas = [];
  for (const [x, topo, alto, z0] of [[a, 0, 50, 4], [b, 42, 58, 0]])
    for (let i = 0; i < 9; i++) {
      const img = el("img", { src: x.foto, alt: i === 8 ? x.nome : "", draggable: false });
      img.style.cssText = "top:" + topo + "%;height:" + alto + "%;transform:translateZ(" + (z0 + (i - 4) * 2) + "px);" + (i > 0 && i < 8 ? "filter:brightness(.6)" : "");
      camadas.push(img);
    }
  $("#boneco").replaceChildren(...camadas); angulo = -20; girarBoneco(); $("#palco").hidden = false;
}
$("#ver3d").onclick = abrirPalco;
$("#fechar").onclick = () => $("#palco").hidden = true;
$("#sujarDois").onclick = () => { noPalco.forEach(x => x.suja = true); gravar(); desenhar(); $("#palco").hidden = true; avisar("As duas peças foram marcadas como sujas"); };
$("#cena").onpointerdown = e => { arrasto = { x: e.clientX, a: angulo }; $("#cena").setPointerCapture(e.pointerId); };
$("#cena").onpointermove = e => { if (arrasto) { angulo = arrasto.a + (e.clientX - arrasto.x) * .7; girarBoneco(); } };
$("#cena").onpointerup = $("#cena").onpointercancel = () => arrasto = null;

addEventListener("keydown", e => {
  if (e.key === "Escape") $("#palco").hidden = true;
  if (e.key === " " && !$("#look").hidden && $("#palco").hidden && !/INPUT|BUTTON|SELECT|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); $("#surpresa").click(); }
});

/* ---------- comentário por look e compartilhamento ---------- */
const chaveAtual = () => atual("cima") && atual("baixo") ? atual("cima").id + "," + atual("baixo").id : null;
let chaveNota = null;
$("#comentar").onclick = () => {
  if (!chaveAtual()) return avisar("Cadastre as peças primeiro.");
  if ($("#look").hidden) $('nav [data-s="look"]').click();
  $("#nota").hidden = !$("#nota").hidden; ler();
  if (!$("#nota").hidden) { $("#texto").focus(); $("#nota").scrollIntoView({ block: "center" }); }
};
$("#guardar").onclick = () => {
  const t = $("#texto").value.trim();
  if (t) notas[chaveNota] = t; else delete notas[chaveNota];
  gravar(); $("#nota").hidden = true; ler(); avisar(t ? "Comentário salvo" : "Comentário apagado");
};
function mostrarNota() {
  const k = chaveAtual();
  if (k !== chaveNota) { chaveNota = k; $("#texto").value = notas[k] || ""; }
  $("#comentar").classList.toggle("tem", !!notas[k]);
}
$("#partilhar").onclick = async () => {
  const a = atual("cima"), b = atual("baixo"); if (!a || !b) return avisar("Cadastre as peças primeiro.");
  const nota = notas[chaveAtual()], texto = "Meu look no Cabide: " + a.codigo + " " + a.nome + " + " + b.codigo + " " + b.nome + (nota ? "\n" + nota : "");
  if (navigator.share) try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(texto); avisar("Look copiado. Cole onde quiser."); } catch (e) { avisar("Não foi possível compartilhar aqui."); }
};

$("#adicionar").onclick = () => { $('nav [data-s="pecas"]').click(); $("#caixa").open = true; $("#caixa").scrollIntoView(); };

/* gavetas na tela larga: o mesmo botão abre e fecha */
function gaveta(sec) { $(`nav [data-s="${$("#" + sec).hidden ? sec : "look"}"]`).click(); marcaGavetas(); }
function marcaGavetas() { $("#abreHist").setAttribute("aria-pressed", !$("#hist").hidden); $("#abrePecas").setAttribute("aria-pressed", !$("#pecas").hidden); }
$("#abreHist").onclick = () => gaveta("hist");
$("#abrePecas").onclick = () => gaveta("pecas");
document.querySelectorAll(".fecha").forEach(b => b.onclick = () => { $('nav [data-s="look"]').click(); marcaGavetas(); });
addEventListener("keydown", e => { if (e.key === "Escape" && $("#palco").hidden) { $('nav [data-s="look"]').click(); marcaGavetas(); } });
$("#adicionar").addEventListener("click", marcaGavetas);

/* o texto do botão principal diminui até caber, qualquer que seja a fonte do aparelho */
function ajustarSurpresa() {
  const b = $("#surpresa"), t = b.querySelector("span"); t.style.fontSize = "";
  let tam = parseFloat(getComputedStyle(t).fontSize);
  while (tam > 10 && t.scrollWidth > b.clientWidth - 12) { tam -= 1; t.style.fontSize = tam + "px"; }
}
new ResizeObserver(ajustarSurpresa).observe($("#surpresa"));
document.fonts?.ready.then(ajustarSurpresa);

const desenharBase = desenhar;
desenhar = () => { desenharBase(); registro(); mapa(); ler(); };

abrir().then(() => { desenhar(); navigator.storage?.persist?.(); }).catch(() => avisar("Este navegador não permite salvar dados."));
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });

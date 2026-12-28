"use strict";
/* 10 peças imaginárias, desenhadas em SVG, só para teste */
const EXEMPLOS = (() => {
  const foto = corpo => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">' + corpo + "</svg>");
  const p = (d, c, extra = "") => '<path d="' + d + '" fill="' + c + '" stroke="#0003" stroke-width="1.5" stroke-linejoin="round" ' + extra + "/>";
  const l = d => '<path d="' + d + '" fill="none" stroke="#0004" stroke-width="1.5"/>';
  const curta = "M70 35 Q100 55 130 35 L175 62 L158 98 L140 90 L140 190 L60 190 L60 90 L42 98 L25 62 Z";
  const longa = "M70 35 Q100 55 130 35 L162 50 L188 165 L164 172 L141 95 L142 190 L58 190 L59 95 L36 172 L12 165 L38 50 Z";
  const gola = "M70 35 L100 50 L84 68 Z M130 35 L100 50 L116 68 Z";
  const calca = "M60 20 L140 20 L156 205 L116 205 L100 80 L84 205 L44 205 Z";
  const cos = "M61 33 L139 33 M100 33 L100 78";
  const itens = [
    ["cima", "TS", "Camiseta branca básica", p(curta, "#fdfdfd")],
    ["cima", "TS", "Camiseta listrada marinho", p(curta, "#22385c") + '<path d="M61 100H139M61 122H139M61 144H139M61 166H139" stroke="#fff" stroke-width="7"/>'],
    ["cima", "CS", "Camisa social azul", p(longa, "#a9c4e8") + p(gola, "#c3d7f0") + l("M100 52V190") + '<path d="M100 75v0M100 100v0M100 125v0M100 150v0" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'],
    ["cima", "PL", "Polo verde oliva", p(curta, "#6d7446") + p(gola, "#7f8755") + l("M100 50V100")],
    ["cima", "ML", "Moletom cinza", p("M72 40 Q100 -6 128 40 Z", "#9b9ea3") + p(longa, "#aeb1b6") + l("M72 160H128L136 190M72 160L64 190")],
    ["cima", "JQ", "Jaqueta caramelo", p(longa, "#b0743f") + p(gola, "#8e5a2e") + l("M100 52V190M68 130H88M112 130H132")],
    ["baixo", "CJ", "Calça jeans azul", p(calca, "#3f66a0") + l(cos + " M62 40Q80 55 84 33M138 40Q120 55 116 33")],
    ["baixo", "CL", "Calça social preta", p(calca, "#26262a") + '<path d="M70 45L64 200M130 45L136 200" stroke="#fff2" stroke-width="2"/>'],
    ["baixo", "CG", "Calça cargo bege", p(calca, "#c2a67d") + p("M52 110h28v34H52zM120 110h28v34h-28z", "#b3966d") + l(cos)],
    ["baixo", "BM", "Bermuda marinho", p("M58 40 L142 40 L156 135 L110 140 L100 90 L90 140 L44 135 Z", "#2b3f63") + l("M59 54H141M100 54V88")]
  ];
  const n = {};
  return itens.map(([parte, sigla, nome, desenho], i) => ({ id: "teste-" + i, parte, codigo: sigla + "-" + String(n[sigla] = (n[sigla] || 0) + 1).padStart(2, "0"), nome, foto: foto(desenho), suja: false, teste: true }));
})();

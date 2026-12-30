/* Funções usadas pela loja e pelo painel */
const CATS = [
  {id:"biblias",  nome:"Bíblias",   um:"Bíblia"},
  {id:"livros",   nome:"Livros",    um:"Livro"},
  {id:"papelaria",nome:"Papelaria", um:"Papelaria"},
  {id:"camisas",  nome:"Camisas",   um:"Camisa"}
];
const FB = window.ACEND_FIREBASE || {};
const temFB = () => !!(FB.apiKey && FB.projectId);
const FS = () => `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl = v => (+v || 0).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
const corOk = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "#17463f";
const fotoOk = f => /^https:\/\//i.test(f || "") || /^img\/[\w.\/-]+$/.test(f || "") ? f : "";
const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch (e) { return p; } };
const salvar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const totalEstoque = p => p.tamanhos ? Object.values(p.tamanhos).reduce((a, b) => a + (+b || 0), 0) : (+p.estoque || 0);

async function lerJSON(arq) {
  if (window.ACEND_DADOS) return structuredClone(window.ACEND_DADOS[arq]);
  const r = await fetch(arq, {cache: "no-cache"});
  if (!r.ok) throw new Error(arq + " " + r.status);
  return r.json();
}
async function carregarDados() {
  if (!temFB()) {
    const [produtos, loja] = await Promise.all([lerJSON("produtos.json"), lerJSON("loja.json")]);
    return {produtos, loja};
  }
  const produtos = []; let pg = "";
  do {
    const r = await fetch(`${FS()}/produtos?pageSize=300&key=${FB.apiKey}${pg ? "&pageToken=" + encodeURIComponent(pg) : ""}`);
    if (!r.ok) throw new Error("Firestore " + r.status);
    const j = await r.json();
    for (const d of j.documents || []) { try { produtos.push(JSON.parse(d.fields.json.stringValue)); } catch (e) {} }
    pg = j.nextPageToken || "";
  } while (pg);
  const r = await fetch(`${FS()}/config/loja?key=${FB.apiKey}`);
  if (!r.ok && r.status !== 404) throw new Error("Firestore " + r.status);
  const loja = r.ok ? JSON.parse((await r.json()).fields.json.stringValue) : await lerJSON("loja.json");
  return {produtos: produtos.sort((a, b) => a.id - b.id), loja};
}

/* Desenho usado enquanto o produto não tem foto */
function arte(p) {
  const c = corOk(p.cor), claro = parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11 > 170;
  const t = claro ? "#12362f" : "#fff";
  const chama = (x, y, e, cor = "#ffb81c") => `<path transform="translate(${x} ${y}) scale(${e})" d="M18 0c3 10 14 16 14 29a16 16 0 0 1-32 0c0-8 5-12 7-18 3 2 5 5 5 9 4-5 6-11 6-20z" fill="${cor}"/>`;
  const d = {
    biblias: `<path d="M62 40h84a8 8 0 0 1 8 8v124H66a12 12 0 0 1-12-12V48a8 8 0 0 1 8-8z" fill="${c}"/><path d="M66 154h88v12H66a6 6 0 0 1 0-12z" fill="#fff"/><path d="M68 40v114" stroke="${t}" stroke-opacity=".25" stroke-width="2"/><path d="M111 66v54M95 83h32" stroke="${t}" stroke-width="5" stroke-linecap="round"/><path d="M132 166v24l-6-6-6 6v-24z" fill="#ffb81c"/>`,
    livros: `<path d="M58 42h90v128H58z" fill="${c}"/><path d="M148 46l8 5v124H66l-8-5h90z" fill="#fff" stroke="#12362f" stroke-opacity=".15"/><path d="M58 42h10v128H58z" fill="#000" opacity=".16"/><path d="M82 66h50M82 78h34" stroke="${t}" stroke-width="5" stroke-linecap="round"/>${chama(90, 104, 1, t)}`,
    papelaria: `<rect x="56" y="42" width="98" height="130" rx="9" fill="${c}"/><path d="M137 42v130" stroke="#ffb81c" stroke-width="6"/><rect x="74" y="66" width="46" height="28" rx="3" fill="#fff"/><path d="M81 76h32M81 84h20" stroke="#12362f" stroke-width="3" stroke-linecap="round"/><g transform="rotate(14 170 110)"><path d="M165 56h11v88l-5.500 13-5.500-13z" fill="#e4572e"/><path d="M165 144h11l-5.500 13z" fill="#f3d9b1"/></g>`,
    camisas: `<path d="M78 46c8 12 44 12 52 0l34 16 14 36-24 10-6-12v80H60V96l-6 12-24-10 14-36z" fill="${c}" stroke="#12362f" stroke-opacity=".18" stroke-width="2"/><path d="M78 46c8 12 44 12 52 0" fill="none" stroke="${t}" stroke-opacity=".35" stroke-width="4"/>${chama(89, 88, .95)}`
  }[p.cat] || "";
  return `<svg viewBox="0 0 208 214" aria-hidden="true">${d}</svg>`;
}
const figura = p => fotoOk(p.foto) ? `<img src="${esc(fotoOk(p.foto))}" alt="" loading="lazy">` : arte(p);

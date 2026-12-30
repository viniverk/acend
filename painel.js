let PRODUTOS = [], LOJA = {}, CUSTOS = {}, VENDAS = [], sessao = null;
const num = v => { const s = String(v ?? "").trim(); return +(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidePopover(); t.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => t.hidePopover(), 3500); }

async function entrar(email, senha) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB.apiKey}`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email, password:senha, returnSecureToken:true})});
  const j = await r.json();
  if (!r.ok) throw new Error(/CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED/.test(j.error?.message) ? "O login por e-mail e senha ainda não foi ativado no Firebase." : /TOO_MANY/.test(j.error?.message) ? "Muitas tentativas. Espere alguns minutos." : /INVALID|NOT_FOUND/.test(j.error?.message) ? "E-mail ou senha incorretos." : "Não foi possível entrar. Confira o config.js.");
  sessao = {token:j.idToken, refresh:j.refreshToken, ate:Date.now() + (j.expiresIn - 120) * 1000};
}
async function token() {
  if (Date.now() < sessao.ate) return sessao.token;
  const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB.apiKey}`, {method:"POST", body:new URLSearchParams({grant_type:"refresh_token", refresh_token:sessao.refresh})});
  if (!r.ok) throw new Error("Sua sessão acabou. Entre de novo.");
  const j = await r.json(); sessao = {token:j.id_token, refresh:j.refresh_token, ate:Date.now() + (j.expires_in - 120) * 1000};
  return sessao.token;
}
/* Grava tudo de uma vez: ou salva todas as mudanças, ou nenhuma. {"produtos/1": objeto, "custos/1": null (apaga)} */
async function gravar(mud) {
  if (!temFB()) return;
  const base = `projects/${FB.projectId}/databases/(default)/documents/`, l = Object.entries(mud);
  for (let i = 0; i < l.length; i += 400) {
    const writes = l.slice(i, i + 400).map(([d, o]) => o ? {update:{name:base + d, fields:{json:{stringValue:JSON.stringify(o)}}}} : {delete:base + d});
    const r = await fetch(FS() + ":commit", {method:"POST", headers:{Authorization:"Bearer " + await token(), "Content-Type":"application/json"}, body:JSON.stringify({writes})});
    if (!r.ok) throw new Error(r.status === 403 ? "Sem permissão: publique as regras do arquivo firestore.rules com o seu e-mail." : "Não salvou (erro " + r.status + "). Tente de novo.");
  }
}
async function lerPrivado(colecao) {
  const l = []; let pg = "";
  do {
    const r = await fetch(`${FS()}/${colecao}?pageSize=300${pg ? "&pageToken=" + encodeURIComponent(pg) : ""}`, {headers:{Authorization:"Bearer " + await token()}});
    if (!r.ok) throw new Error(r.status === 403 ? "Sem permissão para ler custos e vendas: publique as regras do arquivo firestore.rules com o seu e-mail." : "Não consegui ler custos e vendas (erro " + r.status + ").");
    const j = await r.json();
    for (const d of j.documents || []) l.push(JSON.parse(d.fields.json.stringValue));
    pg = j.nextPageToken || "";
  } while (pg);
  return l;
}
/* Sem Firebase, o painel guarda tudo neste navegador */
function guardarLocal() {
  if (temFB()) return true;
  try { localStorage.setItem("acend_painel", JSON.stringify({produtos:PRODUTOS, loja:LOJA, custos:CUSTOS, vendas:VENDAS})); return true; } catch (e) { return false; }
}
function aviso() {
  const ok = guardarLocal();
  toast(temFB() ? "Salvo." : ok ? "Salvo só neste navegador." : "Este navegador não deixou salvar.");
}
const custoDe = id => CUSTOS[id] ?? null;
const pct = v => (v * 100).toLocaleString("pt-BR", {maximumFractionDigits:1}) + "%";
const dinheiro = v => v || v === 0 ? (+v).toFixed(2).replace(".", ",") : "";

function listar() {
  $("#importar").hidden = !temFB() || PRODUTOS.length > 0;
  $("#lista").innerHTML = PRODUTOS.map(p => `<div class="lp"><div class="foto" style="background:var(--${p.cat})">${figura(p)}</div><div><b>${esc(p.nome)}</b><div class="det">${esc(CATS.find(c => c.id === p.cat)?.nome)}, ${brl(p.preco)}${p.ativo === false ? ", oculto" : ""}</div><div class="det">${custoDe(p.id) === null ? "Sem preço de custo" : `Custo ${brl(custoDe(p.id))}, margem ${pct((p.preco - custoDe(p.id)) / p.preco)}`}</div></div><span class="est">${totalEstoque(p)} em estoque</span><button class="btn leve" data-ed="${+p.id}" aria-label="Editar ${esc(p.nome)}">Editar</button></div>`).join("") || "<p>Nenhum produto ainda. Clique em + Add produto para começar.</p>";
}
function editar(id) {
  const p = PRODUTOS.find(x => x.id === id) || {cat:"biblias", cor:"#0b0e0d", estoque:1}, novo = !id;
  $("#dEd").innerHTML = `<h2>${novo ? "Novo produto" : "Editar produto"}</h2><form class="form" id="fEd">
    <label class="tudo">Nome<input class="campo" name="nome" required maxlength="120" value="${esc(p.nome)}"></label>
    <label>Categoria<select class="campo" name="cat">${CATS.map(c => `<option value="${c.id}" ${c.id === p.cat ? "selected" : ""}>${c.nome}</option>`).join("")}</select></label>
    <label>Autor, marca ou detalhe<input class="campo" name="detalhe" maxlength="80" value="${esc(p.detalhe)}"></label>
    <label>Preço (R$)<input class="campo" name="preco" inputmode="decimal" required value="${dinheiro(p.preco || "")}"></label>
    <label>Preço de custo (R$)<input class="campo" name="custo" inputmode="decimal" value="${dinheiro(custoDe(p.id))}"><small>Só você vê. Some produto, embalagem e estampa.</small></label>
    <div class="conta tudo" id="conta" aria-live="polite"></div>
    <label>Preço antigo (opcional)<input class="campo" name="de" inputmode="decimal" value="${p.de ? String(p.de).replace(".", ",") : ""}"></label>
    <label id="lEst">Estoque<input class="campo" name="estoque" type="number" min="0" value="${+p.estoque || 0}"></label>
    <label id="lTam">Estoque por tamanho<input class="campo" name="tamanhos" value="${esc(Object.entries(p.tamanhos || {P:0, M:0, G:0, GG:0}).map(([t, n]) => `${t}=${n}`).join(", "))}"><small>Exemplo: P=2, M=4, G=3</small></label>
    <label>Cor do desenho sem foto<input class="campo" name="cor" type="color" value="${corOk(p.cor)}"></label>
    <label class="tudo">Link da foto<input class="campo" name="foto" value="${esc(p.foto)}" placeholder="https://i.imgur.com/..."><small>Vazio: a loja mostra um desenho da categoria</small></label>
    <label class="tudo">Descrição<textarea class="campo" name="descricao" rows="5" maxlength="3000">${esc(p.descricao)}</textarea></label>
    <label class="marca"><input type="checkbox" name="destaque" ${p.destaque ? "checked" : ""}> Destaque</label><label class="marca"><input type="checkbox" name="novo" ${p.novo ? "checked" : ""}> Selo Novo</label>
    <label class="marca"><input type="checkbox" name="ativo" ${p.ativo === false ? "" : "checked"}> Aparece na loja</label>
    <p class="erro tudo" id="eEd" role="alert"></p>
    <div class="barra tudo" style="margin:0"><button class="btn">Salvar</button><button type="button" class="btn leve" id="canc">Cancelar</button>${novo ? "" : `<button type="button" class="btn leve" id="apagar">Apagar</button>`}</div></form>`;
  const f = $("#fEd"), troca = () => { $("#lEst").hidden = f.cat.value === "camisas"; $("#lTam").hidden = f.cat.value !== "camisas"; };
  const conta = () => {
    const v = num(f.preco.value), tem = f.custo.value.trim() !== "", c = num(f.custo.value), pix = +LOJA.descontoPix || 0, linha = (nome, x) => `<div class="${x < c ? "neg" : ""}">${nome}: <b>${x < c ? "prejuízo" : "lucro"} de ${brl(Math.abs(x - c))}</b> por unidade, margem de <b>${pct((x - c) / x)}</b></div>`;
    $("#conta").innerHTML = !tem || !(v > 0) ? "Preencha o preço e o custo para ver o lucro e a margem." : linha("No preço cheio", v) + (pix ? linha("No Pix", v * (1 - pix)) : "");
  };
  conta(); f.preco.oninput = f.custo.oninput = conta;
  troca(); f.cat.onchange = troca; $("#canc").onclick = () => $("#dEd").close();
  let certeza = false;
  if (!novo) $("#apagar").onclick = async e => {
    if (!certeza) { certeza = true; e.target.textContent = "Clique de novo para apagar"; return; }
    try { await gravar({["produtos/" + p.id]:null, ["custos/" + p.id]:null}); PRODUTOS = PRODUTOS.filter(x => x.id !== p.id); delete CUSTOS[p.id]; $("#dEd").close(); listar(); aviso(); } catch (x) { $("#eEd").textContent = x.message; }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const erro = m => $("#eEd").textContent = m;
    const n = {...p, id: p.id || Math.max(0, ...PRODUTOS.map(x => x.id), ...VENDAS.flatMap(v => v.itens.map(i => i.id))) + 1, nome:f.nome.value.trim(), cat:f.cat.value, detalhe:f.detalhe.value.trim(), preco:num(f.preco.value), de:num(f.de.value), cor:f.cor.value, foto:f.foto.value.trim(), descricao:f.descricao.value.trim(), destaque:f.destaque.checked, novo:f.novo.checked, ativo:f.ativo.checked};
    if (!(n.preco > 0)) return erro("Escreva um preço maior que zero.");
    const temCusto = f.custo.value.trim() !== "", custo = num(f.custo.value);
    if (temCusto && !/^[\d.,\s]+$/.test(f.custo.value)) return erro("Escreva o custo só com números, como 32,50.");
    if (n.foto && !fotoOk(n.foto)) return erro("O link da foto precisa começar com https://");
    if (n.cat === "camisas") {
      delete n.estoque;
      n.tamanhos = Object.fromEntries(f.tamanhos.value.split(",").map(x => x.split("=").map(y => y.trim())).filter(x => x[0] && !x[0].includes("|")).map(([t, q]) => [t.toUpperCase(), Math.max(0, parseInt(q) || 0)]));
      if (!Object.keys(n.tamanhos).length) return erro("Escreva pelo menos um tamanho, como M=3.");
    } else { delete n.tamanhos; n.estoque = Math.max(0, parseInt(f.estoque.value) || 0); }
    try { await gravar({["produtos/" + n.id]:n, ["custos/" + n.id]:temCusto ? {id:n.id, custo} : null}); if (temCusto) CUSTOS[n.id] = custo; else delete CUSTOS[n.id]; PRODUTOS = novo ? [...PRODUTOS, n] : PRODUTOS.map(x => x.id === n.id ? n : x); $("#dEd").close(); mostrar("prod"); aviso(); } catch (x) { erro(x.message); }
  };
  $("#dEd").showModal();
}
async function abrir() {
  ({produtos:PRODUTOS, loja:LOJA} = await carregarDados());
  if (temFB()) {
    const [c, v] = await Promise.all([lerPrivado("custos"), lerPrivado("vendas")]);
    CUSTOS = Object.fromEntries(c.map(x => [x.id, x.custo])); VENDAS = v;
  } else {
    const l = ler("acend_painel", null);
    if (l) { PRODUTOS = l.produtos; LOJA = l.loja; CUSTOS = l.custos; VENDAS = l.vendas; }
  }
  $("#login").hidden = true; $("#painel").hidden = false; $("#sair").hidden = !temFB(); mostrar("dash");
  const f = $("#fLoja");
  for (const c of ["nome", "whatsapp", "instagram", "email", "retirada", "freteGratisAcima"]) f[c === "nome" ? "nome" : c].value = LOJA[c] ?? "";
  f.pix.value = +((LOJA.descontoPix || 0) * 100).toFixed(2); f.demonstracao.checked = !!LOJA.demonstracao;
  f.fretes.value = Object.entries(LOJA.fretes || {}).map(([r, v]) => `${r} = ${(+v).toFixed(2).replace(".", ",")}`).join("\n");
}
$("#fLoja").onsubmit = async e => {
  e.preventDefault(); const f = e.target, fretes = {};
  for (const l of f.fretes.value.split("\n").filter(x => x.trim())) {
    const m = l.match(/^(.+?)\s*=\s*(?:R\$\s*)?([\d.,]+)\s*$/); if (!m) return toast(`Não entendi o frete "${l}". Use: Região = 18,00`);
    fretes[m[1].trim()] = num(m[2]);
  }
  const w = f.whatsapp.value.replace(/\D/g, ""); if (w && !/^55\d{10,11}$/.test(w)) return toast("WhatsApp precisa ter 55, DDD e número.");
  const n = {...LOJA, nome:f.nome.value.trim(), whatsapp:w, instagram:f.instagram.value.trim(), email:f.email.value.trim(), retirada:f.retirada.value.trim(), freteGratisAcima:num(f.freteGratisAcima.value), descontoPix:num(f.pix.value) / 100, fretes, demonstracao:f.demonstracao.checked};
  try { await gravar({"config/loja":n}); LOJA = n; aviso(); } catch (x) { toast(x.message); }
};
$("#lista").onclick = e => { const b = e.target.closest("[data-ed]"); if (b) editar(+b.dataset.ed); };
$("#novo").onclick = () => editar(0);
$("#sair").onclick = () => location.reload();
/* Leva para o Firebase o que foi cadastrado neste navegador; se não houver nada, leva os exemplos */
$("#importar").onclick = async () => {
  try {
    const l = ler("acend_painel", null) || {produtos:await lerJSON("produtos.json"), loja:LOJA, custos:{}, vendas:[]}, m = {"config/loja":l.loja};
    for (const p of l.produtos) m["produtos/" + p.id] = p;
    for (const [id, custo] of Object.entries(l.custos)) m["custos/" + id] = {id:+id, custo};
    for (const v of l.vendas) m["vendas/" + v.id] = v;
    await gravar(m); await abrir(); mostrar("prod"); aviso();
  } catch (x) { toast(x.message); }
};
function mostrar(aba) {
  for (const a of ["dash", "prod", "dados"]) { $("#aba-" + a).hidden = a !== aba; $(`[data-aba=${a}]`).setAttribute("aria-pressed", a === aba); }
  if (aba === "dash") dashboard(); if (aba === "prod") listar();
}
document.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => mostrar(b.dataset.aba));
$("#login").onsubmit = async e => { e.preventDefault(); $("#eLogin").textContent = ""; try { await entrar(e.target.email.value.trim(), e.target.senha.value); await abrir(); } catch (x) { $("#eLogin").textContent = x.message; } };
if (temFB()) $("#login").hidden = false; else { $("#demo").hidden = false; abrir().catch(e => { console.error(e); toast("Não consegui carregar os produtos."); }); }

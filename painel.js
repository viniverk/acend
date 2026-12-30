let PRODUTOS = [], LOJA = {}, sessao = null;
const num = v => { const s = String(v ?? "").trim(); return +(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidePopover(); t.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => t.hidePopover(), 3500); }

async function entrar(email, senha) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB.apiKey}`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email, password:senha, returnSecureToken:true})});
  const j = await r.json();
  if (!r.ok) throw new Error(/TOO_MANY/.test(j.error?.message) ? "Muitas tentativas. Espere alguns minutos." : /INVALID|NOT_FOUND/.test(j.error?.message) ? "E-mail ou senha incorretos." : "Não foi possível entrar. Confira o config.js.");
  sessao = {token:j.idToken, refresh:j.refreshToken, ate:Date.now() + (j.expiresIn - 120) * 1000};
}
async function token() {
  if (Date.now() < sessao.ate) return sessao.token;
  const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB.apiKey}`, {method:"POST", body:new URLSearchParams({grant_type:"refresh_token", refresh_token:sessao.refresh})});
  if (!r.ok) throw new Error("Sua sessão acabou. Entre de novo.");
  const j = await r.json(); sessao = {token:j.id_token, refresh:j.refresh_token, ate:Date.now() + (j.expires_in - 120) * 1000};
  return sessao.token;
}
async function gravar(doc, obj) {
  if (!temFB()) return;
  const r = await fetch(`${FS()}/${doc}`, {method: obj ? "PATCH" : "DELETE", headers:{Authorization:"Bearer " + await token(), "Content-Type":"application/json"}, body: obj ? JSON.stringify({fields:{json:{stringValue:JSON.stringify(obj)}}}) : undefined});
  if (!r.ok) throw new Error(r.status === 403 ? "Sem permissão: confira o e-mail nas regras do Firestore." : "Não salvou (erro " + r.status + "). Tente de novo.");
}
const aviso = () => toast(temFB() ? "Salvo. Já está na loja." : "Alterado só nesta demonstração.");

function listar() {
  $("#importar").hidden = !temFB() || PRODUTOS.length > 0;
  $("#lista").innerHTML = PRODUTOS.map(p => `<div class="lp"><div class="foto" style="background:var(--${p.cat})">${figura(p)}</div><div><b>${esc(p.nome)}</b><div class="det">${esc(CATS.find(c => c.id === p.cat)?.nome)}, ${brl(p.preco)}${p.ativo === false ? ", oculto" : ""}</div></div><span class="est">${totalEstoque(p)} em estoque</span><button class="btn leve" data-ed="${+p.id}" aria-label="Editar ${esc(p.nome)}">Editar</button></div>`).join("") || "<p>Nenhum produto ainda. Clique em Novo produto para começar.</p>";
}
function editar(id) {
  const p = PRODUTOS.find(x => x.id === id) || {cat:"biblias", cor:"#17463f", estoque:1}, novo = !id;
  $("#dEd").innerHTML = `<h2>${novo ? "Novo produto" : "Editar produto"}</h2><form class="form" id="fEd">
    <label class="tudo">Nome<input class="campo" name="nome" required maxlength="120" value="${esc(p.nome)}"></label>
    <label>Categoria<select class="campo" name="cat">${CATS.map(c => `<option value="${c.id}" ${c.id === p.cat ? "selected" : ""}>${c.nome}</option>`).join("")}</select></label>
    <label>Autor, marca ou detalhe<input class="campo" name="detalhe" maxlength="80" value="${esc(p.detalhe)}"></label>
    <label>Preço (R$)<input class="campo" name="preco" inputmode="decimal" required value="${p.preco ? String(p.preco).replace(".", ",") : ""}"></label>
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
  troca(); f.cat.onchange = troca; $("#canc").onclick = () => $("#dEd").close();
  let certeza = false;
  if (!novo) $("#apagar").onclick = async e => {
    if (!certeza) { certeza = true; e.target.textContent = "Clique de novo para apagar"; return; }
    try { await gravar("produtos/" + p.id, null); PRODUTOS = PRODUTOS.filter(x => x.id !== p.id); $("#dEd").close(); listar(); aviso(); } catch (x) { $("#eEd").textContent = x.message; }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const erro = m => $("#eEd").textContent = m;
    const n = {...p, id: p.id || Math.max(0, ...PRODUTOS.map(x => x.id)) + 1, nome:f.nome.value.trim(), cat:f.cat.value, detalhe:f.detalhe.value.trim(), preco:num(f.preco.value), de:num(f.de.value), cor:f.cor.value, foto:f.foto.value.trim(), descricao:f.descricao.value.trim(), destaque:f.destaque.checked, novo:f.novo.checked, ativo:f.ativo.checked};
    if (!(n.preco > 0)) return erro("Escreva um preço maior que zero.");
    if (n.foto && !fotoOk(n.foto)) return erro("O link da foto precisa começar com https://");
    if (n.cat === "camisas") {
      delete n.estoque;
      n.tamanhos = Object.fromEntries(f.tamanhos.value.split(",").map(x => x.split("=").map(y => y.trim())).filter(x => x[0] && !x[0].includes("|")).map(([t, q]) => [t.toUpperCase(), Math.max(0, parseInt(q) || 0)]));
      if (!Object.keys(n.tamanhos).length) return erro("Escreva pelo menos um tamanho, como M=3.");
    } else { delete n.tamanhos; n.estoque = Math.max(0, parseInt(f.estoque.value) || 0); }
    try { await gravar("produtos/" + n.id, n); PRODUTOS = novo ? [...PRODUTOS, n] : PRODUTOS.map(x => x.id === n.id ? n : x); $("#dEd").close(); listar(); aviso(); } catch (x) { erro(x.message); }
  };
  $("#dEd").showModal();
}
async function abrir() {
  ({produtos:PRODUTOS, loja:LOJA} = await carregarDados());
  $("#login").hidden = true; $("#painel").hidden = false; $("#sair").hidden = !temFB(); listar();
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
  try { await gravar("config/loja", n); LOJA = n; aviso(); } catch (x) { toast(x.message); }
};
$("#lista").onclick = e => { const b = e.target.closest("[data-ed]"); if (b) editar(+b.dataset.ed); };
$("#novo").onclick = () => editar(0);
$("#sair").onclick = () => location.reload();
$("#importar").onclick = async () => { try { const l = await lerJSON("produtos.json"); for (const p of l) await gravar("produtos/" + p.id, p); PRODUTOS = l; listar(); aviso(); } catch (x) { toast(x.message); } };
$("#login").onsubmit = async e => { e.preventDefault(); $("#eLogin").textContent = ""; try { await entrar(e.target.email.value.trim(), e.target.senha.value); await abrir(); } catch (x) { $("#eLogin").textContent = x.message; } };
if (temFB()) $("#login").hidden = false; else { $("#demo").hidden = false; abrir().catch(() => toast("Não consegui carregar os produtos.")); }

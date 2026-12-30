let PRODUTOS = [], LOJA = {}, cat = "", carrinho = ler("acend_carrinho", {}), regiao = ler("acend_regiao", ""), cliente = ler("acend_cliente", {nome:"", obs:""});
const chave = (id, t) => id + "|" + (t || "");
const estoqueDe = (p, t) => p.tamanhos ? (+p.tamanhos[t] || 0) : (+p.estoque || 0);
const zap = () => String(LOJA.whatsapp || "").replace(/\D/g, "");

function toast(m) { const t = $("#toast"); t.textContent = m; t.hidePopover(); t.showPopover(); clearTimeout(toast.t); toast.t = setTimeout(() => t.hidePopover(), 2600); }
function precoHTML(p) {
  const pix = +LOJA.descontoPix || 0;
  return `<div class="preco">${+p.de > +p.preco ? `<s>${brl(p.de)}</s>` : ""}${brl(p.preco)}${pix ? `<small>${brl(p.preco * (1 - pix))} no Pix</small>` : ""}</div>`;
}
function render() {
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = norm($("#busca").value.trim()), o = $("#ordem").value;
  const l = PRODUTOS.filter(p => (!cat || p.cat === cat) && (!q || norm([p.nome, p.detalhe, p.descricao].join(" ")).includes(q)));
  l.sort((a, b) => o === "menor" ? a.preco - b.preco : o === "maior" ? b.preco - a.preco : o === "nome" ? a.nome.localeCompare(b.nome, "pt-BR")
    : (totalEstoque(b) > 0) - (totalEstoque(a) > 0) || !!b.destaque - !!a.destaque || a.id - b.id);
  $("#titCat").textContent = CATS.find(c => c.id === cat)?.nome || "Todos os produtos";
  $("#todos").hidden = !cat && !q;
  $("#grade").innerHTML = l.map(p => {
    const tem = totalEstoque(p) > 0, selo = !tem ? "Esgotado" : p.novo ? "Novo" : "";
    return `<article class="card"><button class="foto" style="background:var(--${CATS.some(c => c.id === p.cat) ? p.cat : "fundo"})" data-ver="${+p.id}" aria-label="Ver ${esc(p.nome)}">${figura(p)}</button>${selo ? `<span class="selo">${selo}</span>` : ""}
      <h3><button data-ver="${+p.id}">${esc(p.nome)}</button></h3><p class="det">${esc(p.detalhe)}</p>${precoHTML(p)}
      <button class="btn" ${tem ? (p.tamanhos ? `data-ver="${+p.id}"` : `data-add="${+p.id}"`) : "disabled"}>${!tem ? "Esgotado" : p.tamanhos ? "Escolher tamanho" : "Adicionar"}</button></article>`;
  }).join("") || `<p class="nada">Nenhum produto encontrado. Tente outra busca ou veja tudo.</p>`;
}
function filtrar(c) { cat = c; $("#busca").value = ""; render(); $("#catalogo").scrollIntoView(); }

function verProduto(id) {
  const p = PRODUTOS.find(x => x.id === id); if (!p) return;
  const tem = totalEstoque(p) > 0;
  $("#dProd").innerHTML = `<form class="pp" method="dialog"><div class="foto" style="background:var(--${p.cat})">${figura(p)}</div>
    <div class="pp-txt"><p class="det">${esc(p.detalhe)}</p><h2>${esc(p.nome)}</h2><p class="desc">${esc(p.descricao)}</p>${precoHTML(p)}
    ${p.tamanhos ? `<fieldset class="tams"><legend>Tamanho</legend>${Object.entries(p.tamanhos).map(([t, n]) => `<label><input type="radio" name="tam" value="${esc(t)}" ${+n > 0 ? "" : "disabled"}><span>${esc(t)}</span></label>`).join("")}</fieldset>` : ""}
    <p class="erro" id="eTam" role="alert"></p><button type="button" class="btn" id="ppAdd" style="width:100%" ${tem ? "" : "disabled"}>${tem ? "Adicionar ao carrinho" : "Esgotado"}</button></div>
    <button class="x" aria-label="Fechar">×</button></form>`;
  $("#dProd").onchange = () => $("#eTam").textContent = "";
  $("#ppAdd").onclick = () => {
    const t = $("#dProd input[name=tam]:checked")?.value;
    if (p.tamanhos && !t) { $("#eTam").textContent = "Escolha um tamanho."; return; }
    if (adicionar(p.id, t)) $("#dProd").close();
  };
  const u = new URL(location); u.searchParams.set("p", id); try { history.replaceState(null, "", u); } catch (e) {}
  if (!$("#dProd").open) $("#dProd").showModal();
}
function adicionar(id, t) {
  const p = PRODUTOS.find(x => x.id === id), k = chave(id, t), n = (carrinho[k] || 0) + 1;
  if (n > estoqueDe(p, t)) { toast("Você já colocou todo o estoque disponível."); return false; }
  carrinho[k] = n; guardar(); toast("Adicionado ao carrinho"); return true;
}
const itens = () => Object.entries(carrinho).map(([k, q]) => { const [id, t] = k.split("|"); return {k, t, q, p: PRODUTOS.find(x => x.id === +id)}; });
function guardar() { salvar("acend_carrinho", carrinho); $("#nCar").textContent = Object.values(carrinho).reduce((a, b) => a + b, 0); }
/* ao abrir a loja, tira do carrinho o que saiu de linha ou ficou sem estoque */
function conferirCarrinho() {
  for (const {k, t, q, p} of itens()) { const max = p ? Math.min(+q || 0, estoqueDe(p, t)) : 0; if (max > 0) carrinho[k] = max; else delete carrinho[k]; }
  guardar();
}
function totais() {
  const sub = itens().reduce((s, i) => s + i.p.preco * i.q, 0), fr = LOJA.fretes || {};
  let frete = null;
  if (regiao === "retirada" && LOJA.retirada) frete = 0;
  else if (Object.hasOwn(fr, regiao)) frete = +LOJA.freteGratisAcima > 0 && sub >= +LOJA.freteGratisAcima ? 0 : +fr[regiao];
  return {sub, frete, total: sub + (frete || 0)};
}
function verCarrinho() {
  const l = itens(), {sub, frete, total} = totais(), fr = Object.keys(LOJA.fretes || {}), pix = +LOJA.descontoPix || 0, opcoes = fr.length || LOJA.retirada;
  $("#dCar").innerHTML = `<div class="car"><h2>Carrinho</h2><button class="x" data-fecha aria-label="Fechar">×</button>
    ${l.map(({k, t, q, p}) => `<div class="item"><div class="foto" style="background:var(--${p.cat})">${figura(p)}</div><div><b>${esc(p.nome)}${t ? `, ${esc(t)}` : ""}</b>
      <div class="qtd"><button data-q="-1" data-k="${esc(k)}" aria-label="Diminuir ${esc(p.nome)}">−</button><span>${q}</span><button data-q="1" data-k="${esc(k)}" aria-label="Aumentar ${esc(p.nome)}">+</button></div></div><strong>${brl(p.preco * q)}</strong></div>`).join("")
    || `<p>Seu carrinho está vazio.</p>`}
    ${l.length ? `<div class="fim">
      ${opcoes ? `<label>Entrega<select class="campo" id="reg"><option value="">Escolha</option>${fr.map(r => `<option ${r === regiao ? "selected" : ""}>${esc(r)}</option>`).join("")}${LOJA.retirada ? `<option value="retirada" ${regiao === "retirada" ? "selected" : ""}>Retirar: ${esc(LOJA.retirada)}</option>` : ""}</select></label>` : ""}
      <label>Seu nome<input class="campo" id="cNome" autocomplete="name" maxlength="80" value="${esc(cliente.nome)}"></label>
      <label>Observação (opcional)<input class="campo" id="cObs" maxlength="200" value="${esc(cliente.obs)}"></label>
      <div class="linha"><span>Produtos</span><span>${brl(sub)}</span></div>
      <div class="linha"><span>Frete</span><span>${frete === null ? "a combinar" : frete ? brl(frete) : "grátis"}</span></div>
      <div class="linha total"><span>Total</span><span>${brl(total)}</span></div>
      ${pix ? `<div class="linha"><span>No Pix</span><strong>${brl(total - sub * pix)}</strong></div>` : ""}
      <p class="erro" id="eCar" role="alert"></p>
      <button class="btn luz" id="enviar" ${zap() ? "" : "disabled"}>${zap() ? "Enviar pedido pelo WhatsApp" : "Pedidos ainda não abertos"}</button></div>` : ""}</div>`;
  if (!$("#dCar").open) $("#dCar").showModal();
}
function mensagem() {
  const {sub, frete, total} = totais(), pix = +LOJA.descontoPix || 0;
  return [`Olá! Quero fazer um pedido na ${LOJA.nome}:`, "", ...itens().map(({p, t, q}) => `• ${q}x ${p.nome}${t ? ` (${t})` : ""}: ${brl(p.preco * q)}`), "",
    `Frete: ${frete === null ? "a combinar" : frete ? brl(frete) : "grátis"}${regiao ? ` (${regiao})` : ""}`, `Total: ${brl(total)}`, pix ? `No Pix: ${brl(total - sub * pix)}` : null,
    `Nome: ${cliente.nome}`, cliente.obs ? `Obs.: ${cliente.obs}` : null].filter(x => x !== null).join("\n");
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ver],[data-add],[data-cat],[data-q],[data-fecha],#enviar");
  if (e.target.matches("dialog")) return e.target.close();
  if (!b) return;
  if (b.dataset.ver) verProduto(+b.dataset.ver);
  else if (b.dataset.add) adicionar(+b.dataset.add);
  else if (b.dataset.cat) { e.preventDefault(); filtrar(b.dataset.cat); }
  else if (b.dataset.q) {
    const i = itens().find(x => x.k === b.dataset.k), n = i.q + +b.dataset.q;
    if (n > estoqueDe(i.p, i.t)) return toast("Não há mais unidades em estoque.");
    if (n > 0) carrinho[i.k] = n; else delete carrinho[i.k];
    guardar(); verCarrinho();
    ([...document.querySelectorAll("#dCar [data-q]")].find(x => x.dataset.k === b.dataset.k && x.dataset.q === b.dataset.q) || $("#dCar [data-fecha]")).focus();
  }
  else if (b.id === "enviar") {
    if (!cliente.nome.trim()) { $("#eCar").textContent = "Escreva seu nome."; return $("#cNome").focus(); }
    if ($("#reg") && !$("#reg").value) { $("#eCar").textContent = "Escolha a entrega."; return $("#reg").focus(); }
    window.open(`https://wa.me/${zap()}?text=${encodeURIComponent(mensagem())}`, "_blank", "noopener");
  }
  else $("#dCar").close();
});
$("#dCar").addEventListener("input", e => {
  $("#eCar").textContent = ""; if (e.target.id === "cNome") cliente.nome = e.target.value; else if (e.target.id === "cObs") cliente.obs = e.target.value; else return;
  salvar("acend_cliente", cliente);
});
$("#dCar").addEventListener("change", e => { if (e.target.id === "reg") { regiao = e.target.value; salvar("acend_regiao", regiao); verCarrinho(); $("#reg").focus(); } });
$("#dProd").addEventListener("close", () => { const u = new URL(location); u.searchParams.delete("p"); try { history.replaceState(null, "", u); } catch (e) {} });
$("#busca").oninput = render; $("#ordem").onchange = render; $("#abreCar").onclick = verCarrinho; $("#todos").onclick = () => filtrar("");

$("#nav").innerHTML = CATS.map(c => `<a href="#catalogo" data-cat="${c.id}">${c.nome}</a>`).join("");
const CORES = {biblias:"#0b0e0d", livros:"#30c9b9", papelaria:"#0b0e0d", camisas:"#ffffff"};
$("#cats").innerHTML = CATS.map(c => `<button data-cat="${c.id}" style="background:var(--${c.id})">${c.nome}${arte({cat:c.id, cor:CORES[c.id]})}</button>`).join("");
$("#pilha").innerHTML = arte({cat:"livros", cor:"#ffffff"}) + arte({cat:"camisas", cor:"#ffffff"}) + arte({cat:"biblias", cor:"#30c9b9"});

carregarDados().then(d => {
  LOJA = d.loja; PRODUTOS = d.produtos.filter(p => p.ativo !== false && CATS.some(c => c.id === p.cat));
  document.querySelectorAll("[data-nome]").forEach(x => x.textContent = LOJA.nome || "Sou Acend");
  $("#demo").hidden = !LOJA.demonstracao;
  const ig = /^https:\/\//.test(LOJA.instagram || "") ? LOJA.instagram : "";
  $("#contatos").innerHTML = [zap() && `<a href="https://wa.me/${zap()}">WhatsApp</a>`, ig && `<a href="${esc(ig)}">Instagram</a>`, LOJA.email && `<a href="mailto:${esc(LOJA.email)}">${esc(LOJA.email)}</a>`].filter(Boolean).join(" &nbsp; ");
  conferirCarrinho(); render();
  const id = +new URLSearchParams(location.search).get("p"); if (id) verProduto(id);
}).catch(e => { console.error(e); $("#grade").innerHTML = `<p class="nada">Não consegui carregar os produtos. Atualize a página para tentar de novo.</p>`; });

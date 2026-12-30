/* Dashboard e registro de vendas do painel */
const hojeISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dataBR = s => s.split("-").reverse().join("/");
let periodo = "mes";
const PERIODOS = {"7":"Últimos 7 dias", "30":"Últimos 30 dias", mes:"Este mês", passado:"Mês passado", ano:"Este ano", tudo:"Desde o início"};

function intervalo() {
  const h = new Date(), a = h.getFullYear(), m = h.getMonth(), d = h.getDate(), fim = hojeISO(h);
  if (periodo === "7" || periodo === "30") return [hojeISO(new Date(a, m, d - periodo + 1)), fim];
  if (periodo === "mes") return [hojeISO(new Date(a, m, 1)), fim];
  if (periodo === "passado") return [hojeISO(new Date(a, m - 1, 1)), hojeISO(new Date(a, m, 0))];
  if (periodo === "ano") return [a + "-01-01", fim];
  return [VENDAS.reduce((x, v) => v.data < x ? v.data : x, fim), fim];
}
/* O custo de cada item é copiado na hora da venda: mudar o custo depois não altera vendas antigas */
function resumoVenda(v) {
  const bruto = v.itens.reduce((s, i) => s + i.preco * i.q, 0), fat = bruto - v.desconto, completo = v.itens.every(i => i.custo !== null);
  const custo = v.itens.reduce((s, i) => s + (i.custo || 0) * i.q, 0);
  return {bruto, fat, completo, lucro: completo ? fat - custo - v.despesas : null, pecas: v.itens.reduce((s, i) => s + i.q, 0)};
}
function somar(vs) {
  const t = {n:vs.length, fat:0, lucro:0, base:0, receber:0, pecas:0, semCusto:0};
  for (const v of vs) { const r = resumoVenda(v); t.fat += r.fat; t.pecas += r.pecas; if (!v.pago) t.receber += r.fat; if (r.completo) { t.lucro += r.lucro; t.base += r.fat; } else t.semCusto++; }
  return t;
}
function serie(vs, [de, ate]) {
  const [a, m, d] = de.split("-").map(Number), porMes = (new Date(ate) - new Date(de)) / 864e5 > 31, pts = [];
  for (let i = 0; ; i++) {
    const x = hojeISO(porMes ? new Date(a, m - 1 + i, 1) : new Date(a, m - 1, d + i)), k = porMes ? x.slice(0, 7) : x;
    if (k > (porMes ? ate.slice(0, 7) : ate)) break;
    const t = somar(vs.filter(v => v.data.startsWith(k)));
    pts.push({...t, rot: porMes ? `${k.slice(5)}/${k.slice(2, 4)}` : `${k.slice(8)}/${k.slice(5, 7)}`});
  }
  return {pts, porMes};
}
function grafico(pts) {
  const L = Math.max(260, $("#aba-dash").clientWidth - 44), A = L < 600 ? 210 : 250, e = 62, b = 26, topo = 10, max = Math.max(...pts.map(p => p.fat), 1), pot = 10 ** Math.floor(Math.log10(max / 3)), passo = [1, 2, 5, 10].map(x => x * pot).find(x => x * 3 >= max) || 10 * pot, teto = passo * 3;
  const y = v => topo + (A - topo - b) * (1 - v / teto), w = (L - e) / pts.length, lb = Math.min(24, w * .7), cada = Math.ceil(pts.length * 58 / (L - e));
  return `<div class="graf"><svg viewBox="0 0 ${L} ${A}" role="group" aria-label="Faturamento no período">
    ${[0, 1, 2, 3].map(i => `<line x1="${e}" x2="${L}" y1="${y(i * passo)}" y2="${y(i * passo)}" stroke="#d5dddb"/><text x="${e - 10}" y="${y(i * passo) + 4}" text-anchor="end">${(i * passo).toLocaleString("pt-BR")}</text>`).join("")}
    ${pts.map((p, i) => { const x = e + w * i + (w - lb) / 2, h = Math.max(0, y(0) - y(Math.max(0, p.fat))), r = Math.min(4, h);
      return `<g class="b" tabindex="${p.n ? 0 : -1}" data-i="${i}" role="img" aria-label="${p.rot}: ${brl(p.fat)}, ${p.n} vendas">${h ? `<path d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${lb - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="#009182"/>` : ""}<rect x="${e + w * i}" y="${topo}" width="${w}" height="${A - topo - b}" fill="transparent"/></g>${i % cada ? "" : `<text x="${x + lb / 2}" y="${A - 6}" text-anchor="middle">${p.rot}</text>`}`; }).join("")}
  </svg><div class="dica" hidden></div></div>`;
}
function dashboard() {
  const faixa = intervalo(), vs = VENDAS.filter(v => v.data >= faixa[0] && v.data <= faixa[1]).sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id)), t = somar(vs), {pts, porMes} = serie(vs, faixa);
  const prod = {};
  for (const v of vs) { const bruto = resumoVenda(v).bruto;
    for (const i of v.itens) { const p = prod[i.id] ||= {nome:i.nome, q:0, fat:0, lucro:0, ok:true}, f = i.preco * i.q, parte = bruto ? f / bruto : 0;
      p.q += i.q; p.fat += f - v.desconto * parte; if (i.custo === null) p.ok = false; else p.lucro += f - i.custo * i.q - (v.desconto + v.despesas) * parte; } }
  const ativos = PRODUTOS.filter(p => p.ativo !== false), baixos = ativos.flatMap(p => p.tamanhos ? Object.entries(p.tamanhos).map(([k, n]) => [`${p.nome}, ${k}`, +n || 0]) : [[p.nome, +p.estoque || 0]]).filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1]);
  const comCusto = PRODUTOS.filter(p => custoDe(p.id) !== null), parado = comCusto.reduce((s, p) => s + custoDe(p.id) * totalEstoque(p), 0), faltam = PRODUTOS.length - comCusto.length;
  const val = (v, ok = true) => ok ? `<span class="${v < 0 ? "neg" : ""}">${brl(v)}</span>` : "sem custo", semLucro = t.n > 0 && t.semCusto === t.n;
  $("#aba-dash").innerHTML = `<div class="barra"><h1>Dashboard</h1><select class="campo" id="per" aria-label="Período" style="width:auto">${Object.entries(PERIODOS).map(([k, n]) => `<option value="${k}" ${k === periodo ? "selected" : ""}>${n}</option>`).join("")}</select><button class="btn" id="novaVenda">Registrar venda</button></div>
    <div class="nums">
      <div class="cx"><span>Faturamento</span><strong>${brl(t.fat)}</strong><small>${t.n} ${t.n === 1 ? "venda" : "vendas"}, ${t.pecas} ${t.pecas === 1 ? "item" : "itens"}</small></div>
      <div class="cx"><span>Lucro</span><strong class="${t.lucro < 0 ? "neg" : ""}">${semLucro ? "sem custo" : brl(t.lucro)}</strong><small>${t.semCusto ? `${t.semCusto} ${t.semCusto === 1 ? "venda ficou" : "vendas ficaram"} de fora, sem custo` : "Depois de custos e taxas"}</small></div>
      <div class="cx"><span>Margem</span><strong>${t.base > 0 ? pct(t.lucro / t.base) : "–"}</strong><small>Lucro sobre o faturamento</small></div>
      <div class="cx"><span>A receber</span><strong>${brl(t.receber)}</strong><small>Ticket médio: ${t.n ? brl(t.fat / t.n) : "–"}</small></div>
    </div>
    <div class="cx bloco"><h2>Faturamento por ${porMes ? "mês" : "dia"} (R$)</h2>${vs.length ? grafico(pts) + `<details><summary>Ver em tabela</summary><div class="rola"><table><tr><th>${porMes ? "Mês" : "Dia"}</th><th>Vendas</th><th>Faturamento</th><th>Lucro</th></tr>${pts.filter(p => p.n).map(p => `<tr><td>${p.rot}</td><td>${p.n}</td><td>${brl(p.fat)}</td><td>${val(p.lucro, !p.semCusto)}</td></tr>`).join("")}</table></div></details>` : `<p>Nenhuma venda neste período. Clique em Registrar venda para lançar a primeira.</p>`}</div>
    ${vs.length ? `<div class="cx bloco"><h2>Produtos mais vendidos</h2><div class="rola"><table><tr><th>Produto</th><th>Qtd.</th><th>Faturamento</th><th>Lucro</th><th>Margem</th></tr>${Object.values(prod).sort((a, b) => b.fat - a.fat).slice(0, 10).map(p => `<tr><td>${esc(p.nome)}</td><td>${p.q}</td><td>${brl(p.fat)}</td><td>${val(p.lucro, p.ok)}</td><td>${p.ok && p.fat > 0 ? pct(p.lucro / p.fat) : "–"}</td></tr>`).join("")}</table></div></div>
    <div class="cx bloco"><h2>Vendas do período</h2><div class="rola"><table><tr><th>Venda</th><th>Total</th><th>Lucro</th><th>Situação</th><th></th></tr>${vs.map(v => { const r = resumoVenda(v); return `<tr><td><b>${dataBR(v.data)}${v.cliente ? `, ${esc(v.cliente)}` : ""}</b><div class="det">${v.itens.map(i => `${i.q}x ${esc(i.nome)}${i.tam ? ` (${esc(i.tam)})` : ""}`).join(", ")}</div></td><td>${brl(r.fat)}<div class="det">${esc(v.forma)}</div></td><td>${val(r.lucro, r.completo)}</td><td>${v.pago ? "Pago" : `<button class="btn leve mini" data-pagar="${esc(v.id)}">Marcar como pago</button>`}</td><td><button class="btn leve mini" data-cancelar="${esc(v.id)}">Cancelar</button></td></tr>`; }).join("")}</table></div></div>` : ""}
    <div class="dois"><div class="cx"><h2>Estoque acabando</h2>${baixos.length ? `<div class="rola"><table>${baixos.slice(0, 12).map(([n, q]) => `<tr><td>${esc(n)}</td><td>${q ? `${q} ${q === 1 ? "unidade" : "unidades"}` : "Esgotado"}</td></tr>`).join("")}</table></div>${baixos.length > 12 ? `<p class="det">E mais ${baixos.length - 12}.</p>` : ""}` : "<p>Todos os produtos têm 3 unidades ou mais.</p>"}</div>
    <div class="cx"><h2>Dinheiro em estoque</h2><p><strong style="font:800 1.7rem var(--tit)">${brl(parado)}</strong></p><p class="det">Quanto você pagou pelo que ainda está guardado.${faltam ? ` ${faltam} ${faltam === 1 ? "produto está" : "produtos estão"} sem preço de custo e não ${faltam === 1 ? "entrou" : "entraram"} na conta.` : ""}</p></div></div>`;
  $("#per").onchange = e => { periodo = e.target.value; dashboard(); $("#per").focus(); };
  $("#novaVenda").onclick = registrarVenda;
  const g = $(".graf"), dica = $(".dica");
  if (g) {
    const ver = e => { const b = e.target.closest(".b"); if (!b) return dica.hidden = true; const p = pts[b.dataset.i], r = b.getBoundingClientRect(), c = g.getBoundingClientRect(); dica.textContent = `${p.rot}\n${brl(p.fat)} em ${p.n} ${p.n === 1 ? "venda" : "vendas"}${p.n && !p.semCusto ? `\nLucro: ${brl(p.lucro)}` : ""}`; dica.hidden = false; dica.style.left = Math.min(Math.max(r.left + r.width / 2 - c.left, 90), c.width - 90) + "px"; dica.style.top = c.height * .35 + "px"; };
    g.onpointerover = ver; g.addEventListener("focusin", ver); g.addEventListener("focusout", () => dica.hidden = true); g.onpointerleave = () => dica.hidden = true;
  }
}
let largura = innerWidth;
addEventListener("resize", () => { if (innerWidth !== largura) { largura = innerWidth; if (!$("#painel").hidden && !$("#aba-dash").hidden) dashboard(); } });
/* devolve cópias dos produtos com o estoque ajustado; sinal -1 vende, +1 devolve */
function mexerEstoque(itens, sinal) {
  const m = new Map();
  for (const i of itens) {
    const o = m.get(i.id) || PRODUTOS.find(p => p.id === i.id); if (!o) continue;
    const p = m.has(i.id) ? o : structuredClone(o);
    if (p.tamanhos && i.tam) p.tamanhos[i.tam] = (+p.tamanhos[i.tam] || 0) + sinal * i.q; else if (!p.tamanhos) p.estoque = (+p.estoque || 0) + sinal * i.q;
    m.set(i.id, p);
  }
  return m;
}
async function salvarVenda(id, venda, estoque) {
  const mud = {["vendas/" + id]:venda}; for (const [k, p] of estoque) mud["produtos/" + k] = p;
  await gravar(mud);
  VENDAS = VENDAS.filter(v => v.id !== id); if (venda) VENDAS.push(venda);
  PRODUTOS = PRODUTOS.map(p => estoque.get(p.id) || p); dashboard(); aviso();
}
$("#aba-dash").addEventListener("click", async e => {
  const b = e.target.closest("[data-pagar],[data-cancelar]"); if (!b) return;
  const v = VENDAS.find(x => x.id === (b.dataset.pagar || b.dataset.cancelar));
  if (b.dataset.cancelar && !b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = "Clique de novo para cancelar"; return; }
  b.disabled = true;
  try { b.dataset.pagar ? await salvarVenda(v.id, {...v, pago:true}, new Map()) : await salvarVenda(v.id, null, mexerEstoque(v.itens, 1)); } catch (x) { b.disabled = false; toast(x.message); }
});
function registrarVenda() {
  const ops = PRODUTOS.flatMap(p => p.tamanhos ? Object.entries(p.tamanhos).map(([t, n]) => ({p, t, n:+n || 0})) : [{p, t:"", n:+p.estoque || 0}]);
  const linha = () => `<div class="li"><label>Produto<select class="campo" data-c="op" required><option value="">Escolha</option>${ops.map((o, i) => `<option value="${i}" ${o.n ? "" : "disabled"}>${esc(o.p.nome)}${o.t ? `, ${esc(o.t)}` : ""} (${o.n ? o.n + " em estoque" : "esgotado"})</option>`).join("")}</select></label><label>Qtd.<input class="campo" data-c="q" type="number" min="1" value="1" required></label><label>Preço un.<input class="campo" data-c="v" inputmode="decimal" required></label><button type="button" class="x" data-c="tira" aria-label="Tirar item">×</button></div>`;
  $("#dVenda").innerHTML = `<h2>Registrar venda</h2><form class="form" id="fV"><div class="tudo" id="lis" style="display:grid;gap:12px">${linha()}</div><div class="tudo"><button type="button" class="btn leve mini" id="mais">Adicionar item</button></div>
    <label>Data<input class="campo" type="date" name="data" value="${hojeISO()}" max="${hojeISO()}" required></label><label>Cliente (opcional)<input class="campo" name="cliente" maxlength="80"></label>
    <label>Pagamento<select class="campo" name="forma"><option>Pix</option><option>Cartão</option><option>Dinheiro</option><option>Outro</option></select></label><label>Situação<select class="campo" name="pago"><option value="1">Pago</option><option value="">A receber</option></select></label>
    <label>Desconto (R$)<input class="campo" name="desconto" inputmode="decimal"></label><label>Taxas e outras despesas (R$)<input class="campo" name="despesas" inputmode="decimal"><small>Taxa do cartão, embalagem, frete pago por você</small></label>
    <div class="conta tudo" id="contaV" aria-live="polite"></div><p class="erro tudo" id="eV" role="alert"></p><div class="barra tudo" style="margin:0"><button class="btn">Salvar venda</button><button type="button" class="btn leve" id="cancV">Voltar</button></div></form>`;
  const f = $("#fV"), lis = $("#lis");
  const montar = () => ({itens:[...lis.children].filter(l => l.querySelector("[data-c=op]").value !== "").map(l => { const o = ops[l.querySelector("[data-c=op]").value]; return {id:o.p.id, nome:o.p.nome, tam:o.t, q:parseInt(l.querySelector("[data-c=q]").value) || 0, preco:num(l.querySelector("[data-c=v]").value), custo:custoDe(o.p.id)}; }), desconto:num(f.desconto.value), despesas:num(f.despesas.value)});
  const conta = () => { const v = montar(), r = resumoVenda(v); $("#contaV").innerHTML = !v.itens.length ? "Escolha um produto para ver o total e o lucro." : `Total: <b>${brl(r.fat)}</b>. ${r.completo ? `Lucro: <b class="${r.lucro < 0 ? "neg" : ""}">${brl(r.lucro)}</b>${r.fat > 0 ? `, margem de <b>${pct(r.lucro / r.fat)}</b>` : ""}` : "Cadastre o preço de custo antes de salvar, senão esta venda fica sem lucro calculado."}`; };
  lis.addEventListener("change", e => { if (e.target.dataset.c === "op" && e.target.value !== "") { e.target.closest(".li").querySelector("[data-c=v]").value = dinheiro(ops[e.target.value].p.preco); conta(); } });
  lis.addEventListener("click", e => { if (e.target.dataset.c === "tira" && lis.children.length > 1) { e.target.closest(".li").remove(); conta(); } });
  f.oninput = conta; conta(); $("#mais").onclick = () => { lis.insertAdjacentHTML("beforeend", linha()); lis.lastElementChild.querySelector("select").focus(); }; $("#cancV").onclick = () => $("#dVenda").close();
  f.onsubmit = async e => {
    e.preventDefault(); const erro = m => $("#eV").textContent = m, v = montar(), est = mexerEstoque(v.itens, -1);
    if (v.itens.some(i => !(i.preco > 0))) return erro("Confira o preço de cada item.");
    for (const p of est.values()) if (p.tamanhos ? Object.values(p.tamanhos).some(n => n < 0) : p.estoque < 0) return erro(`Não há estoque suficiente de ${p.nome}. Ajuste a quantidade ou o estoque do produto.`);
    if (v.desconto > resumoVenda(v).bruto) return erro("O desconto está maior que o total.");
    const b = f.querySelector(".barra .btn"); b.disabled = true;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try { if (f.data.value < intervalo()[0] || f.data.value > intervalo()[1]) periodo = "tudo"; await salvarVenda(id, {id, data:f.data.value, cliente:f.cliente.value.trim(), forma:f.forma.value, pago:!!f.pago.value, ...v}, est); $("#dVenda").close(); } catch (x) { b.disabled = false; erro(x.message); }
  };
  $("#dVenda").showModal();
}

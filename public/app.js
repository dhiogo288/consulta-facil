const form = document.querySelector("#form");
const q = document.querySelector("#q");
const classe = document.querySelector("#classe");
const state = document.querySelector("#state");
const results = document.querySelector("#results");
const searchButton = document.querySelector("#searchButton");

for (const button of document.querySelectorAll(".example")) {
  button.addEventListener("click", () => {
    q.value = button.textContent.trim();
    form.requestSubmit();
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const term = q.value.trim();
  if (term.length < 2) {
    showMessage("Digite pelo menos 2 caracteres para pesquisar.");
    return;
  }

  searchButton.disabled = true;
  searchButton.textContent = "Pesquisando...";
  state.className = "loading-state";
  state.textContent = "Consultando a base de marcas...";
  results.innerHTML = "";

  try {
    const url = `/api/marcas?q=${encodeURIComponent(term)}&classe=${encodeURIComponent(classe.value)}`;
    const response = await fetch(url, { headers: { accept: "application/json" } });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Não foi possível concluir a pesquisa.");
    renderResults(data);
  } catch (error) {
    showMessage(error.message || "Não foi possível realizar a pesquisa. Tente novamente.", true);
  } finally {
    searchButton.disabled = false;
    searchButton.innerHTML = 'Analisar nome <span aria-hidden="true">→</span>';
  }
});

function renderResults(data) {
  state.className = "results-heading";
  const exact = Array.isArray(data.exact) ? data.exact : [];
  const prefix = Array.isArray(data.prefix) ? data.prefix : [];
  const total = Number(data.total || 0);

  if (!total) {
    state.innerHTML = `<div class="result-title">Pesquisa: <strong>${escapeHtml(data.query)}</strong></div>`;
    results.innerHTML = `<div class="notice notice-neutral"><strong>Nenhum resultado nesta busca.</strong><p>Isso não significa que o nome esteja disponível. A pesquisa atual procura nomes iguais ou que começam com o termo informado. Faça também a consulta oficial no INPI.</p>${officialLink()}</div>`;
    return;
  }

  state.innerHTML = `<div class="result-title">Resultados para <strong>${escapeHtml(data.query)}</strong></div><div class="result-count">${total}${data.has_more ? "+" : ""} processo(s) exibido(s)</div>`;
  let html = `<div class="notice notice-warning"><strong>Importante:</strong> estes são resultados de uma pesquisa textual preliminar em uma base histórica. O início igual do nome não prova conflito, e a ausência de resultados não garante disponibilidade. Confira os processos no INPI.</div>`;

  if (exact.length) {
    html += `<section class="match-group"><div class="group-heading"><div><span class="group-kicker">ATENÇÃO PRIORITÁRIA</span><h2>Nome idêntico</h2></div><span class="group-count">${exact.length}</span></div><p class="group-description">Encontramos processos cujo nome normalizado coincide com o termo pesquisado.</p>${exact.map(renderCard).join("")}</section>`;
  }
  if (prefix.length) {
    html += `<section class="match-group"><div class="group-heading"><div><span class="group-kicker">PARA CONFERIR</span><h2>Mesmo início do nome</h2></div><span class="group-count">${prefix.length}</span></div><p class="group-description">Estes nomes começam com o termo pesquisado. A ferramenta ainda não avalia semelhança fonética ou jurídica.</p>${prefix.map(renderCard).join("")}</section>`;
  }
  if (data.has_more) html += `<p class="more-note">Há mais resultados. Refine a pesquisa escolhendo uma classe de atividade.</p>`;
  html += `<div class="next-step"><div><span class="group-kicker">PRÓXIMO PASSO</span><h2>Confirme os processos na fonte oficial</h2><p>Verifique a situação atual, o titular, a especificação e a classe de cada processo.</p></div>${officialLink()}</div>`;
  results.innerHTML = html;
}

function renderCard(item) {
  const classes = item.classe && item.classe !== "Não informada" ? item.classe : "Não informada";
  return `<article class="result-card"><div class="card-main"><h3>${escapeHtml(item.marca || "Marca sem título")}</h3><span class="match-label ${item.tipo_match === "exata" ? "match-exact" : "match-prefix"}">${item.tipo_match === "exata" ? "Nome idêntico" : "Mesmo início"}</span></div><div class="card-meta"><span>Processo <strong>${escapeHtml(item.numero || "Não informado")}</strong></span><span>Classe(s) <strong>${escapeHtml(classes)}</strong></span>${item.ano ? `<span>Ano <strong>${escapeHtml(item.ano)}</strong></span>` : ""}</div></article>`;
}

function officialLink() {
  return `<a class="official-link" href="https://busca.inpi.gov.br/pePI/" target="_blank" rel="noopener noreferrer">Consultar no INPI <span aria-hidden="true">↗</span></a>`;
}

function showMessage(message, isError = false) {
  state.className = isError ? "error-state" : "empty-state";
  state.textContent = message;
  results.innerHTML = "";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

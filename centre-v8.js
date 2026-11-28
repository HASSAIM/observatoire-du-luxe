"use strict";
const catalogue = window.catalogue;
const search = document.getElementById("query");
const topic = document.getElementById("topic");
const results = document.getElementById("results");
const count = document.getElementById("count");
const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
for (const name of [...new Set(catalogue.map(row => row[2]))].sort()) topic.add(new Option(name, name));
function renderCatalogue() {
  const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const visible = catalogue.filter(row => {
    const index = normalize(row.slice(0,5).join(" "));
    return (!topic.value || row[2] === topic.value) && terms.every(term => index.includes(term));
  });
  count.textContent = visible.length === 1 ? "1 jeu de données" : `${visible.length} jeux de données`;
  results.innerHTML = visible.map(([id,title,category,coverage,description,view,download,source]) => `<article id="${id}">
    <p class="eyebrow">${category}</p><h2>${title}</h2><p><strong>${coverage}</strong></p><p>${description}</p>
    <p class="catalogue-links"><a href="${view}">Étude</a><a href="${download}" download>CSV</a><a href="${source}">Source</a><a href="#${id}">Lien vers cette fiche</a></p></article>`).join("");
}
search.addEventListener("input", renderCatalogue);
topic.addEventListener("change", renderCatalogue);
document.getElementById("clear").addEventListener("click", () => {
  search.value = ""; topic.value = ""; renderCatalogue(); search.focus();
});
renderCatalogue();
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

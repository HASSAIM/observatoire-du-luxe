"use strict";
const catalogue = window.catalogue;
const search = document.getElementById("query");
const topic = document.getElementById("topic");
const resource = document.getElementById("resource");
const results = document.getElementById("results");
const count = document.getElementById("count");
const normalize = value => value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const vocabulary = {
  "joaillerie":"bijouterie bijoux 7113 joaillerie", "horlogerie":"montres watches horlogerie",
  "beaute":"parfum parfumerie cosmetiques beaute", "habillement":"vetement vêtements mode pret a porter habillement",
  "maroquinerie":"cuir sacs voyage maroquinerie", "douanes":"comext export import douanes",
  "marges":"marge rentabilite ebit marges", "saisonnalite":"decembre mensuel calendrier saisonnalite",
  "saint-laurent":"ysl yves saint laurent",
  "eurostat":"europe volume eurostat", "insee":"statistique france insee","fh":"suisse montres federation horlogerie",
};
const expanded = value => {
  const title=normalize(value);
  return title+" "+Object.entries(vocabulary).filter(([key])=>title.includes(normalize(key))).map(([,terms])=>normalize(terms)).join(" ");
};
for (const name of [...new Set(catalogue.map(row=>row[2]))].sort()) topic.add(new Option(name,name));
const rules = {tableau:row=>Boolean(row[5]),csv:row=>Boolean(row[6]),source:row=>/^https:\/\//.test(row[7])};
const sourcesLabel = url => /\.pdf(?:[?#]|$)|download-file/.test(url) ? "Document source" : "Source";
function renderCatalogue() {
  const phrase=normalize(search.value);
  const terms=phrase.split(" ").filter(Boolean);
  const visible=catalogue.map(row=>{
    if((topic.value && row[2]!==topic.value)||(resource.value&&!rules[resource.value](row))) return null;
    const name=normalize(row[1]), tags=expanded([row[2],row[8]||"",row[1]].join(" "));
    const rest=expanded([row[3],row[4],row[7]].join(" "));
    const rank=terms.map(t=>name.includes(t)?9:tags.includes(t)?5:rest.includes(t)?1:0);
    if(rank.includes(0)) return null;
    return {row,score:rank.reduce((a,b)=>a+b,0)+(phrase&&name.includes(phrase)?12:0)};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  count.textContent=visible.length===1?"1 résultat":visible.length+" résultats";
  results.innerHTML=visible.map(({row:[id,title,category,coverage,description,view,download,source]})=>'<article id="'+id+'"><p class="eyebrow">'+category+'</p><h2>'+title+'</h2><p><strong>'+coverage+'</strong></p><p>'+description+'</p><p class="catalogue-links">'+
    [view&&'<a href="'+view+'">Étude ou tableau</a>',download&&'<a href="'+download+'" download>CSV</a>',source&&'<a href="'+source+'">'+sourcesLabel(source)+'</a>','<a href="#'+id+'">Lien direct</a>'].filter(Boolean).join(" · ")+'</p></article>').join("") ||
    "<p>Aucun résultat. Essayez un code comme 7113, un nom comme Gucci ou retirez un filtre.</p>";
}
search.addEventListener("input",renderCatalogue);
topic.addEventListener("change",renderCatalogue);
resource.addEventListener("change",renderCatalogue);
document.getElementById("clear").addEventListener("click",()=>{
  search.value="";topic.value="";resource.value="";renderCatalogue();search.focus();
});
renderCatalogue();
if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());

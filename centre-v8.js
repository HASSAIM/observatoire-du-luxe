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
  const ignored=new Set("quel quels quelle quelles est sont ce que qui quoi combien comment ou quand de du des la le les l d un une au aux en a se t plus fort forte faible mois donne moi peux tu je veux pour sur par".split(" "));
  const equivalent={ventes:"ventes",vente:"ventes",exporte:"export",exportations:"export",exportation:"export",bijoux:"joaillerie",bijouterie:"joaillerie",montre:"horlogerie",montres:"horlogerie",vetements:"habillement",vetement:"habillement",allemand:"allemagne",mondial:"monde",mondiale:"monde",chiffre:"chiffre",affaires:"affaires"};
  const terms=phrase.split(" ").filter(t=>t&&!ignored.has(t)).map(t=>equivalent[t]||t);
  const countries=["france","allemagne","italie","suisse","espagne","belgique","autriche","japon","monde","europe","pays bas","etats unis"];
  const annualDates=phrase.match(/\b20[0-9]{2}\b/g)||[];
  const answer=document.getElementById("question-answer");
  const category=terms.includes("horlogerie")||terms.includes("joaillerie")?"Horlogerie et joaillerie":terms.includes("habillement")?"Habillement":terms.includes("maroquinerie")?"Maroquinerie":terms.some(t=>["beaute","parfumerie","parfum"].includes(t))?"Beauté":"";
  const namedCountries=countries.filter(c=>phrase.includes(c));
  const profile=window.exploration.markets.find(m=>m.geo==="France"&&m.category===category&&m.values.length===12&&m.values[0][0].length===2);
  const asksMonth=/\bmois\b/.test(phrase)&&/\b(fort|forts|faible|faibles|pic|haut|bas|meilleur|meilleurs|pire)\b/.test(phrase);
  const preciseWindow=!annualDates.length||(annualDates.length===2&&annualDates[0]==="2022"&&annualDates[1]==="2025");
  answer.innerHTML="";
  if(!topic.value&&!resource.value&&asksMonth&&profile&&preciseWindow&&namedCountries.every(c=>c==="france")&&!terms.includes("export")&&!/semaine|hebdomad|consommation/.test(phrase)) {
    const low=/\b(faible|faibles|bas|pire)\b/.test(phrase);
    const [month,val]=profile.values.reduce((a,b)=>(low?a[1]<b[1]:a[1]>b[1])?a:b);
    const name=new Intl.DateTimeFormat("fr-FR",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,Number(month)-1,1)));
    const format=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
    answer.innerHTML='<article class="panel"><h2>'+name+' · '+format.format(val)+' points</h2><p>France, '+profile.category+' · moyenne 2022–2025 des indices mensuels divisés par la moyenne de leur année. Toutes gammes.</p><p><a href="ETUDES-MARCHE.html#marche">Graphique et tableau</a> · <a href="data/classement-2022-2025.csv" download>Calcul (CSV)</a> · <a href="'+profile.source+'">Source Insee</a></p></article>';
  }
  const asksRevenue=/\b(chiffre d affaires|ca|ventes nettes|ventes au detail|ventes retail)\b/.test(phrase);
  const year=annualDates.length===1?annualDates[0]:"";
  const noFacets=!topic.value&&!resource.value;
  const canAnswer=noFacets&&asksRevenue&&year&&namedCountries.every(country=>country==="monde")&&!/consommation|semaine|estimation|prevision|ameriques|asie|suisse|afrique|region/.test(phrase);
  if(canAnswer) {
    const retail=/retail|au detail/.test(phrase), nine=/(?:neuf|9)(?: premiers)? mois|9m|janvier septembre/.test(phrase);
    const quarter=phrase.match(/\b(?:t([1-4])|([1-4])(?:er|e|eme)? trimestre)\b/);
    const ending=nine?"09-30":quarter?["03-31","06-30","09-30","12-31"][Number(quarter[1]||quarter[2])-1]:null;
    const rows=[...window.reperes.extra,...window.societes.extra];
    const groupChanel=/chanel limited|groupe chanel/.test(phrase);
    const found=groupChanel&&!ending&&!retail&&!/janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|trimestre|semestre|mensuel|mois/.test(phrase)?window.societes.group.rows.filter(r=>r.period===year+"-12-31").map(r=>({...r,name:"Chanel Limited",type:"groups",id:"chanel-limited",start:year+"-01-01",end:r.period})):
      ending?rows.filter(r=>phrase.includes(normalize(r.name))&&r.end===year+"-"+ending&&r.grain===(nine?"cumul":"trimestre")&&(r.kind==="Ventes nettes au détail de marque")===retail):[];
    const matched=found.some(r=>r.type==="groups"&&phrase.includes(normalize(r.name)))?found.filter(r=>r.type==="groups"):found;
    if(matched.length===1) {
      const r=matched[0],f=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
      const dates=new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
      const showDate=value=>dates.format(new Date(value+"T12:00:00Z")).replace(/^1 /,"1er ");
      const entity=r.type==="groups"?"GROUPES":"MARQUES";
      const file=window.reperes.extra.includes(r)?"moncler-groupe-marques-periodes.csv":"societes-chanel-prada.csv";
      answer.innerHTML='<article class="panel"><h2>'+r.name+' · '+f.format(r.value)+' '+(r.unit==="M EUR"?"M€":r.unit)+'</h2><p>'+(r.kind||"Chiffre d’affaires publié")+' · '+showDate(r.start)+' – '+showDate(r.end)+' · périmètre mondial de l’entreprise</p><p><a href="'+entity+'.html#'+r.id+'">Fiche</a> · <a href="data/'+file+'" download>CSV</a> · <a href="'+r.source+'">Publication officielle</a></p></article>';
    }
  }
  const code=terms.find(t=>Object.hasOwn(window.reperes.products,t));
  if(code&&!topic.value&&!resource.value&&!/consommation|semaine/.test(phrase)) {
    answer.innerHTML='<article class="panel"><h2>'+window.productLabels[code]+'</h2><details><summary>Périmètre douanier</summary><p>'+window.reperes.products[code]+'. Les flux peuvent comprendre des réexportations.</p></details><p><a href="ETUDES-MARCHE.html#douanes">Flux par pays et année</a> · <a href="data/douanes-comext.csv" download>Données</a> · <a href="'+window.reperes.nomenclature+'">Nomenclature officielle</a></p></article>';
  }
  const visible=catalogue.map(row=>{
    if((topic.value && row[2]!==topic.value)||(resource.value&&!rules[resource.value](row))) return null;
    const name=normalize(row[1]), tags=expanded([row[2],row[8]||"",row[1]].join(" "));
    const rest=expanded([row[3],row[4],row[7]].join(" "));
    if(namedCountries.length&&!namedCountries.every(c=>tags.includes(c)||rest.includes(c)))return null;
    if(annualDates.length&&!annualDates.every(y=>{
      if(rest.includes(y)||tags.includes(y))return true;
      const bounds=row[3].match(/(20[0-9]{2})[–-](20[0-9]{2})/);
      return bounds&&Number(y)>=Number(bounds[1])&&Number(y)<=Number(bounds[2]);
    })) return null;
    const rank=terms.map(t=>name.includes(t)?9:tags.includes(t)?5:rest.includes(t)?1:0);
    const words=terms.filter(t=>!/^20[0-9]{2}$/.test(t));
    const covered=words.filter(t=>name.includes(t)||tags.includes(t)||rest.includes(t)).length;
    if(words.length&&covered<Math.max(1,Math.ceil(words.length*.6))) return null;
    return {row,score:rank.reduce((a,b)=>a+b,0)+(phrase&&name.includes(phrase)?12:0)};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  if(phrase&&answer.innerHTML)window.revealResult(answer);
  count.textContent=visible.length===1?"1 document associé":visible.length?visible.length+" documents associés":"";
  results.innerHTML=visible.map(({row:[id,title,category,coverage,description,view,download,source]})=>'<article id="'+id+'"><p class="eyebrow">'+category+'</p><h2>'+title+'</h2><p><strong>'+coverage+'</strong></p><p>'+description+'</p><p class="catalogue-links">'+
    [view&&'<a href="'+view+'">Étude ou tableau</a>',download&&'<a href="'+download+'" download>CSV</a>',source&&'<a href="'+source+'">'+sourcesLabel(source)+'</a>','<a href="#'+id+'">Lien direct</a>'].filter(Boolean).join(" · ")+'</p></article>').join("") ||
    (answer.innerHTML?"":"<p>Aucun résultat. Essayez un code comme 7113, un nom comme Gucci ou retirez un filtre.</p>");
}
search.addEventListener("input",renderCatalogue);
topic.addEventListener("change",renderCatalogue);
resource.addEventListener("change",renderCatalogue);
document.getElementById("clear").addEventListener("click",()=>{
  search.value="";topic.value="";resource.value="";renderCatalogue();search.focus();
});
renderCatalogue();
if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());

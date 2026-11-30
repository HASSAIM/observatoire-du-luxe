"use strict";
(() => {
  const data=window.orvancePointRegions;
  const select=document.getElementById("region-company");
  const table=document.getElementById("region-rows");
  const scope=document.getElementById("region-scope");
  const official=document.getElementById("region-source");
  const number=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
  const rate=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2,signDisplay:"exceptZero"});
  const parse=value=>Number(value.replace(",","."));
  const ava=document.getElementById("region-ava");
  const initial=new URLSearchParams(location.search).get("entreprise");
  if([...select.options].some(option=>option.value===initial))select.value=initial;
  function render(){
    const rows=data.filter(row=>row.entite===select.value);
    scope.textContent=rows[0].perimetre+" · janvier à septembre 2025 et 2026.";
    official.href=rows[0].source;
    ava.hidden=select.value==="Moncler (marque)";
    ava.href="AVA.html#"+new URLSearchParams({q:"Compare les ventes par région de "+select.value+" sur les neuf premiers mois de 2026."});
    table.replaceChildren(...rows.map(row=>{
      const tr=document.createElement("tr");
      [
        row.region, number.format(parse(row.ventes_2025_m_eur))+" M€",number.format(parse(row.ventes_2026_m_eur))+" M€",
        rate.format(parse(row.variation_publiee_pct))+" %",rate.format(parse(row.variation_changes_constants_pct))+" %"
      ].forEach((value,index)=>{
        const cell=document.createElement(index?"td":"th");
        if(!index)cell.scope="row";
        cell.textContent=value;tr.append(cell);
      });
      return tr;
    }));
  }
  select.addEventListener("change",()=>{
    if(location.protocol!=="file:"){
      const url=new URL(location.href);
      url.searchParams.set("entreprise",select.value);
      history.replaceState(null,"",url);
    }
    render();
  });
  render();
})();

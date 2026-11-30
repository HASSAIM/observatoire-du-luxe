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
  const selectedRows=()=>data.filter(row=>row.entite===select.value);
  const selectionUrl=base=>{
    const url=new URL(base);
    url.searchParams.set("entreprise",select.value);
    return url;
  };
  document.getElementById("region-csv").addEventListener("click",()=>{
    const rows=selectedRows();
    const columns=Object.keys(rows[0]);
    const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
    const csv=[columns,...rows.map(row=>columns.map(key=>row[key]))].map(row=>row.map(quote).join(";")).join("\r\n");
    const file=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=file;
    a.download="orvance-ventes-regionales-"+select.value.toLowerCase().replace(/[^a-z]+/g,"-").replace(/-$/,"")+".csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(file),1000);
  });
  function render(){
    const rows=selectedRows();
    const share=selectionUrl(location.protocol==="file:"?
      "https://hassaim.github.io/observatoire-du-luxe/POINT-GROUPES.html":location.href);
    share.hash="point-regions";
    document.getElementById("region-share").href=share.href;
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
      const url=selectionUrl(location.href);
      history.replaceState(null,"",url);
    }
    render();
  });
  render();
})();

"use strict";
(() => {
  const key="orvance.carnet.v1";
  const max=30;
  const plain=value=>typeof value==="string";
  const scalar=value=>plain(value)&&value.length<=3000||typeof value==="number"&&Number.isFinite(value);
  const url=value=>{
    try{return plain(value)&&value.length<=3000&&new URL(value).protocol==="https:";}catch{return false;}
  };
  const valid=entry=>entry&&typeof entry==="object"&&plain(entry.id)&&/^[a-f0-9-]{36}$/.test(entry.id)&&
    plain(entry.title)&&entry.title.length<=120&&plain(entry.note)&&entry.note.length<=1600&&
    plain(entry.question)&&entry.question.length<=420&&plain(entry.permalink)&&entry.permalink.length<=2200&&entry.permalink.startsWith("AVA.html#q=")&&
    typeof entry.star==="boolean"&&plain(entry.savedAt)&&Number.isFinite(Date.parse(entry.savedAt))&&
    plain(entry.version)&&/^[a-f0-9]{64}$/.test(entry.version)&&
    Array.isArray(entry.highlights)&&entry.highlights.length<=32&&entry.highlights.every(scalar)&&
    Array.isArray(entry.limits)&&entry.limits.length<=32&&entry.limits.every(scalar)&&
    Array.isArray(entry.blocks)&&entry.blocks.length<=12&&entry.blocks.every(block=>block&&plain(block.title)&&plain(block.unit)&&
      Array.isArray(block.columns)&&block.columns.length<=20&&block.columns.every(scalar)&&
      Array.isArray(block.rows)&&block.rows.length<=400&&block.rows.every(row=>Array.isArray(row)&&row.length===block.columns.length&&row.every(scalar))&&
      Array.isArray(block.sources)&&block.sources.length<=18&&block.sources.every(url));
  function read(){
    const raw=JSON.parse(localStorage.getItem(key)||"[]");
    if(!Array.isArray(raw))throw Error("Carnet illisible.");
    return raw.filter(valid);
  }
  function write(entries){
    if(entries.length>max)throw Error("Le carnet accepte jusqu’à "+max+" analyses.");
    localStorage.setItem(key,JSON.stringify(entries));
  }
  const duplicate=(a,b)=>a.version===b.version&&a.permalink===b.permalink;
  window.orvanceCarnet={
    read,write,max,
    saveReport(report,request,shareLink){
      if(!/^[a-f0-9]{64}$/.test(report.version||"")||!report.blocks.length)throw Error("Version du rapport indisponible.");
      const entry={
        id:crypto.randomUUID(),title:request.question.slice(0,120),note:"",star:false,savedAt:new Date().toISOString(),
        version:report.version,question:request.question,permalink:"AVA.html"+new URL(shareLink,location.href).hash,
        highlights:report.highlights,limits:report.limits,blocks:report.blocks.map(block=>({
          title:block.title,unit:block.unit,columns:block.columns,rows:block.rows,
          sources:[block.source.view,block.source.csv,...(block.source.additionalCsv||[]),...block.source.official].filter(url)
        }))
      };
      if(!valid(entry))throw Error("Cette analyse dépasse les limites de taille du carnet. Utilise l’export du rapport.");
      const current=read();
      if(current.some(item=>duplicate(item,entry)))return false;
      write([entry,...current]);
      return true;
    },
    merge(serialized){
      const incoming=JSON.parse(serialized);
      if(incoming?.format!=="orvance-carnet-1"||!Array.isArray(incoming.entries)||incoming.entries.length>max||
        !incoming.entries.every(valid))throw Error("Ce fichier ne correspond pas à un carnet ORVANCE valide.");
      const current=read();
      const merged=[...current];
      for(const entry of incoming.entries){
        if(!merged.some(existing=>existing.id===entry.id||duplicate(existing,entry)))merged.push(entry);
      }
      write(merged);
      return merged.length-current.length;
    }
  };
})();

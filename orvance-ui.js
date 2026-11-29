"use strict";
window.productLabels=Object.freeze({
  "7113":"Bijoux en métaux précieux",
  "9101":"Montres à boîtier en métal précieux",
  "9102":"Autres montres",
});
window.revealResult=element=>{
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.classList.remove("result-enter");
  void element.offsetWidth;
  element.classList.add("result-enter");
};

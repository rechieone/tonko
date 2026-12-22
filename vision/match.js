// Сопоставление с примерами студии. Сходство не является вероятностью или гарантией результата.
function tonkoMatch(input, rows, normalized) {
  const category = id => ['mani','manigel','nails'].includes(id) ? 1 : ['pedi','pedigel'].includes(id) ? 2 : 0;
  const decode = s => normalized(Int8Array.from(atob(s),c=>c.charCodeAt(0)));
  const dot = (a,b) => a.reduce((sum,x,i)=>sum+x*b[i],0);
  const nearest = new Map();
  for (const [sample,id,cls,avg] of rows) {
    // Глобальное представление снимка и среднее по участкам изображения DINOv2.
    const score = .7 * dot(input.cls,decode(cls)) + .3 * dot(input.avg,decode(avg));
    if (!nearest.has(id) || score > nearest.get(id).score) nearest.set(id,{sample,id,score,group:category(id)});
  }
  const ranked = [...nearest.values()].sort((a,b)=>b.score-a.score);
  const best = ranked[0];
  const unknown = {kind:'unknown'};
  if (!best || !Number.isFinite(best.score) || best.score < .64) return unknown;
  const otherGroup = ranked.find(row=>row.group !== best.group);
  if (!otherGroup || best.score-otherGroup.score < .075) return unknown;

  const otherService = ranked.find(row=>row.group === best.group && row.id !== best.id);
  const gap = best.score - (otherService?.score || 0);
  // Мало эталонов. Если ближайшие процедуры почти одинаково похожи, уточняем выбор.
  const minGap = best.score > .988 ? .003 : best.group === 2 ? .045 : .022;
  if (best.id === 'bare' || best.score < .76 || gap < minGap) return {kind:'clarify', group:best.group};
  return {kind:'match',group:best.group,serviceId:best.id,sample:best.sample};
}
if (typeof module !== 'undefined') module.exports = tonkoMatch;

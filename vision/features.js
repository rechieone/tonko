// Общее преобразование для эталонов из портфолио и снимка посетителя.
function tonkoFeatures() {
  const side = 224, plane = side * side, width = 384;
  const mean = [.485,.456,.406], std = [.229,.224,.225];

  function crop(w, h) {
    const cw = Math.min(w, Math.round(h * 1.25)), ch = Math.min(h, Math.round(w * 1.25));
    return {left:Math.floor((w-cw)/2), top:Math.floor((h-ch)/2), width:cw, height:ch};
  }
  function quality(rgba) {
    let sum = 0, square = 0, edges = 0;
    const lum = new Float32Array(plane);
    for (let i = 0; i < plane; i++) {
      const light = .299*rgba[i*4] + .587*rgba[i*4+1] + .114*rgba[i*4+2];
      lum[i] = light;
      sum += light;
      square += light*light;
      if (i >= side && i % side !== 0) {
        edges += Math.abs(light-lum[i-side]) + Math.abs(light-lum[i-1]);
      }
    }
    return {contrast:Math.sqrt(Math.max(0,square/plane-(sum/plane)**2)),edge:edges/(2*plane)};
  }
  function normalized(data) {
    const norm = Math.sqrt(data.reduce((sum,x) => sum + x*x,0)) || 1;
    return Float32Array.from(data,x=>x/norm);
  }
  async function describe(ort,session,rgba) {
    const rgb = new Float32Array(plane*3);
    for (let c=0;c<3;c++) {
      for (let i=0;i<plane;i++) rgb[plane*c+i] = (rgba[4*i+c]/255 - mean[c]) / std[c];
    }
    const tensor = new ort.Tensor('float32',rgb,[1,3,side,side]);
    try {
      const {last_hidden_state:output} = await session.run({pixel_values:tensor});
      try {
        const tokens = output.data;
        const avg = new Float32Array(width);
        for (let i=width;i<tokens.length;i++) avg[i%width]+=tokens[i];
        return {cls:normalized(tokens.subarray(0,width)), avg:normalized(avg)};
      } finally { output.dispose(); }
    } finally { tensor.dispose(); }
  }
  return {side,crop,quality,describe,normalized};
}
if (typeof module !== 'undefined') module.exports = tonkoFeatures;

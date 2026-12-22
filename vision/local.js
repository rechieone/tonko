/* Локальная обработка. Ни файл, ни признаки снимка пользователя не передаются по сети. */
(() => {
  'use strict';
  const root = new URL('.',document.currentScript.src);
  let pending;
  function load(name) {
    return new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.src=new URL(name,root).href;
      const cleanup=()=>{ clearTimeout(timer); tag.remove(); };
      tag.onload=()=>{ cleanup(); resolve(); };
      tag.onerror=()=>{ cleanup(); reject(new Error('model-load')); };
      const timer=setTimeout(tag.onerror,90000);
      document.head.append(tag);
    });
  }
  function loadAssets() {
    if (!pending) pending=Promise.all([load('samples.js'),load('model.js')]).catch(error=>{
      pending=null;
      throw error;
    });
    return pending;
  }
  // Код выполняется в отдельном одноразовом Worker. После ответа его память освобождается.
  function runWorker() {
    const bytes = text => {
      if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
      const binary=atob(text);
      const result=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++) result[i]=binary.charCodeAt(i);
      return result;
    };
    async function decompress(value) {
      const stream = new Blob([bytes(value)]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    self.onmessage = async ({data}) => {
      // Для blob: нет относительных URL. WASM уже передан в wasmBinary.
      const moduleUrl=URL.createObjectURL(new Blob([data.module],{type:'text/javascript'}));
      const wrapper='import create from '+JSON.stringify(moduleUrl)+'; export default options => create({...options,locateFile:name=>name});';
      const url=URL.createObjectURL(new Blob([wrapper],{type:'text/javascript'}));
      try {
        ort.env.wasm.numThreads=1;
        ort.env.wasm.wasmPaths={mjs:url};
        ort.env.wasm.wasmBinary=await decompress(data.wasm);
        const model=await decompress(data.model);
        const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
        const F=tonkoFeatures();
        const features=await F.describe(ort,session,data.rgba);
        const result=tonkoMatch(features,data.samples,F.normalized);
        await session.release();
        self.postMessage(result);
      } catch { self.postMessage({kind:'error'}); }
      finally { URL.revokeObjectURL(url); URL.revokeObjectURL(moduleUrl); }
    };
  }
  function infer(rgba,signal) {
    const {library,module,wasm,model}=window.TonkoModel;
    const source=new Blob([library,'\n',tonkoFeatures.toString(),'\n',tonkoMatch.toString(),
      '\n(',runWorker.toString(),')();'],{type:'text/javascript'});
    const url=URL.createObjectURL(source);
    let worker;
    try { worker=new Worker(url); } finally { URL.revokeObjectURL(url); }
    let abort;
    return new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      worker.onerror=()=>reject(new Error('worker'));
      worker.onmessage=({data})=>data.kind==='error' ? reject(new Error('inference')) : resolve(data);
      worker.postMessage({module,wasm,model,rgba,samples:window.TonkoSamples},[rgba.buffer]);
    }).finally(()=>{ signal.removeEventListener('abort',abort); worker.terminate(); });
  }

  async function analyze(photo,signal,status) {
    const F=tonkoFeatures();
    const bitmap=await createImageBitmap(photo);
    let rgba;
    try {
      if (Math.min(bitmap.width,bitmap.height)<96) return {kind:'quality'};
      const box=F.crop(bitmap.width,bitmap.height);
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=F.side;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(bitmap,box.left,box.top,box.width,box.height,0,0,F.side,F.side);
      rgba=ctx.getImageData(0,0,F.side,F.side).data;
    } finally { bitmap.close(); }
    const quality=F.quality(rgba);
    if (quality.contrast<10 || quality.edge<1.05) return {kind:'quality'};
    signal.throwIfAborted();
    if (!pending) status('Загружаю модель для этого устройства…');
    await loadAssets();
    signal.throwIfAborted();
    status('Сравниваю фото с примерами студии…');
    // Ожидание файлов при первом запуске не расходует время самого распознавания.
    return infer(rgba,AbortSignal.any([signal,AbortSignal.timeout(27000)]));
  }
  window.TonkoVision=Object.freeze({analyze});
})();

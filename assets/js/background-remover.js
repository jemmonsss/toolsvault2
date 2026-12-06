(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fileInput = $('file-input'), dropZone = $('drop-zone'), canvas = $('result-canvas'), stage = $('canvas-stage');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colorInput = $('key-color'), toleranceInput = $('tolerance'), featherInput = $('feather');
  const image = new Image();
  const ANALYSIS_MAX_EDGE = 900, MAX_FILE_BYTES = 25 * 1024 * 1024, MAX_PIXELS = 25_000_000, MAX_SEEDS = 12;
  let originalPixels = null, maskCanvas = null, maskCtx = null, imageUrl = null;
  let analysisCanvas = null, analysisCtx = null, analysisPixels = null, lab = null, analysisWidth = 0, analysisHeight = 0;
  let removeCanvas = null, removeCtx = null, restoreCanvas = null, restoreCtx = null, restoreLayer = null, restoreLayerCtx = null;
  let backgroundSeeds = [], keepSeeds = [];
  let ready = false, originalMode = false, pickMode = false, drawing = false, drawMode = 'erase', selectionMode = 'background';
  let brushSize = 48, lastPoint = null, renderFrame = 0, processing = false;

  function setEnabled(enabled) {
    ['pick-color','tolerance','feather','erase-mode','restore-mode','brush-size','reset-mask','download-button','result-view','original-view','background-mode','keep-mode','smart-tolerance','smart-edge','undo-selection','clear-selection','color-mode','smart-mode'].forEach(id => { $(id).disabled = !enabled; });
  }
  function setStatus(message) { $('preview-status').textContent = message; }
  function hexRgb(hex) { return [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); }
  function rgbToLab(r, g, b) {
    const linear = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    r = linear(r); g = linear(g); b = linear(b);
    let x = (r * .4124564 + g * .3575761 + b * .1804375) / .95047;
    let y = (r * .2126729 + g * .7151522 + b * .0721750);
    let z = (r * .0193339 + g * .1191920 + b * .9503041) / 1.08883;
    const f = v => v > .008856451679 ? Math.cbrt(v) : 7.787037037 * v + 16 / 116;
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function makeLab(data, count) {
    const result = new Int16Array(count * 3);
    for (let p = 0, i = 0; p < count; p++, i += 4) {
      const v = rgbToLab(data[i], data[i + 1], data[i + 2]), j = p * 3;
      result[j] = Math.round(v[0] * 4); result[j + 1] = Math.round(v[1] * 4); result[j + 2] = Math.round(v[2] * 4);
    }
    return result;
  }
  function labDistance(a, b) {
    const i = a * 3, j = b * 3, dl = lab[i] - lab[j], da = lab[i + 1] - lab[j + 1], db = lab[i + 2] - lab[j + 2];
    return Math.sqrt(dl * dl + da * da + db * db) / 4;
  }
  function loadFile(file) {
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)) { alert('Please choose a PNG, JPG, WEBP, or GIF image.'); return; }
    if (file.size > MAX_FILE_BYTES) { alert('This image is larger than 25 MB. Choose a smaller file to continue.'); return; }
    const url = URL.createObjectURL(file), probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth * probe.naturalHeight > MAX_PIXELS) { URL.revokeObjectURL(url); alert('This image has more than 25 megapixels. Choose a smaller image so it can be edited smoothly.'); return; }
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = url; image.onload = () => initialize(file); image.onerror = () => alert('This image could not be opened. Try another file.'); image.src = url;
    };
    probe.onerror = () => { URL.revokeObjectURL(url); alert('This image could not be opened. Try another file.'); };
    probe.src = url;
  }
  function initialize(file) {
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const source = document.createElement('canvas'); source.width = canvas.width; source.height = canvas.height;
    const sourceCtx = source.getContext('2d', { willReadFrequently: true }); sourceCtx.drawImage(image, 0, 0);
    try { originalPixels = sourceCtx.getImageData(0, 0, canvas.width, canvas.height); }
    catch (_) { alert('Your browser could not read this image. Try exporting it as PNG or JPG and reopening it.'); return; }
    const scale = Math.min(1, ANALYSIS_MAX_EDGE / Math.max(canvas.width, canvas.height));
    analysisWidth = Math.max(1, Math.round(canvas.width * scale)); analysisHeight = Math.max(1, Math.round(canvas.height * scale));
    analysisCanvas = document.createElement('canvas'); analysisCanvas.width = analysisWidth; analysisCanvas.height = analysisHeight;
    analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true }); analysisCtx.drawImage(image, 0, 0, analysisWidth, analysisHeight);
    analysisPixels = analysisCtx.getImageData(0, 0, analysisWidth, analysisHeight); lab = makeLab(analysisPixels.data, analysisWidth * analysisHeight);
    maskCanvas = document.createElement('canvas'); maskCanvas.width = canvas.width; maskCanvas.height = canvas.height; maskCtx = maskCanvas.getContext('2d');
    removeCanvas = document.createElement('canvas'); restoreCanvas = document.createElement('canvas'); restoreLayer = document.createElement('canvas');
    [removeCanvas, restoreCanvas, restoreLayer].forEach(c => { c.width = canvas.width; c.height = canvas.height; });
    removeCtx = removeCanvas.getContext('2d'); restoreCtx = restoreCanvas.getContext('2d'); restoreLayerCtx = restoreLayer.getContext('2d');
    backgroundSeeds = []; keepSeeds = [];
    $('empty-state').hidden = true; canvas.hidden = false; stage.classList.add('has-image');
    $('file-info').hidden = false; $('file-name').textContent = file.name; $('image-dimensions').textContent = `${canvas.width.toLocaleString()} × ${canvas.height.toLocaleString()} px · selection preview ${analysisWidth} × ${analysisHeight}`;
    setEnabled(true); ready = true; originalMode = false; $('result-view').classList.add('active'); $('original-view').classList.remove('active');
    $('color-controls').hidden = true; setSelectionMode('background'); updateSeedCount(); resetKeyedMask(); render(); setStatus('TAP A BACKGROUND AREA');
  }
  function resetKeyedMask() {
    if (!ready) return;
    if (!$('color-controls').hidden) return resetColorMask();
    const count = analysisWidth * analysisHeight, data = maskCtx.createImageData(canvas.width, canvas.height);
    data.data.fill(255);
    maskCtx.putImageData(data, 0, 0); render();
  }
  function resetColorMask() {
    if (!ready) return;
    const color = hexRgb(colorInput.value), tolerance = Number(toleranceInput.value), feather = Number(featherInput.value);
    const data = maskCtx.createImageData(canvas.width, canvas.height), src = originalPixels.data, out = data.data;
    for (let i = 0; i < src.length; i += 4) {
      const dr = src[i] - color[0], dg = src[i+1] - color[1], db = src[i+2] - color[2];
      const distance = Math.sqrt(dr * dr + dg * dg + db * db);
      const alpha = feather === 0 ? (distance <= tolerance ? 0 : 255) : Math.round(smoothstep(tolerance, tolerance + feather, distance) * 255);
      out[i] = 255; out[i+1] = 255; out[i+2] = 255; out[i+3] = alpha;
    }
    maskCtx.putImageData(data, 0, 0); render();
  }
  function seedIndex(seed) { return Math.max(0, Math.min(analysisHeight - 1, seed.y)) * analysisWidth + Math.max(0, Math.min(analysisWidth - 1, seed.x)); }
  function floodSeeds(seeds, selected, colorLimit, edgeLimit) {
    const count = analysisWidth * analysisHeight, queue = new Int32Array(count), visited = new Uint8Array(count);
    for (const seed of seeds) {
      const start = seedIndex(seed);
      if (visited[start]) continue;
      const headLab = start * 3, seedLab = [lab[headLab], lab[headLab+1], lab[headLab+2]];
      let head = 0, tail = 0; queue[tail++] = start; visited[start] = 1;
      while (head < tail) {
        const p = queue[head++]; selected[p] = 1;
        const x = p % analysisWidth, y = (p / analysisWidth) | 0;
        const neighbors = [x > 0 ? p-1 : -1, x+1 < analysisWidth ? p+1 : -1, y > 0 ? p-analysisWidth : -1, y+1 < analysisHeight ? p+analysisWidth : -1];
        for (const q of neighbors) {
          if (q < 0 || visited[q]) continue;
          visited[q] = 1;
          const qi = q * 3, dl = lab[qi] - seedLab[0], da = lab[qi+1] - seedLab[1], db = lab[qi+2] - seedLab[2];
          const seedDistance = Math.sqrt(dl*dl + da*da + db*db) / 4;
          if (seedDistance > colorLimit || labDistance(p, q) > edgeLimit) continue;
          queue[tail++] = q;
        }
      }
    }
  }
  function rebuildSmartMask() {
    if (!ready || !$('color-controls').hidden || processing) return;
    processing = true; setStatus('CALCULATING SELECTION…');
    requestAnimationFrame(() => {
      try {
        const count = analysisWidth * analysisHeight, background = new Uint8Array(count), keep = new Uint8Array(count);
        const colorLimit = Number($('smart-tolerance').value), edgeLimit = Number($('smart-edge').value);
        floodSeeds(backgroundSeeds, background, colorLimit, edgeLimit);
        floodSeeds(keepSeeds, keep, colorLimit, edgeLimit);
        const smallMask = document.createElement('canvas'); smallMask.width = analysisWidth; smallMask.height = analysisHeight;
        const smallCtx = smallMask.getContext('2d'), pixels = smallCtx.createImageData(analysisWidth, analysisHeight);
        for (let p = 0, i = 0; p < count; p++, i += 4) { const alpha = background[p] && !keep[p] ? 0 : 255; pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = 255; pixels.data[i+3] = alpha; }
        smallCtx.putImageData(pixels, 0, 0); maskCtx.clearRect(0, 0, canvas.width, canvas.height); maskCtx.imageSmoothingEnabled = true; maskCtx.drawImage(smallMask, 0, 0, canvas.width, canvas.height);
        render(); setStatus(backgroundSeeds.length ? 'BACKGROUND SELECTION READY' : 'TAP A BACKGROUND AREA');
      } finally { processing = false; }
    });
  }
  function render() {
    if (!ready) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (originalMode) { ctx.drawImage(image, 0, 0); return; }
    ctx.drawImage(image, 0, 0); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(maskCanvas, 0, 0); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(removeCanvas, 0, 0); ctx.globalCompositeOperation = 'source-over';
    restoreLayerCtx.clearRect(0, 0, canvas.width, canvas.height); restoreLayerCtx.drawImage(image, 0, 0); restoreLayerCtx.globalCompositeOperation = 'destination-in'; restoreLayerCtx.drawImage(restoreCanvas, 0, 0); restoreLayerCtx.globalCompositeOperation = 'source-over'; ctx.drawImage(restoreLayer, 0, 0);
  }
  function scheduleRender() { if (!renderFrame) renderFrame = requestAnimationFrame(() => { renderFrame = 0; render(); }); }
  function setSelectionMode(mode) {
    selectionMode = mode; $('background-mode').classList.toggle('active', mode === 'background'); $('keep-mode').classList.toggle('active', mode === 'keep');
    $('background-mode').setAttribute('aria-pressed', String(mode === 'background')); $('keep-mode').setAttribute('aria-pressed', String(mode === 'keep'));
    setStatus(mode === 'background' ? 'TAP BACKGROUND AREAS' : 'TAP SUBJECT AREAS TO KEEP');
  }
  function setBrushMode(mode) {
    drawMode = mode; $('erase-mode').classList.toggle('active', mode === 'erase'); $('restore-mode').classList.toggle('active', mode === 'restore');
    $('erase-mode').setAttribute('aria-pressed', String(mode === 'erase')); $('restore-mode').setAttribute('aria-pressed', String(mode === 'restore'));
  }
  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }
  function addSeed(point) {
    const seed = { x: Math.max(0, Math.min(analysisWidth - 1, Math.floor(point.x * analysisWidth / canvas.width))), y: Math.max(0, Math.min(analysisHeight - 1, Math.floor(point.y * analysisHeight / canvas.height))) };
    const list = selectionMode === 'background' ? backgroundSeeds : keepSeeds;
    if (list.length >= MAX_SEEDS) { setStatus(`LIMIT REACHED · ${MAX_SEEDS} TAPS`; return; }
    list.push(seed); updateSeedCount(); rebuildSmartMask();
  }
  function updateSeedCount() {
    $('selection-count').textContent = `${backgroundSeeds.length} background tap${backgroundSeeds.length === 1 ? '' : 's'} · ${keepSeeds.length} keep tap${keepSeeds.length === 1 ? '' : 's'}`;
    $('undo-selection').disabled = !ready || (!backgroundSeeds.length && !keepSeeds.length); $('clear-selection').disabled = !ready || (!backgroundSeeds.length && !keepSeeds.length);
  }
  function paint(from, to) {
    if (!maskCtx || originalMode) return;
    const target = drawMode === 'erase' ? removeCtx : restoreCtx, opposite = drawMode === 'erase' ? restoreCtx : removeCtx;
    const width = brushSize; opposite.save(); opposite.lineCap = 'round'; opposite.lineWidth = width; opposite.clearRect(0,0,canvas.width,canvas.height); opposite.restore();
    // Clear only the stroke path from the opposing correction layer.
    opposite.save(); opposite.globalCompositeOperation = 'destination-out'; opposite.lineCap = 'round'; opposite.lineJoin = 'round'; opposite.lineWidth = width; opposite.beginPath(); opposite.moveTo(from.x,from.y); opposite.lineTo(to.x,to.y); opposite.stroke();
    if (from.x === to.x && from.y === to.y) { opposite.beginPath(); opposite.arc(to.x,to.y,width/2,0,Math.PI*2); opposite.fill(); } opposite.restore();
    target.save(); target.globalCompositeOperation = 'source-over'; target.strokeStyle = '#fff'; target.fillStyle = '#fff'; target.lineCap = 'round'; target.lineJoin = 'round'; target.lineWidth = width; target.beginPath(); target.moveTo(from.x,from.y); target.lineTo(to.x,to.y); target.stroke();
    if (from.x === to.x && from.y === to.y) { target.beginPath(); target.arc(to.x,to.y,width/2,0,Math.PI*2); target.fill(); } target.restore(); scheduleRender();
  }
  function setOriginal(show) {
    originalMode = show; $('result-view').classList.toggle('active', !show); $('original-view').classList.toggle('active', show);
    $('canvas-cursor').hidden = show; setStatus(show ? 'ORIGINAL IMAGE' : 'IMAGE PREVIEW'); render();
  }

  fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); fileInput.value = ''; });
  ['dragenter','dragover'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); dropZone.classList.add('drag-over'); }));
  ['dragleave','drop'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); dropZone.classList.remove('drag-over'); }));
  dropZone.addEventListener('drop', event => loadFile(event.dataTransfer.files[0]));
  $('clear-image').addEventListener('click', () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl); imageUrl = null; ready = false; originalPixels = null; maskCanvas = null; analysisPixels = lab = null; backgroundSeeds = []; keepSeeds = []; canvas.hidden = true; canvas.width = canvas.height = 0;
    $('empty-state').hidden = false; $('file-info').hidden = true; $('image-dimensions').textContent = 'Supports images up to 25 MB'; stage.classList.remove('has-image'); setEnabled(false); setStatus('IMAGE PREVIEW'); $('canvas-cursor').hidden = true; updateSeedCount();
  });
  $('background-mode').addEventListener('click', () => setSelectionMode('background')); $('keep-mode').addEventListener('click', () => setSelectionMode('keep'));
  $('smart-tolerance').addEventListener('input', () => { $('smart-tolerance-value').textContent = $('smart-tolerance').value; rebuildSmartMask(); });
  $('smart-edge').addEventListener('input', () => { $('smart-edge-value').textContent = $('smart-edge').value; rebuildSmartMask(); });
  $('undo-selection').addEventListener('click', () => { if (selectionMode === 'background' && backgroundSeeds.length) backgroundSeeds.pop(); else if (selectionMode === 'keep' && keepSeeds.length) keepSeeds.pop(); else if (backgroundSeeds.length) backgroundSeeds.pop(); else keepSeeds.pop(); updateSeedCount(); rebuildSmartMask(); });
  $('clear-selection').addEventListener('click', () => { backgroundSeeds = []; keepSeeds = []; removeCtx.clearRect(0,0,canvas.width,canvas.height); restoreCtx.clearRect(0,0,canvas.width,canvas.height); updateSeedCount(); rebuildSmartMask(); });
  $('color-mode').addEventListener('click', () => { $('color-controls').hidden = false; $('selection-section').hidden = true; resetColorMask(); setStatus('COLOR KEY PREVIEW'); });
  $('smart-mode').addEventListener('click', () => { $('color-controls').hidden = true; $('selection-section').hidden = false; backgroundSeeds = []; keepSeeds = []; removeCtx.clearRect(0,0,canvas.width,canvas.height); restoreCtx.clearRect(0,0,canvas.width,canvas.height); updateSeedCount(); rebuildSmartMask(); });
  colorInput.addEventListener('input', () => { $('color-hex').textContent = colorInput.value.toUpperCase(); resetColorMask(); });
  toleranceInput.addEventListener('input', () => { $('tolerance-value').textContent = toleranceInput.value; resetColorMask(); });
  featherInput.addEventListener('input', () => { $('feather-value').textContent = featherInput.value; resetColorMask(); });
  $('pick-color').addEventListener('click', () => { pickMode = true; canvas.classList.add('pick-mode'); setStatus('CLICK A COLOR TO REMOVE'); });
  canvas.addEventListener('pointerdown', event => {
    if (!ready || processing) return; event.preventDefault(); const point = pointFromEvent(event);
    if (pickMode) { const x = Math.max(0,Math.min(canvas.width-1,Math.floor(point.x))), y = Math.max(0,Math.min(canvas.height-1,Math.floor(point.y))), p = originalPixels.data, i = (y*canvas.width+x)*4; colorInput.value = '#' + [p[i],p[i+1],p[i+2]].map(v=>v.toString(16).padStart(2,'0')).join(''); $('color-hex').textContent=colorInput.value.toUpperCase(); pickMode=false; canvas.classList.remove('pick-mode'); resetColorMask(); return; }
    if (!$('selection-section').hidden) { addSeed(point); return; }
    if (originalMode) return; drawing = true; lastPoint = point; canvas.setPointerCapture(event.pointerId); paint(point,point);
  });
  canvas.addEventListener('pointermove', event => {
    if (!ready) return; const cursor = $('canvas-cursor'), rect = canvas.getBoundingClientRect();
    if (!originalMode && $('selection-section').hidden) { cursor.hidden = false; cursor.style.left = `${event.clientX-rect.left}px`; cursor.style.top = `${event.clientY-rect.top}px`; cursor.style.width = `${brushSize*rect.width/canvas.width}px`; cursor.style.height = `${brushSize*rect.width/canvas.width}px`; }
    if (drawing) { const point = pointFromEvent(event); paint(lastPoint,point); lastPoint=point; }
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => canvas.addEventListener(type, () => { drawing=false; lastPoint=null; }));
  $('erase-mode').addEventListener('click', () => setBrushMode('erase')); $('restore-mode').addEventListener('click', () => setBrushMode('restore'));
  $('brush-size').addEventListener('input', () => { brushSize=Number($('brush-size').value); $('brush-value').textContent=`${brushSize} px`; });
  $('reset-mask').addEventListener('click', () => { backgroundSeeds=[]; keepSeeds=[]; removeCtx.clearRect(0,0,canvas.width,canvas.height); restoreCtx.clearRect(0,0,canvas.width,canvas.height); updateSeedCount(); if ($('color-controls').hidden) rebuildSmartMask(); else resetColorMask(); });
  $('result-view').addEventListener('click', () => setOriginal(false)); $('original-view').addEventListener('click', () => setOriginal(true));
  $('download-button').addEventListener('click', () => {
    if (!ready) return; if (originalMode) setOriginal(false);
    canvas.toBlob(blob => { if (!blob) { alert('Could not export this image. Try a smaller image or another browser.'); return; }
      const link=document.createElement('a'), name=$('file-name').textContent; link.href=URL.createObjectURL(blob); link.download=`${name.replace(/\.[^.]+$/,'') || 'image'}-transparent.png`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    },'image/png');
  });
  canvas.addEventListener('pointerleave', () => { if (!drawing) $('canvas-cursor').hidden=true; });
  stage.addEventListener('pointerenter', () => { if (ready && !originalMode && $('selection-section').hidden) $('canvas-cursor').hidden=false; });
  $('color-hex').textContent=colorInput.value.toUpperCase(); $('smart-tolerance-value').textContent=$('smart-tolerance').value; $('smart-edge-value').textContent=$('smart-edge').value;
})();

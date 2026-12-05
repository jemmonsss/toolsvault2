(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fileInput = $('file-input'), dropZone = $('drop-zone'), canvas = $('result-canvas'), stage = $('canvas-stage');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colorInput = $('key-color'), toleranceInput = $('tolerance'), featherInput = $('feather');
  const image = new Image();
  let originalPixels = null, maskCanvas = null, maskCtx = null, imageUrl = null;
  let ready = false, originalMode = false, pickMode = false, drawing = false, drawMode = 'erase';
  let brushSize = 48, lastPoint = null, renderFrame = 0;
  const MAX_FILE_BYTES = 25 * 1024 * 1024, MAX_PIXELS = 25_000_000;

  function setEnabled(enabled) {
    ['pick-color','tolerance','feather','erase-mode','restore-mode','brush-size','reset-mask','download-button','result-view','original-view'].forEach(id => { $(id).disabled = !enabled; });
  }
  function setStatus(message) { $('preview-status').textContent = message; }
  function hexRgb(hex) { return [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); }

  function loadFile(file) {
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)) { alert('Please choose a PNG, JPG, WEBP, or GIF image.'); return; }
    if (file.size > MAX_FILE_BYTES) { alert('This image is larger than 25 MB. Choose a smaller file to continue.'); return; }
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      const pixels = probe.naturalWidth * probe.naturalHeight;
      if (pixels > MAX_PIXELS) { URL.revokeObjectURL(url); alert('This image has more than 25 megapixels. Choose a smaller image so it can be edited smoothly.'); return; }
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = url; image.src = url;
      image.onload = () => initialize(file);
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
    maskCanvas = document.createElement('canvas'); maskCanvas.width = canvas.width; maskCanvas.height = canvas.height;
    maskCtx = maskCanvas.getContext('2d');
    $('empty-state').hidden = true; canvas.hidden = false; stage.classList.add('has-image');
    $('file-info').hidden = false; $('file-name').textContent = file.name; $('image-dimensions').textContent = `${canvas.width.toLocaleString()} × ${canvas.height.toLocaleString()} px`;
    setEnabled(true); ready = true; originalMode = false; $('result-view').classList.add('active'); $('original-view').classList.remove('active');
    resetKeyedMask(); render(); setStatus('IMAGE PREVIEW');
  }

  function resetKeyedMask() {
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

  function render() {
    if (!ready) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (originalMode) ctx.drawImage(image, 0, 0);
    else { ctx.drawImage(image, 0, 0); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(maskCanvas, 0, 0); ctx.globalCompositeOperation = 'source-over'; }
  }
  function scheduleRender() { if (!renderFrame) renderFrame = requestAnimationFrame(() => { renderFrame = 0; render(); }); }
  function setMode(mode) {
    drawMode = mode; $('erase-mode').classList.toggle('active', mode === 'erase'); $('restore-mode').classList.toggle('active', mode === 'restore');
    $('erase-mode').setAttribute('aria-pressed', String(mode === 'erase')); $('restore-mode').setAttribute('aria-pressed', String(mode === 'restore'));
  }
  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }
  function paint(from, to) {
    if (!maskCtx || originalMode) return;
    maskCtx.save(); maskCtx.lineCap = 'round'; maskCtx.lineJoin = 'round'; maskCtx.lineWidth = brushSize;
    maskCtx.globalCompositeOperation = drawMode === 'erase' ? 'destination-out' : 'source-over';
    maskCtx.strokeStyle = drawMode === 'erase' ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,1)';
    maskCtx.fillStyle = '#fff';
    maskCtx.beginPath(); maskCtx.moveTo(from.x, from.y); maskCtx.lineTo(to.x, to.y); maskCtx.stroke();
    if (from.x === to.x && from.y === to.y) { maskCtx.beginPath(); maskCtx.arc(to.x,to.y,brushSize/2,0,Math.PI*2); maskCtx.fill(); }
    maskCtx.restore(); scheduleRender();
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
    if (imageUrl) URL.revokeObjectURL(imageUrl); imageUrl = null; ready = false; originalPixels = null; maskCanvas = null; canvas.hidden = true; canvas.width = canvas.height = 0;
    $('empty-state').hidden = false; $('file-info').hidden = true; $('image-dimensions').textContent = 'Supports images up to 25 MB'; stage.classList.remove('has-image'); setEnabled(false); setStatus('IMAGE PREVIEW'); $('canvas-cursor').hidden = true;
  });
  colorInput.addEventListener('input', () => { $('color-hex').textContent = colorInput.value.toUpperCase(); resetKeyedMask(); });
  toleranceInput.addEventListener('input', () => { $('tolerance-value').textContent = toleranceInput.value; resetKeyedMask(); });
  featherInput.addEventListener('input', () => { $('feather-value').textContent = featherInput.value; resetKeyedMask(); });
  $('pick-color').addEventListener('click', () => { pickMode = true; canvas.classList.add('pick-mode'); setStatus('CLICK A COLOR TO REMOVE'); });
  canvas.addEventListener('pointerdown', event => {
    if (!ready) return; event.preventDefault();
    const point = pointFromEvent(event);
    if (pickMode) {
      const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(point.x))), y = Math.max(0, Math.min(canvas.height - 1, Math.floor(point.y)));
      const p = originalPixels.data, i = (y * canvas.width + x) * 4;
      colorInput.value = '#' + [p[i],p[i+1],p[i+2]].map(v => v.toString(16).padStart(2,'0')).join(''); $('color-hex').textContent = colorInput.value.toUpperCase(); pickMode = false; canvas.classList.remove('pick-mode'); setStatus('IMAGE PREVIEW'); resetKeyedMask(); return;
    }
    if (originalMode) return;
    drawing = true; lastPoint = point; canvas.setPointerCapture(event.pointerId); paint(point, point);
  });
  canvas.addEventListener('pointermove', event => {
    if (!ready) return;
    const cursor = $('canvas-cursor'), rect = canvas.getBoundingClientRect();
    if (!originalMode && !pickMode) { cursor.hidden = false; cursor.style.left = `${event.clientX - rect.left}px`; cursor.style.top = `${event.clientY - rect.top}px`; cursor.style.width = `${brushSize * rect.width / canvas.width}px`; cursor.style.height = `${brushSize * rect.width / canvas.width}px`; }
    if (drawing) { const point = pointFromEvent(event); paint(lastPoint, point); lastPoint = point; }
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => canvas.addEventListener(type, () => { drawing = false; lastPoint = null; }));
  $('erase-mode').addEventListener('click', () => setMode('erase')); $('restore-mode').addEventListener('click', () => setMode('restore'));
  $('brush-size').addEventListener('input', () => { brushSize = Number($('brush-size').value); $('brush-value').textContent = `${brushSize} px`; });
  $('reset-mask').addEventListener('click', resetKeyedMask);
  $('result-view').addEventListener('click', () => setOriginal(false)); $('original-view').addEventListener('click', () => setOriginal(true));
  $('download-button').addEventListener('click', () => {
    if (!ready) return;
    const wasOriginal = originalMode; if (wasOriginal) setOriginal(false);
    canvas.toBlob(blob => {
      if (!blob) { alert('Could not export this image. Try a smaller image or another browser.'); return; }
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `${(fileInput.files[0]?.name || $('file-name').textContent).replace(/\.[^.]+$/, '') || 'image'}-transparent.png`;
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');
  });
  canvas.addEventListener('pointerleave', () => { if (!drawing) $('canvas-cursor').hidden = true; });
  stage.addEventListener('pointerenter', () => { if (ready && !originalMode && !pickMode) $('canvas-cursor').hidden = false; });
  $('color-hex').textContent = colorInput.value.toUpperCase();
})();

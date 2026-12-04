/* Local photo editor: all transformations occur before upload. */
window.editTradePhoto = async function(source) {
  const img = new Image();
  if (typeof source === 'string') img.crossOrigin = 'anonymous';
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    img.src = url;
    await img.decode();
    return await new Promise((resolve, reject) => {
      const dialog = document.createElement('dialog');
      dialog.className = 'trade-photo-dialog';
      dialog.innerHTML = `<div class="dialog-caption"><span>TradeIt — Photo Editor</span><button type="button" data-cancel aria-label="Close">×</button></div><div class="trade-photo-body"><canvas aria-label="Live crop preview"></canvas><div class="trade-photo-controls"><label>Aspect ratio<select data-ratio><option value="original">Original</option><option value="free">Freeform</option><option value="1">1:1</option><option value="1.3333333333">4:3</option><option value="1.7777777778">16:9</option><option value="0.75">3:4</option></select></label><label data-free hidden>Custom width / height<input type="number" min="0.1" max="10" step="0.1" value="1" data-custom></label><label>Zoom<input type="range" min="1" max="4" step="0.01" value="1" data-zoom></label><label>Horizontal position<input type="range" min="0" max="1" step="0.01" value="0.5" data-x></label><label>Vertical position<input type="range" min="0" max="1" step="0.01" value="0.5" data-y></label></div><div class="trade-photo-actions"><button type="button" class="xp-button" data-rotate>Rotate 90°</button><button type="button" class="xp-button" data-reset>Reset</button><button type="button" class="xp-button" data-cancel>Cancel</button><button type="button" class="xp-button blue" data-apply>Apply changes</button></div><p role="status" data-message></p></div>`;
      document.body.append(dialog);
      const q = s => dialog.querySelector(s), canvas = q('canvas');
      let angle = 0, finished = false;
      const rotated = document.createElement('canvas');
      function draw(maxSize, target) {
        const sw = rotated.width, sh = rotated.height;
        const value = q('[data-ratio]').value;
        const ratio = value === 'original' ? sw/sh : value === 'free' ? Math.max(.1, Math.min(10, Number(q('[data-custom]').value)||1)) : Number(value);
        const zoom = Number(q('[data-zoom]').value);
        const w = Math.min(sw, sh*ratio)/zoom, h = w/ratio;
        const x = (sw-w)*Number(q('[data-x]').value), y = (sh-h)*Number(q('[data-y]').value);
        const scale = Math.min(1, maxSize/Math.max(w,h));
        target.width = Math.max(1, Math.round(w*scale)); target.height = Math.max(1, Math.round(h*scale));
        const ctx = target.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,target.width,target.height);
        ctx.drawImage(rotated,x,y,w,h,0,0,target.width,target.height);
      }
      function refresh() { q('[data-free]').hidden = q('[data-ratio]').value !== 'free'; draw(800,canvas); }
      function rotate() {
        const scale = Math.min(1, 3840/Math.max(img.naturalWidth,img.naturalHeight));
        const w = Math.max(1,Math.round(img.naturalWidth*scale)), h = Math.max(1,Math.round(img.naturalHeight*scale));
        rotated.width = angle%180 ? h : w; rotated.height = angle%180 ? w : h;
        const ctx = rotated.getContext('2d'); ctx.translate(rotated.width/2,rotated.height/2); ctx.rotate(angle*Math.PI/180); ctx.drawImage(img,-w/2,-h/2,w,h); refresh();
      }
      function finish(result) { if(finished)return; finished=true; dialog.close(); dialog.remove(); resolve(result); }
      dialog.addEventListener('cancel', e=>{e.preventDefault();finish(null);});
      dialog.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>finish(null));
      dialog.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',refresh));
      q('[data-rotate]').onclick=()=>{angle=(angle+90)%360;rotate();};
      q('[data-reset]').onclick=()=>{angle=0;q('[data-ratio]').value='original';q('[data-custom]').value=1;q('[data-zoom]').value=1;q('[data-x]').value=.5;q('[data-y]').value=.5;rotate();};
      q('[data-apply]').onclick=()=>{const button=q('[data-apply]');button.disabled=true;try{const out=document.createElement('canvas');draw(1920,out);out.toBlob(blob=>{if(blob)finish(new File([blob],'edited-photo.jpg',{type:'image/jpeg'}));else{button.disabled=false;q('[data-message]').textContent='Could not save photo.';}},'image/jpeg',.9);}catch(err){button.disabled=false;q('[data-message]').textContent=err.message;}};
      try {rotate();dialog.showModal();}catch(err){dialog.remove();reject(err);}
    });
  } finally { if(typeof source !== 'string') URL.revokeObjectURL(url); }
};
window.attachUploadPhotoEditor = function(input, form) {
  let entries = [], urls = [];
  const gallery = document.createElement('div'); gallery.className='trade-upload-gallery';
  input.closest('label').after(gallery);
  const clear = ()=>{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];};
  function render(){clear();gallery.replaceChildren();entries.forEach((entry,i)=>{const card=document.createElement('div'); const image=document.createElement('img');image.src=URL.createObjectURL(entry.file);urls.push(image.src);image.alt=`Photo ${i+1}`;const button=document.createElement('button');button.type='button';button.className='xp-button';button.textContent=`Edit photo ${i+1}`;button.onclick=async()=>{try{const result=await editTradePhoto(entry.original);if(result){entry.file=result;render();}}catch(err){form.querySelector('#formMessage').textContent=err.message;}};const reset=document.createElement('button');reset.type='button';reset.className='xp-button';reset.textContent='Restore';reset.onclick=()=>{entry.file=entry.original;render();};card.append(image,button,reset);gallery.append(card);});}
  input.addEventListener('change',()=>{entries=[...input.files].map(file=>({file,original:file}));render();});
  document.querySelector('#modal').addEventListener('close',clear,{once:true});
  return ()=>entries.map(e=>e.file);
};
document.addEventListener('click', event => {
  const image = event.target.closest('.item-photo');
  if (!image) return;
  const dialog = document.createElement('dialog');
  dialog.style.cssText='padding:12px;background:#ece9d8;border:2px solid #245edb;max-width:96vw;max-height:96vh;';
  const photo = document.createElement('img'); photo.src=image.src;photo.alt=image.alt;photo.style.cssText='display:block;max-width:88vw;max-height:80vh;width:auto;height:auto;object-fit:contain;margin:auto;';
  const close=document.createElement('button');close.className='xp-button';close.textContent='Close';close.onclick=()=>dialog.close();dialog.append(photo,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
});

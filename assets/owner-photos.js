(() => {
  if (window.MS_ACCT?.u !== 'owner' || !window.MS_API) return;
  const list = document.getElementById('ms-u-body');
  if (!list) return;
  const endpoint = window.MS_API + 'profile';
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','photo-title');
  dialog.style.cssText = 'width:min(390px,92vw);margin:auto;padding:24px;border-radius:24px;border:1px solid var(--dg-edge,#8886);background:var(--au-solid,#161920);color:var(--au-ink,#fff);box-shadow:0 22px 90px #0007;text-align:center';
  dialog.innerHTML = '<h2 id="photo-title" style="font-size:20px;margin:0 0 16px"></h2><img hidden alt="Profile photo" width="140" height="140" style="object-fit:cover;border-radius:50%;border:2px solid var(--dg-gold,#c59e60)"><p role="status" style="margin:12px 0"></p><input type="file" hidden accept="image/png,image/jpeg,image/webp"><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="ct-btn ghost">Cancel</button><button type="button" class="ct-btn ghost">Choose photo</button><button type="button" class="ct-btn">Save photo</button></div>';
  document.body.append(dialog);
  const [cancel,choose,save] = dialog.querySelectorAll('button');
  const file = dialog.querySelector('input'), img = dialog.querySelector('img'), status = dialog.querySelector('p');
  let key, revision = 0, draft, busy = false;
  function controls(loading) {
    choose.disabled = loading;
    cancel.disabled = busy;
    save.disabled = loading || !draft;
  }
  function preview(photo) {
    img.hidden = !photo;
    if (photo) img.src = photo;
    else img.removeAttribute('src');
  }
  async function request(target, photo) {
    const r = await fetch(endpoint + (photo ? '' : '?memberPhoto=' + encodeURIComponent(target)), {
      credentials:'same-origin', cache:'no-store',
      ...(photo ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({memberPhoto:target,photo})} : {})
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Could not access this profile.');
    return data;
  }
  async function openPhoto(target) {
    const id = ++revision;
    key = target; draft = null; file.value = ''; preview(null); controls(true);
    dialog.querySelector('h2').textContent = 'Profile photo · ' + key;
    status.textContent = 'Loading photo…'; cancel.textContent = 'Cancel';
    dialog.showModal();
    try {
      const data = await request(target);
      if (id !== revision) return;
      preview(data.photo);
      status.textContent = data.photo ? 'Current photo' : 'No profile photo yet';
      controls(false);
    } catch (err) { if (id === revision) status.textContent = err.message; }
  }
  cancel.onclick = () => dialog.close();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => { ++revision; draft = null; file.value = ''; preview(null); };
  choose.onclick = () => file.click();
  file.onchange = async () => {
    const input = file.files[0], id = revision;
    if (!input) return;
    draft = null; controls(true);
    try {
      if (input.size > 12000000 || !['image/png','image/jpeg','image/webp'].includes(input.type)) throw new Error('Choose a JPEG, PNG or WebP up to 12 MB.');
      const pic = await createImageBitmap(input);
      if (id !== revision) { pic.close(); return; }
      const side = Math.min(pic.width,pic.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.min(512,side);
      canvas.getContext('2d').drawImage(pic,(pic.width-side)/2,(pic.height-side)/2,side,side,0,0,canvas.width,canvas.height);
      pic.close();
      for (const quality of [.92,.82,.68,.5]) {
        const data = canvas.toDataURL('image/jpeg',quality);
        if (data.length <= 160000) { draft = data; break; }
      }
      if (!draft) throw new Error('Please choose a smaller photo.');
      preview(draft); status.textContent = 'New photo for ' + key;
    } catch (e) { if (id === revision) status.textContent = e.message; }
    finally { if (id === revision) controls(false); }
  };
  save.onclick = async () => {
    if (!draft || busy) return;
    busy = true; controls(true); status.textContent = 'Saving…';
    try {
      await request(key,draft);
      const stored = await request(key);
      if (stored.photo !== draft) throw new Error('Could not verify the saved photo. Reopen to check.');
      status.textContent = 'Photo saved for ' + key;
      cancel.textContent = 'Done'; draft = null;
    } catch (e) { status.textContent = e.message; }
    finally { busy = false; controls(false); }
  };
  function render() {
    for (const row of list.querySelectorAll('tr[data-u]:not(.u-off)')) {
      if (row.dataset.u === 'owner' || row.querySelector('.owner-photo')) continue;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'owner-photo'; btn.textContent = 'Edit photo';
      btn.setAttribute('aria-label','Edit photo for ' + row.dataset.u);
      btn.onclick = e => { e.stopPropagation(); openPhoto(row.dataset.u); };
      row.lastElementChild.append(btn);
    }
  }
  new MutationObserver(render).observe(list,{childList:true});
  render();
})();

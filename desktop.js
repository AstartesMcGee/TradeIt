const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
let items=[],saved=read('barter-saved',[]);
let tradeitDb=null,tradeitDbUserId=null;
const currentUserId=async()=>{if(!tradeitDb)return null;const {data:sessionData}=await tradeitDb.auth.getSession();if(!sessionData.session)return null;const {data,error}=await tradeitDb.auth.getUser();if(error)throw error;return data.user?.id||null};
const dbListingToItem=r=>({id:r.id,title:r.title,status: r.status || 'available',category:r.category,location:r.location||'',size:r.size||'',weight:r.weight||'',desc:r.short_description||'',long:r.description||'',want:r.trade_want||'',condition:r.item_condition||'',date:r.available_from||r.created_at?.slice(0,10)||'2026-01-01',owner:r.owner_display||'TradeIt member',ownerId:r.user_id,status:r.status||'available',images:Array.isArray(r.images)&&r.images.length?r.images:[]});
async function loadSharedListings() {
  if (!tradeitDb) return;

  const { data, error } = await tradeitDb
    .from('listings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  items = (data || []).map(dbListingToItem);
  refreshFolders();
}
async function initializeListings(){try{console.log('TradeIt: initializeListings called');const module=await import('./supabase-client.js');tradeitDb=module.supabase;tradeitDbUserId=await currentUserId();tradeitDb.auth.onAuthStateChange((_event,session)=>{tradeitDbUserId=session?.user?.id||null;setTimeout(()=>{loadSharedListings().catch(console.error);if(wins.has('trade-inbox'))refreshLiveInbox().catch(console.error)},0)});await loadSharedListings();startTradeItRealtime()}catch(error){console.error('Could not load shared listings:',error);toast('Online listings could not load. Showing sample items.')}}

const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let toastTimer;const toast=s=>{clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4200)};
const folders=['Trade Inbox','All items','Home & living','Electronics','Clothing','Outdoors','Hobbies','Books','Search','Downloads','Upload','Feedback'];
const wins=new Map();let topZ=10,activeKey=null,folderSerial=0;

function folderData(w) {
  const type = w.type;

  const availableItems = items.filter(item =>
    (item.status || 'available') === 'available'
  );

  if (type === 'All items') {
    return availableItems;
  }

  if (type === 'Downloads') {
    return items.filter(item => saved.includes(item.id));
  }

  if (type === 'Uploads') {
    return items.filter(item =>
      tradeitDbUserId && item.ownerId === tradeitDbUserId
    );
  }

  if (type === 'Search') {
    const query = (w.query || '').trim().toLowerCase();

    if (!query) return availableItems;

    return availableItems.filter(item =>
      [
        item.title,
        item.category,
        item.location,
        item.desc,
        item.long,
        item.want
      ].some(value =>
        String(value || '').toLowerCase().includes(query)
      )
    );
  }

  return availableItems.filter(item => item.category === type);
}

function icon(type,cls=''){const special=type==='Search'?'<span class="glass-icon"></span>':type==='Downloads'?'<span class="download-arrow">↓</span>':'';if(type==='Feedback')return `<span class="feedback-app-icon ${cls}" aria-hidden="true">✉</span>`;if(type==='Upload')return `<span class="upload-icon ${cls}" aria-hidden="true"><span>↑</span><i></i></span>`;return `<span class="folder-icon ${cls}" aria-hidden="true"><i></i>${special}</span>`}
function activateIcon(button,run){button.onclick=e=>{const parent=button.parentElement;parent.querySelectorAll('.selected').forEach(x=>x.classList.remove('selected'));button.classList.add('selected');if(e.pointerType==='touch')run()};button.ondblclick=run;button.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();run()}}}
function focusWindow(key){const w=wins.get(key);if(!w)return;w.minimized=false;w.el.hidden=false;w.el.style.zIndex=++topZ;activeKey=key;wins.forEach((x,k)=>x.el.classList.toggle('inactive',k!==key));renderTasks()}
function renderTasks(){$('#tasks').innerHTML=[...wins].map(([k,w])=>`<button class="task ${activeKey===k&&!w.minimized?'active':''}" data-task="${esc(k)}">${w.type==='item'?'<span class="tiny-file">▧</span>':icon(w.type,'tiny')}<span>${esc(w.title)}</span></button>`).join('');document.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{const w=wins.get(b.dataset.task);if(activeKey===w.key&&!w.minimized){w.minimized=true;w.el.hidden=true;activeKey=null;renderTasks()}else focusWindow(w.key)})}
function closeWindow(key){const w=wins.get(key);if(!w)return;w.el.remove();wins.delete(key);if(activeKey===key)activeKey=null;renderTasks();if(!activeKey){const last=[...wins.values()].filter(w=>!w.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(last)focusWindow(last.key)}}
function createWindow(key,title,type){if(wins.has(key)){focusWindow(key);return wins.get(key)}const el=document.createElement('section');el.className='xp-window';el.setAttribute('aria-label',title);el.setAttribute('role','region');const offset=(folderSerial++%4)*24;const small=innerWidth<760;el.style.left=small?'8px':Math.min(248+offset,Math.max(10,innerWidth-820))+'px';el.style.top=small?'12px':(48+offset)+'px';el.style.width=small?'calc(100% - 16px)':Math.min(1000,innerWidth-285)+'px';el.style.height=small?'calc(100% - 28px)':Math.min(650,innerHeight-118)+'px';el.innerHTML=`<div class="window-caption"><span class="caption-title">${type==='item'?'<span class="tiny-file">▧</span>':icon(type,'tiny')}<span>${esc(title)}</span></span><div class="window-controls"><button data-control="min" aria-label="Minimize ${esc(title)}">_</button><button data-control="max" aria-label="Maximize ${esc(title)}">□</button><button class="red" data-control="close" aria-label="Close ${esc(title)}">×</button></div></div><div class="window-content"></div>`;$('#windows').append(el);const w={key,title,type,el,minimized:false,selected:null};wins.set(key,w);el.addEventListener('pointerdown',()=>focusWindow(key));el.querySelector('[data-control="close"]').onclick=()=>closeWindow(key);el.querySelector('[data-control="min"]').onclick=()=>{w.minimized=true;el.hidden=true;activeKey=null;renderTasks()};const maximize=()=>{el.classList.toggle('maximized');const b=el.querySelector('[data-control="max"]');b.textContent=el.classList.contains('maximized')?'❐':'□';b.setAttribute('aria-label',`${el.classList.contains('maximized')?'Restore':'Maximize'} ${title}`)};el.querySelector('[data-control="max"]').onclick=maximize;const caption=el.querySelector('.window-caption');caption.ondblclick=e=>{if(!e.target.closest('button'))maximize()};caption.onpointerdown=e=>{if(e.target.closest('button')||el.classList.contains('maximized')||innerWidth<760)return;const x=e.clientX,y=e.clientY,left=el.offsetLeft,top=el.offsetTop;caption.setPointerCapture(e.pointerId);caption.onpointermove=ev=>{el.style.left=Math.max(0,Math.min(innerWidth-100,left+ev.clientX-x))+'px';el.style.top=Math.max(0,Math.min(innerHeight-100,top+ev.clientY-y))+'px'};caption.onpointerup=()=>{caption.onpointermove=null;caption.onpointerup=null}};focusWindow(key);return w}
function renderFiles(w) {
  const found = folderData(w);
  const area = w.el.querySelector('.file-area');

  if (!area) return;

  area.classList.toggle('list-view', w.view === 'list');

  area.innerHTML = found.length
    ? found.map(i => {
        const status = i.status || 'available';

        const statusLabel = w.type === 'Uploads'
          ? `<span class="listing-status ${esc(status)}">
               ${esc(status.toUpperCase())}
             </span>`
          : '';

        return `
          <button
            class="listing-file ${w.selected === i.id ? 'selected' : ''}"
            data-item="${esc(i.id)}"
            aria-label="${esc(i.title)}. Double-click to open"
          >
            <span class="file-preview">
              <img
                src="${esc(i.images[0] || '')}"
                alt="${esc(i.title)}"
                loading="lazy"
              >
              <span class="file-corner">▧</span>
              <span class="file-photo-count">
                ${i.images.length} photos
              </span>
            </span>

            <span class="file-name">
              ${esc(i.title)}<small>.trade</small>
            </span>

            ${statusLabel}

            <span class="file-description">
              ${esc(i.desc)}
            </span>

            <span class="file-meta">
              ${esc(i.location)}<br>
              ${esc(i.size)} · ${esc(i.weight)}
            </span>
          </button>
        `;
      }).join('')
    : `
      <div class="folder-empty">
        ${icon(w.type)}
        <strong>
          ${
            w.type === 'Downloads'
              ? 'Your Downloads folder is empty.'
              : w.type === 'Search'
                ? 'No matching listings.'
                : 'Nothing in this folder yet.'
          }
        </strong>
        <p>
          ${
            w.type === 'Downloads'
              ? 'Open a listing and choose “Save to Downloads.”'
              : w.type === 'Search'
                ? 'Try an item name, category, or location.'
                : 'Use Upload to add an item.'
          }
        </p>
      </div>
    `;

  area.querySelectorAll('[data-item]').forEach(b => {
    activateIcon(b, () => openItem(b.dataset.item));

    const click = b.onclick;

    b.onclick = e => {
      click(e);

      w.selected = b.dataset.item;

      w.el.querySelector('[data-action="open"]').disabled = false;
      w.el.querySelector('[data-action="save"]').disabled = false;

      updateSide(
        w,
        items.find(i => i.id === w.selected)
      );
    };
  });

  w.el.querySelector('.status-count').textContent =
    `${found.length} ${found.length === 1 ? 'listing' : 'listings'}`;

  w.el.querySelector('.folder-path').textContent =
    `Desktop > ${w.type}`;
}
function updateSide(w,item){const side=w.el.querySelector('.selected-info');if(!side)return;side.innerHTML=item?`<strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p><dl><dt>Location</dt><dd>${esc(item.location)}</dd><dt>Size</dt><dd>${esc(item.size)}</dd><dt>Weight</dt><dd>${esc(item.weight)}</dd></dl><button class="text-action" data-open-selected>Open listing →</button>`:'<p>Select a file to see its details.<br><br>Double-click to open it.</p>';if(item)side.querySelector('button').onclick=()=>openItem(item.id)}
function openFeedback(){
  const key='app-feedback';
  const w=createWindow(key,'Feedback — tradeit','Feedback');
  if(w.ready)return;
  w.ready=true;
  const content=w.el.querySelector('.window-content');
  content.classList.add('feedback-window-content');
  content.innerHTML=`<div class="feedback-toolbar"><span>Share your thoughts about TradeIt</span><a href="https://docs.google.com/forms/d/1eh1nXDhQQ8P2FDeDbJd37fDh_ZNclteMv0kOSOMFjh8/viewform" target="_blank" rel="noopener noreferrer">Open in new tab ↗</a></div><iframe class="feedback-form-frame" title="TradeIt feedback form" src="https://docs.google.com/forms/d/1eh1nXDhQQ8P2FDeDbJd37fDh_ZNclteMv0kOSOMFjh8/viewform?embedded=true" loading="lazy" referrerpolicy="strict-origin-when-cross-origin">Loading feedback form…</iframe>`;
}
function openFolder(type){if(type==='Feedback'){openFeedback();return}if(type==='Trade Inbox'){openTradeInbox();return}if(type==='Upload'){listing();return}const key='folder-'+type,w=createWindow(key,type==='Search'?'Search — tradeit':type,type);if(w.ready)return;w.ready=true;w.view='tiles';w.query='';const content=w.el.querySelector('.window-content');content.innerHTML=`<div class="window-menu"><button data-menu="upload">File</button><button data-menu="view">View</button><button data-menu="help">Help</button><span>tradeit</span></div><div class="explorer-toolbar"><button class="tool-button" data-action="desktop"><span class="round-back">←</span>Desktop</button><i></i><button class="tool-button" data-action="open" disabled>▧ Open</button><button class="tool-button" data-action="save" disabled>↓ Save</button><button class="tool-button" data-action="search">⌕ Search</button><button class="tool-button" data-action="view">▦ View</button></div><div class="addressbar"><span>Address</span><div>${icon(type,'tiny')}<span class="folder-path">Desktop > ${esc(type)}</span></div><button class="go-button" data-action="refresh" aria-label="Refresh folder">↻</button></div>${type==='Search'?'<form class="folder-search"><label for="folderSearch">Search for a listing</label><div><input type="search" id="folderSearch" placeholder="Try camera, books, or Seattle…" autocomplete="off"><button class="xp-button">Search</button></div><small>Search item names, descriptions, categories, and locations.</small></form>':''}<div class="explorer-body"><aside class="explorer-sidebar"><div class="side-box"><h3>Trading tasks</h3><div><button data-side="Upload">↑ Upload an item</button><button data-side="Search">⌕ Search listings</button><button data-side="Downloads">↓ Saved downloads</button></div></div><div class="side-box"><h3>Other places</h3><div>${['All items','Home & living','Electronics','Outdoors','Books'].map(t=>`<button data-side="${t}">${icon(t,'tiny')}${esc(t)}</button>`).join('')}<button data-side="Uploads">${icon('Uploads','tiny')}My uploads</button></div></div><div class="side-box"><h3>Details</h3><div class="selected-info"><p>Select a file to see its details.<br><br>Double-click to open it.</p></div></div></aside><div class="file-area" aria-label="Listings in ${esc(type)}"></div></div><div class="window-status"><span class="status-count"></span><span>${type==='Downloads'?'Saved items · kept in this browser':'Double-click a file to open its listing'}</span></div>`;const q=s=>w.el.querySelector(s);q('[data-action="desktop"]').onclick=showDesktop;q('[data-action="open"]').onclick=()=>w.selected&&openItem(w.selected);q('[data-action="save"]').onclick=()=>w.selected&&saveItem(w.selected,true);q('[data-action="search"]').onclick=()=>openFolder('Search');q('[data-action="view"]').onclick=()=>{w.view=w.view==='tiles'?'list':'tiles';renderFiles(w)};q('[data-action="refresh"]').onclick=()=>renderFiles(w);q('[data-menu="upload"]').onclick=listing;q('[data-menu="view"]').onclick=q('[data-action="view"]').onclick;q('[data-menu="help"]').onclick=help;w.el.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>openFolder(b.dataset.side));if(type==='Search'){const input=q('#folderSearch');q('.folder-search').onsubmit=e=>{e.preventDefault();w.query=input.value;renderFiles(w)};input.oninput=()=>{w.query=input.value;renderFiles(w)}}renderFiles(w)}

function refreshFolders() {
  const folderTypes = [
    'All items',
    'Home & living',
    'Electronics',
    'Clothing',
    'Outdoors',
    'Hobbies',
    'Books',
    'Search',
    'Downloads',
    'Uploads'
  ];

  wins.forEach(w => {
    if (folderTypes.includes(w.type)) {
      renderFiles(w);
    }
  });

  updateDownloadsCount();
}

function updateDownloadsCount(){const count=$('[data-folder="Downloads"] .desktop-count');if(count)count.textContent=saved.length?String(saved.length):''}
function saveItem(id,force=false){const exists=saved.includes(id);if(force&&exists){toast('Already saved in Downloads.');return}const next=exists&&!force?saved.filter(x=>x!==id):[...saved,id];try{localStorage.setItem('barter-saved',JSON.stringify(next));saved=next;refreshFolders();document.querySelectorAll(`[data-save="${id}"]`).forEach(b=>{b.textContent=saved.includes(id)?'✓ Saved in Downloads':'↓ Save to Downloads';b.setAttribute('aria-pressed',String(saved.includes(id)))});toast(saved.includes(id)?'Saved to Downloads. Open the folder on your desktop.':'Removed from Downloads.')}catch{toast('Could not save. Browser storage may be full.')}}


function openItem(id) {
  const i = items.find(x => x.id === id);

  if (!i) {
    toast('This listing could not be found.');
    return;
  }

  const w = createWindow('item-' + id, i.title + ' — Listing', 'item');
  if (w.ready) return;
  renderItemWindow(w, i);
}

function renderItemWindow(w, i) {
  const id = i.id;
  w.title = i.title + ' — Listing';
  w.el.setAttribute('aria-label', w.title);
  w.el.querySelector('.caption-title > span:last-child').textContent = w.title;

  w.ready = true;
  w.el.classList.add('listing-window');

  const isOwner = Boolean(i.ownerId && i.ownerId === tradeitDbUserId);
  const status = i.status || 'available';
  const canManage = isOwner && ['available', 'unavailable'].includes(status);

  let actionButtons = '';

  if (canManage) {
    actionButtons = `
      <button class="xp-button blue" data-edit-listing>
        ✎ Edit Listing
      </button>

      <button class="xp-button" data-toggle-availability>
        ${status === 'available'
          ? '⊘ Mark Unavailable'
          : '✓ Make Available'}
      </button>

      <button class="xp-button" data-delete-listing>
        🗑 Delete Listing
      </button>
    `;
  } else if (!isOwner && status === 'available') {
    actionButtons = `
      <button class="xp-button blue" data-offer>
        ⇄ Propose a trade
      </button>
    `;
  }

  const dateText = i.date
    ? new Date(i.date + 'T12:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : 'Not specified';

  w.el.querySelector('.window-content').innerHTML = `
    <div class="item-toolbar">
      <span>▧ ${esc(i.title)}.trade</span>

      <button class="xp-button" data-folder-open>
        ${icon(i.category, 'tiny')} Open category
      </button>
    </div>

    <div class="item-scroll">
      <div class="item-layout">

        <div class="item-gallery">
          <img
            class="item-photo"
            src="${esc(i.images[0] || '')}"
            alt="${esc(i.title)} — photo 1"
          >

          <div class="photo-thumbs">
            ${i.images.map((p, n) => `
              <button
                class="${n === 0 ? 'chosen' : ''}"
                data-photo="${n}"
                aria-label="View photo ${n + 1} of ${esc(i.title)}"
              >
                <img src="${esc(p)}" alt="Photo ${n + 1}">
              </button>
            `).join('')}
          </div>

          <span class="photo-label">
            ${i.images.length ? '1' : '0'} of ${i.images.length} photos
          </span>

          <div class="listing-owner">
            Listed by ${esc(i.owner)}
            <small>Shared listing · TradeIt</small>
          </div>
        </div>

        <div class="item-info">
          <span class="item-category">
            ${esc(i.category)} / ${esc(status)}
          </span>

          <h1>${esc(i.title)}</h1>

          <span class="condition">${esc(i.condition)}</span>

          <dl class="item-specs">
            <div>
              <dt>Location</dt>
              <dd>${esc(i.location)}</dd>
            </div>

            <div>
              <dt>Size</dt>
              <dd>${esc(i.size)}</dd>
            </div>

            <div>
              <dt>Weight</dt>
              <dd>${esc(i.weight)}</dd>
            </div>

            <div>
              <dt>Available from</dt>
              <dd>${esc(dateText)}</dd>
            </div>
          </dl>

          <h2>About this item</h2>
          <p>${esc(i.long)}</p>

          <div class="trade-wanted">
            <h2>Looking to trade for</h2>
            <p>${esc(i.want)}</p>
          </div>

          <div class="item-actions">
            ${actionButtons}

            <button
              class="xp-button"
              data-save="${esc(id)}"
              aria-pressed="${saved.includes(id)}"
            >
              ${saved.includes(id)
                ? '✓ Saved in Downloads'
                : '↓ Save to Downloads'}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="window-status">
      <span>tradeit listing · ${esc(status)}</span>
      <span>${i.images.length} photos · ${esc(i.weight)}</span>
    </div>
  `;

  const q = selector => w.el.querySelector(selector);

  // Open the listing's category.
  q('[data-folder-open]').onclick = () => openFolder(i.category);

  // Propose a trade.
  const offerButton = q('[data-offer]');

  if (offerButton) {
    offerButton.onclick = () => offer(i);
  }

  // Edit your own listing.
  const editButton = q('[data-edit-listing]');

  if (editButton) {
    editButton.onclick = () => editListing(i.id);
  }

  // Mark unavailable / Make available.
  const availabilityButton = q('[data-toggle-availability]');

  if (availabilityButton) {
    availabilityButton.onclick = async () => {
      const makeAvailable = status === 'unavailable';

      const action = makeAvailable
        ? 'make this listing available again'
        : 'hide this listing from the marketplace';

      if (!confirm(`Are you sure you want to ${action}?`)) return;

      availabilityButton.disabled = true;

      try {
        const { error } = await tradeitDb.rpc(
          'set_listing_availability',
          {
            p_listing_id: id,
            p_available: makeAvailable
          }
        );

        if (error) throw error;

        await loadSharedListings();

        closeWindow('item-' + id);
        openItem(id);

        toast(makeAvailable
          ? 'Listing is available again!'
          : 'Listing is now unavailable.');

      } catch (error) {
        console.error('Availability update failed:', error);
        toast(error.message || 'Could not update listing availability.');
        availabilityButton.disabled = false;
      }
    };
  }

  // Permanently delete your own listing.
  const deleteButton = q('[data-delete-listing]');

  if (deleteButton) {
    deleteButton.onclick = async () => {
      const confirmed = confirm(
        `Permanently delete "${i.title}"?\n\n` +
        'This cannot be undone. Listings involved in trades cannot be deleted.'
      );

      if (!confirmed) return;

      deleteButton.disabled = true;

      try {
        // Check whether this listing has any trade history.
        const { data: tradeHistory, error: tradeError } = await tradeitDb
          .from('trades')
          .select('id')
          .or(
            `offered_listing_id.eq.${id},requested_listing_id.eq.${id}`
          )
          .limit(1);

        if (tradeError) throw tradeError;

        if (tradeHistory?.length) {
          throw new Error(
            'This listing has trade history and cannot be permanently deleted.'
          );
        }

        // Delete the database record before touching photos.
        const { data: deleted, error: deleteError } = await tradeitDb
          .from('listings')
          .delete()
          .eq('id', id)
          .eq('user_id', tradeitDbUserId)
          .in('status', ['available', 'unavailable'])
          .select('id');

        if (deleteError) throw deleteError;

        if (!deleted?.length) {
          throw new Error(
            'Listing could not be deleted. Refresh and try again.'
          );
        }

        // Delete photos from Supabase Storage.
        const folder = `${tradeitDbUserId}/${id}`;

        const { data: files, error: listError } = await tradeitDb.storage
          .from('listing-images')
          .list(folder, { limit: 1000 });

        if (listError) {
          console.warn('Photo cleanup failed:', listError);
        } else if (files?.length) {
          const paths = files
            .filter(file => file.name && file.id)
            .map(file => `${folder}/${file.name}`);

          if (paths.length) {
            const { error: storageError } = await tradeitDb.storage
              .from('listing-images')
              .remove(paths);

            if (storageError) {
              console.warn('Photo cleanup failed:', storageError);
            }
          }
        }

        // Remove the listing from Downloads.
        saved = saved.filter(savedId => savedId !== id);

        try {
          localStorage.setItem('barter-saved', JSON.stringify(saved));
        } catch (storageError) {
          console.warn('Could not update local Downloads:', storageError);
        }

        // Close the listing and refresh the folders.
        closeWindow('item-' + id);
        await loadSharedListings();

        toast('Listing permanently deleted.');

      } catch (error) {
        console.error('Delete listing failed:', error);
        toast(error.message || 'Could not delete listing.');
        deleteButton.disabled = false;
      }
    };
  }

  // Save the listing to Downloads.
  q('[data-save]').onclick = () => saveItem(id);

  // Switch between listing photos.
  w.el.querySelectorAll('[data-photo]').forEach(button => {
    button.onclick = () => {
      const n = Number(button.dataset.photo);

      q('.item-photo').src = i.images[n];
      q('.item-photo').alt = `${i.title} — photo ${n + 1}`;

      q('.photo-label').textContent =
        `${n + 1} of ${i.images.length} photos`;

      w.el.querySelectorAll('[data-photo]').forEach(other => {
        other.classList.toggle('chosen', other === button);
      });
    };
  });
}

function showDesktop(){wins.forEach(w=>{w.minimized=true;w.el.hidden=true});activeKey=null;renderTasks();$('#startMenu').hidden=true;$('#startButton').setAttribute('aria-expanded','false')}
function help(){$('#modal').dataset.title='Help — tradeit';modal('<h2>Welcome to your trading desktop.</h2><p><strong>Folders are categories.</strong> Double-click a folder, then double-click a listing file to open it. On a phone, tap once. You can also select an icon and press Enter.</p><p><strong>Downloads holds your saves.</strong> Choose “Save to Downloads” inside any listing.</p><p><strong>Upload is for your own items.</strong> Add photos, details, and the date your item is available.</p><p>Drag windows by their blue title bars. Minimize them to the taskbar, maximize them, or close them.</p><p class="demo">Sample listings are demonstrations and cannot be traded. Real listings and photos are shared online. Trade offers and messages are saved in Supabase; Downloads are saved in this browser.</p>')}
function boot(){document.title='tradeit — Desktop';$('#desktopIcons').innerHTML=folders.map(t=>`<button class="desktop-shortcut" data-folder="${t}" aria-label="Open ${t}">${icon(t)}<span class="desktop-label">${esc(t)}</span>${t==='Downloads'?'<span class="desktop-count"></span>':''}</button>`).join('');document.querySelectorAll('[data-folder]').forEach(b=>activateIcon(b,()=>openFolder(b.dataset.folder)));updateDownloadsCount();$('#modal .close').onclick=()=>$('#modal').close();new MutationObserver(()=>{$('#dialogTitle').textContent=$('#modal').dataset.title}).observe($('#modal'),{attributes:true,attributeFilter:['data-title']});$('#showDesktop').onclick=showDesktop;$('#startButton').onclick=()=>{const menu=$('#startMenu');menu.hidden=!menu.hidden;$('#startButton').setAttribute('aria-expanded',String(!menu.hidden))};$('#startMenu').innerHTML=`<div class="start-caption">${icon('Upload','tiny')}tradeit</div><div class="start-links">${['Trade Inbox','All items','Search','Downloads','Upload','Uploads','Feedback'].map(t=>`<button data-start="${t}">${icon(t,'small')}<span>${t}<small>${{'Trade Inbox':'Offers and messages',Search:'Find a listing',Downloads:'Your saved items',Upload:'List something to trade',Uploads:'Your own listings',Feedback:'Send us feedback','All items':'Browse everything'}[t]}</small></span></button>`).join('')}<button data-help><span class="help-icon">?</span><span>Help<small>How this desktop works</small></span></button></div><div class="start-bottom">Your neighborhood, in a folder.</div>`;$('#startMenu').querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{openFolder(b.dataset.start);$('#startMenu').hidden=true;$('#startButton').setAttribute('aria-expanded','false')});$('[data-help]').onclick=()=>{help();$('#startMenu').hidden=true;$('#startButton').setAttribute('aria-expanded','false')};document.addEventListener('pointerdown',e=>{if(!e.target.closest('#startMenu')&&!e.target.closest('#startButton')){$('#startMenu').hidden=true;$('#startButton').setAttribute('aria-expanded','false')}});document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#startMenu').hidden=true;$('#startButton').setAttribute('aria-expanded','false')}});$('#clockButton').onclick=openClockSettings;renderClock();setInterval(renderClock,1000);openFolder('All items');const id=new URLSearchParams(location.search).get('item');if(id)openItem(id);initializeListings()}

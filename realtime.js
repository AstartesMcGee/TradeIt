/* TradeIt live synchronization. Events invalidate cached data; RLS-protected
   SELECT queries remain the source of truth. */
let liveChannel, liveTimer, liveBusy = false;
const livePending = new Set();
function queueLiveRefresh(...tables) {
  tables.forEach(t => livePending.add(t));
  clearTimeout(liveTimer);
  liveTimer = setTimeout(flushLiveRefresh, 250);
}
async function refreshLiveInbox() {
  const w = wins.get('trade-inbox');
  if (!w) return;
  const input = w.el.querySelector('.trade-message-form textarea');
  // Do not replace a conversation while someone is typing or sending.
  if (input && (input.value || document.activeElement === input)) {
    queueLiveRefresh('inbox');
    return;
  }
  if (w.inboxMode === 'circular') await window.refreshCircularInbox(w.selectedCycle);
  else await refreshTradeInbox(w.selectedTrade);
}
async function flushLiveRefresh() {
  if (liveBusy) return;
  liveBusy = true;
  const pending = new Set(livePending);
  livePending.clear();
  try {
    if (pending.has('listings')) {
      const before = new Map(items.map(i => [i.id, JSON.stringify(i)]));
      await loadSharedListings();
      for (const w of [...wins.values()]) {
        if (w.type !== 'item') continue;
        const id = w.key.slice(5), item = items.find(i => i.id === id);
        if (!item) { closeWindow(w.key); continue; }
        if (before.get(id) !== JSON.stringify(item)) {
          const photo = w.el.querySelector('[data-photo].chosen')?.dataset.photo;
          renderItemWindow(w, item);
          if (photo !== undefined) w.el.querySelector(`[data-photo="${photo}"]`)?.click();
        }
      }
      for (const w of wins.values()) {
        if (!w.el.querySelector('.file-area')) continue;
        const selected = folderData(w).find(i => i.id === w.selected);
        if (!selected) w.selected = null;
        updateSide(w, selected);
        for (const action of ['open', 'save']) w.el.querySelector(`[data-action="${action}"]`).disabled = !selected;
      }
      renderTasks();
    }
    if (pending.size) await refreshLiveInbox();
  } catch (error) {
    console.warn('TradeIt live refresh failed:', error);
  } finally {
    liveBusy = false;
    if (livePending.size) {
      clearTimeout(liveTimer);
      liveTimer = setTimeout(flushLiveRefresh, 1000);
    }
  }
}
function startTradeItRealtime() {
  if (liveChannel || !tradeitDb) return;
  const tables = ['listings', 'trades', 'trade_messages', 'circular_trades', 'circular_trade_participants'];
  liveChannel = tradeitDb.channel('tradeit-live');
  for (const table of tables) {
    liveChannel.on('postgres_changes', {event:'*', schema:'public', table}, () => queueLiveRefresh(table));
  }
  liveChannel.subscribe(status => {
    console.info('TradeIt Realtime:', status);
    if (status === 'SUBSCRIBED') queueLiveRefresh('listings', 'inbox');
  });
  window.addEventListener('online', () => queueLiveRefresh('listings', 'inbox'));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) queueLiveRefresh('listings', 'inbox');
  });
}

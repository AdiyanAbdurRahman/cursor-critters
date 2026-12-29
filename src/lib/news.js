// The studio's small update icon: a dot when there is a new version, and what is in it when hovered.
export function showNews(el, i) {
  const fresh = i.state === 'new', tip = el.querySelector('.news'), head = document.createElement('b');
  head.textContent = fresh ? `Version ${i.version} is available` : i.state === 'latest' ? 'You have the newest version' : i.state === 'failed' ? 'Couldn\'t check for updates' : 'Updates';
  const text = fresh ? i.notes || 'No notes for this version.' : i.state === 'latest' ? `Version ${i.current}` : i.state === 'failed' ? `You have version ${i.current}. It tries again the next time it starts.` : `You have version ${i.current}. It looks for a new one each time it starts.`;
  tip.replaceChildren(head, text); el.classList.toggle('fresh', fresh); el.setAttribute('aria-label', head.textContent);
}

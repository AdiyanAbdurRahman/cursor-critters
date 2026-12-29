// The popup that offers a new version.
const api = window.critter, $ = (s) => document.getElementById(s);
function show(i) {
  $('ask').textContent = `Do you want to update to version ${i.version}? You're using version ${i.current}.`; $('notes').textContent = i.notes || 'No notes for this version.';
  const busy = i.progress !== undefined; $('yes').disabled = busy;
  $('say').textContent = busy ? (i.progress < 100 ? `Downloading, ${i.progress}%` : 'Installing. Your character will be right back.') : i.error ? 'That didn\'t work, so nothing was changed. Check your connection and try again.' : '';
}
api.onUpdate(show); api.update().then(show);
$('yes').onclick = () => api.answerUpdate(true); $('no').onclick = () => api.answerUpdate(false);

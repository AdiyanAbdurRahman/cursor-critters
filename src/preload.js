const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('critter', {
  get: () => r.invoke('get'), set: (p) => r.send('set', p),
  update: () => r.invoke('update'), answerUpdate: (yes) => r.send('update-answer', yes), onUpdate: (f) => r.on('update', (_, i) => f(i)),
  onSettings: (f) => r.on('settings', (_, s) => f(s)),
});

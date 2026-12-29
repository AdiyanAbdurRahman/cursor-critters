const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('critter', {
  get: () => r.invoke('get'), set: (p) => r.send('set', p), tick: () => r.send('tick'), move: (id) => r.send('move', id),
  pointerArt: (a) => r.send('pointer-art', a),
  update: () => r.invoke('update'), answerUpdate: (yes) => r.send('update-answer', yes), onUpdate: (f) => r.on('update', (_, i) => f(i)),
  onState: (f) => r.on('state', (_, s) => f(s)), onSettings: (f) => r.on('settings', (_, s) => f(s)),
});

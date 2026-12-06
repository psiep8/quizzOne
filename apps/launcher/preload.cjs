const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('quizzone', {
  stato: () => ipcRenderer.invoke('launcher:stato'),
  attiva: (kitCode) => ipcRenderer.invoke('launcher:attiva', { kitCode }),
  scarica: () => ipcRenderer.invoke('launcher:scarica'),
  ripara: () => ipcRenderer.invoke('launcher:ripara'),
  avvia: () => ipcRenderer.invoke('launcher:avvia'),
  preflight: () => ipcRenderer.invoke('launcher:preflight'),
  confermaAudio: (audio) => ipcRenderer.invoke('launcher:conferma-audio', { audio }),
  gioca: () => ipcRenderer.invoke('launcher:gioca'),
  apriRegia: () => ipcRenderer.invoke('launcher:apri-regia'),
  apriTv: () => ipcRenderer.invoke('launcher:apri-tv'),
  ferma: () => ipcRenderer.invoke('launcher:ferma'),
  diagnostica: () => ipcRenderer.invoke('launcher:diagnostica'),
  backup: () => ipcRenderer.invoke('launcher:backup'),
  configura: (sito, porta) => ipcRenderer.invoke('launcher:configura', { sito, porta }),
  provaAudio: () => ipcRenderer.invoke('launcher:prova-audio'),
  apriCartella: () => ipcRenderer.invoke('launcher:apri-cartella'),
  apriSito: () => ipcRenderer.invoke('launcher:apri-sito'),
  onProgresso: (callback) => {
    const ascolta = (_evento, dato) => callback(dato);
    ipcRenderer.on('launcher:progresso', ascolta);
    return () => ipcRenderer.removeListener('launcher:progresso', ascolta);
  },
});

const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hsNative', { screens: () => ipcRenderer.invoke('screens'), shell: 'electron' });

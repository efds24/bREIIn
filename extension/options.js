// Cargar valores guardados al abrir
chrome.storage.sync.get(['apiUrl', 'apiKey'], ({ apiUrl, apiKey }) => {
  if (apiUrl) document.getElementById('apiUrl').value = apiUrl;
  if (apiKey) document.getElementById('apiKey').value = apiKey;
});

// Guardar al hacer clic
document.getElementById('saveBtn').addEventListener('click', () => {
  const apiUrl = document.getElementById('apiUrl').value.replace(/\/+$/, ''); // quitar trailing /
  const apiKey = document.getElementById('apiKey').value.trim();
  const msg = document.getElementById('msg');

  if (!apiUrl) {
    msg.style.color = 'red';
    msg.innerText = 'La URL del backend es obligatoria';
    return;
  }

  chrome.storage.sync.set({ apiUrl, apiKey }, () => {
    msg.style.color = '#28a745';
    msg.innerText = '✅ Configuración guardada';
    setTimeout(() => { msg.innerText = ''; }, 2000);
  });
});

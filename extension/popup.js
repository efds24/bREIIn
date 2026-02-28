document.getElementById('saveBtn').addEventListener('click', async function handleSave() {
  const btn = document.getElementById('saveBtn');
  const status = document.getElementById('status');

  // 1. Leemos la config de chrome.storage
  const { apiUrl, apiKey } = await chrome.storage.sync.get(['apiUrl', 'apiKey']);

  if (!apiUrl) {
    status.innerText = "⚙️ Configura la URL en Opciones";
    return;
  }

  // 2. Bloqueamos el botón para evitar múltiples clics
  btn.disabled = true;
  status.innerText = "Guardando en bREIIn...";

  // Capturamos la info de la pestaña
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  console.log("URL capturada:", tab.url);
  console.log("Título de la web:", tab.title);

  try {
    // 3. Enviamos la URL al backend vía /ingest
    const form = new FormData();
    form.append("url", tab.url);

    const headers = {};
    if (apiKey) headers["X-API-Key"] = apiKey;

    const res = await fetch(`${apiUrl}/ingest`, {
      method: "POST",
      headers,
      body: form,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `Error ${res.status}`);
    }

    const data = await res.json();
    console.log("Respuesta de /ingest:", data);
    status.innerText = "¡Guardado con éxito! ✅";

  } catch (err) {
    console.error("Error al guardar:", err);
    status.innerText = `Error: ${err.message}`;
    btn.disabled = false;
    return;
  }

  // 4. Transformamos el botón a "Cerrar"
  btn.disabled = false;
  btn.innerText = "Cerrar";
  btn.classList.add('success');
  btn.style.backgroundColor = '';

  btn.removeEventListener('click', handleSave);
  btn.addEventListener('click', () => {
    console.log("Cerrando popup...");
    window.close();
  });
});
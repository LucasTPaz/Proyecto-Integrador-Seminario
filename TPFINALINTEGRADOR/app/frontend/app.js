// Cuando publiques en la nube, reemplazá esta URL por la de tu API en Render
const API_URL = "http://127.0.0.1:8000";

// Valores representativos por país extraídos de predictorSet.csv
const PERFILES_PAIS = {
  argentina: { icc: 46, icg: 2.1, tasa_desempleo: 9, ipc: 110 },
  brasil: { icc: 85, icg: 19, tasa_desempleo: 11, ipc: 5 },
  eeuu: { icc: 95, icg: 30, tasa_desempleo: 5, ipc: 2 },
  francia: { icc: 94, icg: 29, tasa_desempleo: 9, ipc: 1 },
  suecia: { icc: 99, icg: 30, tasa_desempleo: 7, ipc: 1 },
  japon: { icc: 40, icg: 2, tasa_desempleo: 3, ipc: 0.4 },
};

const statusEl = document.getElementById("api-status");
const paisSelect = document.getElementById("pais");
const form = document.getElementById("predict-form");
const btnPredecir = document.getElementById("btn-predecir");
const resultadoBox = document.getElementById("resultado-box");
const errorBox = document.getElementById("error-box");

// 1. Verificar estado de la API al cargar
async function verificarAPI() {
  try {
    const res = await fetch(`${API_URL}/health`);
    if (!res.ok) throw new Error("Respuesta no válida");
    const data = await res.json();
    if (data.estado === "ok") {
      statusEl.textContent = "API conectada (estado: ok)";
      statusEl.className = "status ok";
    }
  } catch {
    statusEl.textContent = "API desconectada (verificá que uvicorn esté corriendo)";
    statusEl.className = "status down";
  }
}

// 2. Actualizar valores base al cambiar de país
paisSelect.addEventListener("change", () => {
  const perfil = PERFILES_PAIS[paisSelect.value];
  document.getElementById("icc").value = perfil.icc;
  document.getElementById("icg").value = perfil.icg;
  document.getElementById("tasa_desempleo").value = perfil.tasa_desempleo;
  document.getElementById("ipc").value = perfil.ipc;
});

// 3. Enviar predicción con fetch
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  resultadoBox.classList.add("hidden");
  errorBox.classList.add("hidden");

  const payload = {
    icc: parseFloat(document.getElementById("icc").value),
    icg: parseFloat(document.getElementById("icg").value),
    tasa_desempleo: parseFloat(document.getElementById("tasa_desempleo").value),
    ipc: parseFloat(document.getElementById("ipc").value),
  };

  // Si algún campo quedó vacío, enviamos null para disparar/mostrar error claro
  for (const key of Object.keys(payload)) {
    if (Number.isNaN(payload[key])) {
      payload[key] = null;
    }
  }

  btnPredecir.disabled = true;
  btnPredecir.textContent = "Consultando modelo...";

  try {
    const res = await fetch(`${API_URL}/predecir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      if (res.status === 422) {
        throw new Error("Entrada inválida (HTTP 422): revisá que todos los campos tengan números válidos.");
      }
      throw new Error(data.detail || `Error del servidor (HTTP ${res.status})`);
    }

    const esOficialismo = data.prediccion === 1;
    const pctOfi = (data.probabilidad_oficialismo * 100).toFixed(1);
    const pctOpo = (data.probabilidad_oposicion * 100).toFixed(1);

    resultadoBox.innerHTML = `
      <p class="result-title ${esOficialismo ? "oficialismo" : "oposicion"}">
        ${data.resultado}
      </p>
      <div>
        <small>Probabilidad Oficialismo: <strong>${pctOfi}%</strong></small>
        <div class="prob-bar-bg">
          <div class="prob-bar-fill" style="width: ${pctOfi}%"></div>
        </div>
        <small>Probabilidad Oposición: <strong>${pctOpo}%</strong></small>
        <div class="prob-bar-bg">
          <div class="prob-bar-fill" style="width: ${pctOpo}%; background: #d97706;"></div>
        </div>
      </div>
    `;
    resultadoBox.classList.remove("hidden");
  } catch (err) {
    const msg = err.message.includes("Failed to fetch")
      ? "No se pudo conectar con la API. Verificá que el backend en FastAPI esté levantado."
      : err.message;
    errorBox.innerHTML = `<strong>Error:</strong> ${msg}`;
    errorBox.classList.remove("hidden");
  } finally {
    btnPredecir.disabled = false;
    btnPredecir.textContent = "Predecir resultado";
  }
});

verificarAPI();
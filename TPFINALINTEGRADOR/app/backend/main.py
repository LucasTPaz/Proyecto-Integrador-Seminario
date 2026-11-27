from contextlib import asynccontextmanager
from pathlib import Path
import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MODEL_PATH = Path(__file__).resolve().parent.parent / "modelo" / "modelo.joblib"
ml_models = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Carga el modelo una sola vez al iniciar la API
    if not MODEL_PATH.exists():
        raise RuntimeError(
            f"No se encontró el modelo en {MODEL_PATH}. Ejecutá primero el notebook de entrenamiento."
        )
    ml_models["predictor"] = joblib.load(MODEL_PATH)
    yield
    ml_models.clear()


app = FastAPI(
    title="API Predictor Electoral",
    description="Predice si gana el oficialismo (1) o la oposición (0) a partir de indicadores económicos y de confianza.",
    version="1.0.0",
    lifespan=lifespan,
)

# Habilita CORS para peticiones desde otro puerto o dominio (Live Server, GitHub Pages, etc.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DatosEntrada(BaseModel):
    icc: float = Field(..., description="Índice de Confianza del Consumidor")
    icg: float = Field(..., description="Índice de Confianza en el Gobierno")
    tasa_desempleo: float = Field(..., ge=0, description="Tasa de desempleo (%)")
    ipc: float = Field(..., description="Índice de Precios al Consumidor / Inflación")


class RespuestaPrediccion(BaseModel):
    prediccion: int
    resultado: str
    probabilidad_oficialismo: float
    probabilidad_oposicion: float


@app.get("/health")
def health_check():
    return {"estado": "ok"}


@app.post("/predecir", response_model=RespuestaPrediccion)
def predecir(datos: DatosEntrada):
    modelo = ml_models.get("predictor")
    if modelo is None:
        raise HTTPException(status_code=500, detail="El modelo no está cargado en memoria.")

    entrada = np.array([[datos.icc, datos.icg, datos.tasa_desempleo, datos.ipc]], dtype=float)
    prediccion = int(modelo.predict(entrada)[0])
    probabilidades = modelo.predict_proba(entrada)[0]

    clases = list(modelo.classes_)
    prob_oposicion = float(probabilidades[clases.index(0)]) if 0 in clases else 0.0
    prob_oficialismo = float(probabilidades[clases.index(1)]) if 1 in clases else 0.0

    resultado = "gana oficialismo" if prediccion == 1 else "gana oposición"

    return RespuestaPrediccion(
        prediccion=prediccion,
        resultado=resultado,
        probabilidad_oficialismo=round(prob_oficialismo, 4),
        probabilidad_oposicion=round(prob_oposicion, 4),
    )
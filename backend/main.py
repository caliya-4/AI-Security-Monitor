from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.routes.logs import router as logs_router

app = FastAPI(title="AI Security Monitor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite default port
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(logs_router)

@app.get("/")
async def root():
    return {"status": "AI Security Monitor is running"}
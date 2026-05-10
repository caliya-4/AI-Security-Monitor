# ============================================================
# main.py — FastAPI application entry point
# ============================================================

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from routes.logs import router as logs_router
from database import logs_collection


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs on startup — create indexes for performance."""
    await logs_collection.create_index("ip")
    await logs_collection.create_index("timestamp")
    await logs_collection.create_index([("ip", 1), ("status", 1)])
    print("✓ MongoDB indexes created")
    yield
    print("✓ Shutting down")


app = FastAPI(
    title="AI Security Monitor",
    description="Real-time login threat detection with AI analysis",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite dev server
        "http://localhost:3000",   # CRA fallback
        "https://your-frontend.vercel.app",  # Week 4: add your Vercel URL here
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(logs_router)


@app.get("/")
async def root():
    return {
        "status": "running",
        "version": "1.0.0",
        "endpoints": ["/log", "/logs", "/flagged", "/stats", "/analyze", "/clear"],
    }


@app.get("/health")
async def health():
    """Used by Render.com health checks."""
    try:
        await logs_collection.find_one({})
        return {"status": "healthy", "db": "connected"}
    except Exception as e:
        return {"status": "unhealthy", "db": str(e)}
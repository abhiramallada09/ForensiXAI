from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.core.database import init_db
from backend.app.api.v1.router import api_router


# Ensure storage directories and database tables exist
settings.resolved_upload_dir()
settings.resolved_working_dir()
settings.resolved_report_dir()
init_db()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup tasks
    init_db()
    yield
    # Shutdown tasks (if any)


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        f"{settings.APP_DESCRIPTION}\n\n"
        f"**Official Academic Title:** {settings.ACADEMIC_TITLE}"
    ),
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Configure CORS for local development and cloud deployments (Vercel)
cors_origins = [o for o in settings.CORS_ORIGINS if o and o != "*"]
if not cors_origins:
    cors_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"^https:\/\/.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Type", "Content-Length"],
)

# Include API v1 router
app.include_router(api_router, prefix="/api/v1")


@app.get("/", tags=["Root"])
def root():
    return {
        "product": settings.APP_NAME,
        "academic_title": settings.ACADEMIC_TITLE,
        "status": "Online",
        "documentation": "/docs",
        "api_v1": "/api/v1"
    }

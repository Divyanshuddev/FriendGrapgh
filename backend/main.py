from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from config import settings
from database.connection import get_db
from routes.auth import router as auth_router
from routes.connections import router as connections_router
from routes.files import router as files_router
from routes.graph import router as graph_router
from routes.groups import router as groups_router
from routes.networks import router as networks_router
from routes.people import router as people_router
from routes.search import router as search_router

app = FastAPI(
    title="FriendGraph API",
    description="Visual Friend & Relationship Network Manager API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def safe_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal error occurred."},
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.APP_NAME}


@app.get("/api/health/db")
def health_db(db: Session = Depends(get_db)):
    val = db.execute(text("SELECT 1")).scalar_one()
    return {
        "status": "ok",
        "database": "connected" if val == 1 else "unknown",
        "neon_branch": settings.NEON_BRANCH or None,
        "neon_branch_id": settings.NEON_BRANCH_ID or None,
    }


app.include_router(auth_router)
app.include_router(networks_router)
app.include_router(people_router)
app.include_router(connections_router)
app.include_router(groups_router)
app.include_router(graph_router)
app.include_router(search_router)
app.include_router(files_router)

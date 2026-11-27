from fastapi import APIRouter, Depends, Response

from auth.dependencies import get_current_user
from models.entities import User
from services.storage_service import read_profile_photo

router = APIRouter(prefix="/api/files", tags=["files"])


@router.get("/photos/{filename}")
def get_private_photo(
    filename: str,
    current_user: User = Depends(get_current_user),
):
    data, media_type = read_profile_photo(current_user.id, filename)
    return Response(
        content=data,
        media_type=media_type,
        headers={"Cache-Control": "private, max-age=3600"},
    )

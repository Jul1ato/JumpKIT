from fastapi import APIRouter
from app.mock_data import PROGRAM

router = APIRouter(prefix="/programs", tags=["programs"])


@router.get("/{program_id}")
def get_program(program_id: str):
    return PROGRAM

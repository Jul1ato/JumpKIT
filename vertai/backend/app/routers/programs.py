from fastapi import APIRouter, HTTPException
from app.mock_data import PROGRAM
from app import store

router = APIRouter(prefix="/programs", tags=["programs"])


@router.get("/{program_id}")
def get_program(program_id: str):
    # Check store first (programs keyed by user_id, so scan values)
    for prog in store.PROGRAMS.values():
        if prog.get("id") == program_id:
            return prog

    # Fall back to demo program
    if program_id == PROGRAM["id"]:
        return PROGRAM

    raise HTTPException(status_code=404, detail="Program not found")

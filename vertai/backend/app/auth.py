"""JWT authentication middleware for Supabase Auth.

Uses Supabase's JWKS endpoint to fetch public keys for token verification.
This supports both ECC (P-256) and legacy HS256 keys automatically.
"""

import ssl

import certifi
import jwt
from jwt import PyJWKClient
from fastapi import HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.config import SUPABASE_URL

security = HTTPBearer()

# Cache the JWKS client (fetches public keys from Supabase)
_jwks_client: PyJWKClient | None = None

# Build an SSL context using certifi's CA bundle (fixes macOS Python SSL errors)
_ssl_context = ssl.create_default_context(cafile=certifi.where())


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        if not SUPABASE_URL:
            raise RuntimeError("SUPABASE_URL must be set")
        jwks_url = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, ssl_context=_ssl_context)
    return _jwks_client


def _decode_token(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> dict:
    """Verify Supabase JWT and return the decoded payload."""
    token = credentials.credentials

    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "HS256"],
            audience="authenticated",
        )
        if not payload.get("sub"):
            raise HTTPException(status_code=401, detail="Invalid token: no sub claim")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> str:
    """Verify Supabase JWT and return the user_id (sub claim).

    Usage in routes:
        @router.get("/me/dashboard")
        def get_dashboard(user_id: str = Depends(get_current_user)):
            ...
    """
    return _decode_token(credentials)["sub"]


def get_current_user_email(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> str:
    """Extract the user's email from the Supabase JWT."""
    return _decode_token(credentials).get("email", "")

"""
Security module - password hashing + JWT tokens
Very simple, only the bare minimum
"""
import os
import hashlib
import hmac
import secrets
import jwt
from datetime import datetime, timedelta, UTC
from typing import Optional

# Load JWT configuration from .env
SECRET_KEY = os.getenv("JWT_SECRET_KEY")
if not SECRET_KEY:
    raise ValueError(
        "JWT_SECRET_KEY muss in .env gesetzt sein! "
        "Generiere einen mit: python -c \"import secrets; print(secrets.token_urlsafe(32))\""
    )

ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
TOKEN_EXPIRE_DAYS = int(os.getenv("JWT_EXPIRATION_DAYS", "90"))


# Not part of the stored hash: changing it invalidates every existing password
PBKDF2_ITERATIONEN = 100_000


def _ableiten(password: str, salt: str) -> str:
    """PBKDF2 of the password with this salt, as hex."""
    return hashlib.pbkdf2_hmac(
        'sha256', password.encode('utf-8'), salt.encode('utf-8'), PBKDF2_ITERATIONEN
    ).hex()


def hash_password(password: str) -> str:
    """
    Creates a secure hash from a password.

    Args:
        password: Plain-text password

    Returns:
        Hash string (safe to store)
    """
    salt = secrets.token_hex(16)
    return f"{salt}${_ableiten(password, salt)}"


def verify_password(password: str, password_hash: str) -> bool:
    """
    Checks whether a password is correct.

    Args:
        password: Entered password
        password_hash: Stored hash

    Returns:
        True if correct, False if wrong
    """
    try:
        # Split salt and hash
        salt, stored_hash = password_hash.split('$')

        # Compare in constant time so the runtime reveals nothing about the hash
        return hmac.compare_digest(_ableiten(password, salt), stored_hash)
    except (ValueError, TypeError, AttributeError):
        # Corrupt or missing hash
        return False


# ===== JWT TOKEN FUNCTIONS =====

def create_access_token(user_id: int) -> str:
    """
    Creates a JWT token for a user.

    Args:
        user_id: User ID

    Returns:
        JWT token string
    """
    # Token data
    expire = datetime.now(UTC) + timedelta(days=TOKEN_EXPIRE_DAYS)
    payload = {
        "user_id": user_id,
        "exp": expire  # expiry date
    }

    # Create the token
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    return token


def decode_access_token(token: str) -> Optional[int]:
    """
    Decodes a JWT token and returns the user_id.

    Args:
        token: JWT token string

    Returns:
        user_id, or None if invalid
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        return user_id
    except jwt.ExpiredSignatureError:
        # Token expired
        return None
    except jwt.InvalidTokenError:
        # Token invalid
        return None

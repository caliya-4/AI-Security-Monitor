from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class LoginAttempt(BaseModel):
    ip: str
    status: str  # "failed" or "success"
    timestamp: Optional[str] = None  # ISO string

class LogEntry(BaseModel):
    ip: str
    status: str
    timestamp: str
    flagged: bool = False
    attempt_count: int = 1
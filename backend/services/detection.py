from backend.database import logs_collection
from datetime import datetime, timedelta

THRESHOLD = 5  # flag after 5 failed attempts
TIME_WINDOW_MINUTES = 10

async def evaluate_threat(ip: str) -> dict:
    """
    Count failed attempts from this IP in the last N minutes.
    If >= THRESHOLD, mark as flagged.
    """
    cutoff = datetime.utcnow() - timedelta(minutes=TIME_WINDOW_MINUTES)

    count = await logs_collection.count_documents({
        "ip": ip,
        "status": "failed",
        "timestamp": {"$gte": cutoff.isoformat()}
    })

    flagged = count >= THRESHOLD
    return {"count": count, "flagged": flagged}
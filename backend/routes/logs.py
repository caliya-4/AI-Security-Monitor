# ============================================================
# routes/logs.py  —  All log-related API endpoints
# Week 2 additions: /stats, /analyze, /clear
# ============================================================

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timedelta
from database import logs_collection
from services.detection import evaluate_threat
from services.ai_service import analyze_threat
from services.alert_service import send_discord_alert

router = APIRouter()


# ── Models ────────────────────────────────────────────────

class LoginAttempt(BaseModel):
    ip: str
    status: str          # "failed" | "success"
    timestamp: str | None = None

class AnalyzeRequest(BaseModel):
    ip: str


# ── POST /log ─────────────────────────────────────────────

@router.post("/log")
async def ingest_log(attempt: LoginAttempt):
    """
    Accept a login attempt, store it, run detection logic.
    If suspicious → trigger AI analysis + alert.
    """
    timestamp = attempt.timestamp or datetime.utcnow().isoformat()

    await logs_collection.insert_one({
        "ip": attempt.ip,
        "status": attempt.status,
        "timestamp": timestamp,
        "flagged": False,
        "ai_analysis": None,
    })

    result = {"logged": True, "flagged": False}

    if attempt.status == "failed":
        detection = await evaluate_threat(attempt.ip)

        if detection["flagged"]:
            # Pull recent timestamps for AI context
            cursor = logs_collection.find(
                {"ip": attempt.ip, "status": "failed"},
                {"timestamp": 1, "_id": 0}
            ).sort("timestamp", -1).limit(10)
            recent = await cursor.to_list(length=10)
            timestamps = [r["timestamp"] for r in recent]

            # AI analysis
            ai_result = await analyze_threat(
                attempt.ip, detection["count"], timestamps
            )

            # Mark all logs for this IP as flagged
            await logs_collection.update_many(
                {"ip": attempt.ip},
                {"$set": {"flagged": True, "ai_analysis": ai_result}}
            )

            # Discord alert
            await send_discord_alert(
                attempt.ip,
                ai_result.get("severity", "unknown"),
                ai_result.get("recommendation", "Investigate immediately."),
            )

            result["flagged"] = True
            result["ai_analysis"] = ai_result

    return result


# ── GET /logs ─────────────────────────────────────────────

@router.get("/logs")
async def get_logs(limit: int = 100):
    """Return most recent logs, newest first."""
    cursor = logs_collection.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit)
    return await cursor.to_list(length=limit)


# ── GET /flagged ──────────────────────────────────────────

@router.get("/flagged")
async def get_flagged():
    """Return all flagged IPs with their AI analysis."""
    # Deduplicate — one entry per unique IP, most recent
    pipeline = [
        {"$match": {"flagged": True}},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id": "$ip",
            "ip": {"$first": "$ip"},
            "timestamp": {"$first": "$timestamp"},
            "status": {"$first": "$status"},
            "flagged": {"$first": "$flagged"},
            "ai_analysis": {"$first": "$ai_analysis"},
        }},
        {"$project": {"_id": 0}},
        {"$sort": {"timestamp": -1}},
    ]
    cursor = logs_collection.aggregate(pipeline)
    return await cursor.to_list(length=50)


# ── GET /stats ────────────────────────────────────────────

@router.get("/stats")
async def get_stats():
    """Summary stats for dashboard header cards."""
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    total = await logs_collection.count_documents({})
    failed = await logs_collection.count_documents({"status": "failed"})
    flagged = await logs_collection.count_documents({"flagged": True})
    today = await logs_collection.count_documents({
        "timestamp": {"$gte": today_start.isoformat()}
    })

    # Unique IPs (aggregation)
    pipeline = [{"$group": {"_id": "$ip"}}, {"$count": "count"}]
    result = await logs_collection.aggregate(pipeline).to_list(1)
    unique_ips = result[0]["count"] if result else 0

    return {
        "total": total,
        "failed": failed,
        "flagged": flagged,
        "unique_ips": unique_ips,
        "logs_today": today,
    }


# ── POST /analyze ─────────────────────────────────────────

@router.post("/analyze")
async def analyze_ip(req: AnalyzeRequest):
    """
    Manually trigger AI analysis for a specific IP.
    Useful when auto-analysis failed or needs refresh.
    """
    # Count failed attempts
    count = await logs_collection.count_documents({
        "ip": req.ip, "status": "failed"
    })

    if count == 0:
        raise HTTPException(status_code=404, detail="No failed attempts found for this IP")

    # Get timestamps
    cursor = logs_collection.find(
        {"ip": req.ip, "status": "failed"},
        {"timestamp": 1, "_id": 0}
    ).sort("timestamp", -1).limit(10)
    recent = await cursor.to_list(length=10)
    timestamps = [r["timestamp"] for r in recent]

    ai_result = await analyze_threat(req.ip, count, timestamps)

    await logs_collection.update_many(
        {"ip": req.ip},
        {"$set": {"flagged": True, "ai_analysis": ai_result}}
    )

    return {"ip": req.ip, "analysis": ai_result}


# ── DELETE /clear ─────────────────────────────────────────

@router.delete("/clear")
async def clear_logs():
    """Dev endpoint — wipe all logs. Disable in production."""
    result = await logs_collection.delete_many({})
    return {"deleted": result.deleted_count}
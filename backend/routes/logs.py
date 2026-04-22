from fastapi import APIRouter
from backend.models import LoginAttempt
from backend.database import logs_collection
from backend.services.detection import evaluate_threat
from backend.services.ai_service import analyze_threat
from backend.services.alert_service import send_discord_alert
from datetime import datetime

router = APIRouter()

@router.post("/log")
async def ingest_log(attempt: LoginAttempt):
    timestamp = attempt.timestamp or datetime.utcnow().isoformat()

    # Store the log
    await logs_collection.insert_one({
        "ip": attempt.ip,
        "status": attempt.status,
        "timestamp": timestamp,
        "flagged": False,
        "ai_analysis": None
    })

    result = {"logged": True, "flagged": False}

    # Run detection only on failed attempts
    if attempt.status == "failed":
        detection = await evaluate_threat(attempt.ip)

        if detection["flagged"]:
            # Fetch recent timestamps for this IP
            cursor = logs_collection.find(
                {"ip": attempt.ip, "status": "failed"},
                {"timestamp": 1}
            ).sort("timestamp", -1).limit(10)
            recent = await cursor.to_list(length=10)
            timestamps = [r["timestamp"] for r in recent]

            # Run AI analysis
            ai_result = await analyze_threat(attempt.ip, detection["count"], timestamps)

            # Update all logs for this IP as flagged
            await logs_collection.update_many(
                {"ip": attempt.ip},
                {"$set": {"flagged": True, "ai_analysis": ai_result}}
            )

            # Send alert
            await send_discord_alert(attempt.ip, ai_result["severity"], ai_result["recommendation"])

            result["flagged"] = True
            result["ai_analysis"] = ai_result

    return result


@router.get("/logs")
async def get_logs():
    cursor = logs_collection.find({}, {"_id": 0}).sort("timestamp", -1).limit(100)
    return await cursor.to_list(length=100)


@router.get("/flagged")
async def get_flagged():
    cursor = logs_collection.find(
        {"flagged": True},
        {"_id": 0}
    ).sort("timestamp", -1)
    return await cursor.to_list(length=50)
# ============================================================
# services/alert_service.py
# Week 3: Discord webhook alerts with rich embed formatting
# ============================================================

import httpx
import os
from dotenv import load_dotenv
from datetime import datetime

load_dotenv()

WEBHOOK_URL = os.getenv("DISCORD_WEBHOOK_URL")

SEVERITY_COLORS = {
    "critical": 0xFF2244,   # red
    "high":     0xFF6600,   # orange
    "medium":   0xF5C518,   # yellow
    "low":      0x2ECC8A,   # green
}

SEVERITY_EMOJI = {
    "critical": "🔴",
    "high":     "🟠",
    "medium":   "🟡",
    "low":      "🟢",
}

THREAT_EMOJI = {
    "brute_force":          "⚡",
    "credential_stuffing":  "🗝️",
    "port_scan":            "📡",
    "unknown":              "❓",
}


async def send_discord_alert(ip: str, severity: str, recommendation: str,
                              threat_type: str = "unknown", attempt_count: int = 0):
    """
    Send a formatted Discord embed when a threat is detected.
    Falls back to console log if no webhook is configured.
    """

    # Console fallback (always runs in dev)
    emoji = SEVERITY_EMOJI.get(severity, "⚠️")
    print(f"\n{emoji} [ALERT] {severity.upper()} threat from {ip}")
    print(f"   Type: {threat_type}")
    print(f"   Action: {recommendation}\n")

    if not WEBHOOK_URL:
        return  # No webhook configured — console only

    color = SEVERITY_COLORS.get(severity, 0x888888)
    threat_icon = THREAT_EMOJI.get(threat_type, "❓")

    payload = {
        "username": "AI-Sec Monitor",
        "avatar_url": "https://i.imgur.com/5vWnKNE.png",
        "embeds": [
            {
                "title": f"{emoji} Security Alert — {severity.upper()} Severity",
                "color": color,
                "fields": [
                    {
                        "name": "🌐 IP Address",
                        "value": f"`{ip}`",
                        "inline": True,
                    },
                    {
                        "name": f"{threat_icon} Threat Type",
                        "value": threat_type.replace("_", " ").title(),
                        "inline": True,
                    },
                    {
                        "name": "🔢 Failed Attempts",
                        "value": str(attempt_count) if attempt_count else "≥5",
                        "inline": True,
                    },
                    {
                        "name": "📋 Recommended Action",
                        "value": recommendation,
                        "inline": False,
                    },
                ],
                "footer": {
                    "text": f"AI-Sec Monitor • {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}",
                },
                "thumbnail": {
                    "url": "https://i.imgur.com/shield.png",
                },
            }
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(WEBHOOK_URL, json=payload)
            if resp.status_code not in (200, 204):
                print(f"[WARN] Discord webhook returned {resp.status_code}")
    except Exception as e:
        print(f"[WARN] Discord alert failed: {e}")
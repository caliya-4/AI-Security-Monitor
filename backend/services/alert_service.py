import httpx
import os
from dotenv import load_dotenv

load_dotenv()

WEBHOOK_URL = os.getenv("DISCORD_WEBHOOK_URL")

async def send_discord_alert(ip: str, severity: str, recommendation: str):
    if not WEBHOOK_URL:
        print(f"[ALERT] Suspicious IP: {ip} | Severity: {severity}")
        return

    payload = {
        "content": f"🚨 **Security Alert**\n**IP:** `{ip}`\n**Severity:** `{severity}`\n**Action:** {recommendation}"
    }

    async with httpx.AsyncClient() as client:
        await client.post(WEBHOOK_URL, json=payload)
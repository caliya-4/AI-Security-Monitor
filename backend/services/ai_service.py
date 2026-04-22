import anthropic
import os
from dotenv import load_dotenv

load_dotenv()

client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

async def analyze_threat(ip: str, attempt_count: int, timestamps: list[str]) -> dict:
    """
    Send log data to Claude for threat analysis.
    Returns: threat_type, severity, recommendation
    """
    prompt = f"""
You are a cybersecurity analyst. Analyze this login activity log:

IP Address: {ip}
Failed Login Attempts: {attempt_count}
Timestamps: {', '.join(timestamps[-5:])}

Respond ONLY in this JSON format (no markdown, no explanation outside JSON):
{{
  "threat_type": "brute_force | credential_stuffing | port_scan | unknown",
  "severity": "low | medium | high | critical",
  "recommendation": "a short, specific action to take"
}}
"""

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=300,
        messages=[{"role": "user", "content": prompt}]
    )

    import json
    raw = message.content[0].text.strip()
    return json.loads(raw)
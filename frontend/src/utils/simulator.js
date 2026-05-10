// ============================================================
// ATTACK SIMULATOR — Generates realistic login attempt patterns
// for testing and demo purposes. Used in Week 3 test suite.
// ============================================================

import { sendLoginAttempt } from "../api/client";

// Realistic attacker IP pools
const ATTACKER_IPS = [
  "185.220.101.47",  // Tor exit node range
  "194.165.16.95",
  "45.142.212.100",
  "91.108.4.1",
  "103.251.167.20",
  "198.96.155.3",
];

const NORMAL_IPS = [
  "10.0.0.12",
  "192.168.1.50",
  "172.16.5.20",
  "10.10.0.5",
];

// Delay utility
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Scenario Runners ──────────────────────────────────────

/**
 * SCENARIO 1: Brute Force
 * One IP hammers the endpoint with rapid failed logins
 */
export async function runBruteForce(ip, onProgress) {
  const attempts = 8;
  for (let i = 0; i < attempts; i++) {
    await sendLoginAttempt(ip || ATTACKER_IPS[0], "failed");
    onProgress?.(`Brute force: attempt ${i + 1}/${attempts}`);
    await sleep(300);
  }
}

/**
 * SCENARIO 2: Credential Stuffing
 * Multiple IPs each make a few attempts (simulates bought credential lists)
 */
export async function runCredentialStuffing(onProgress) {
  for (let i = 0; i < ATTACKER_IPS.length; i++) {
    const ip = ATTACKER_IPS[i];
    const attempts = Math.floor(Math.random() * 3) + 4; // 4-6 attempts
    for (let j = 0; j < attempts; j++) {
      await sendLoginAttempt(ip, "failed");
      await sleep(200);
    }
    onProgress?.(`Credential stuffing: IP ${i + 1}/${ATTACKER_IPS.length} done`);
    await sleep(500);
  }
}

/**
 * SCENARIO 3: Normal Traffic Mix
 * Mix of successful and failed logins across normal-looking IPs
 */
export async function runNormalTraffic(onProgress) {
  const events = 15;
  for (let i = 0; i < events; i++) {
    const ip = NORMAL_IPS[Math.floor(Math.random() * NORMAL_IPS.length)];
    // 80% success rate = normal behavior
    const status = Math.random() < 0.8 ? "success" : "failed";
    await sendLoginAttempt(ip, status);
    onProgress?.(`Normal traffic: event ${i + 1}/${events}`);
    await sleep(150);
  }
}

/**
 * SCENARIO 4: Slow Burn Attack
 * Attacker spreads attempts over time to evade rate limits
 */
export async function runSlowBurn(ip, onProgress) {
  const attempts = 6;
  for (let i = 0; i < attempts; i++) {
    await sendLoginAttempt(ip || ATTACKER_IPS[2], "failed");
    onProgress?.(`Slow burn: attempt ${i + 1}/${attempts} (simulating delay)`);
    await sleep(800); // slower cadence
  }
}

export const SCENARIOS = [
  {
    id: "brute_force",
    label: "Brute Force",
    description: "8 rapid failed attempts from one IP → triggers flag + AI analysis",
    icon: "⚡",
    color: "#ff2244",
    run: (onProgress) => runBruteForce(ATTACKER_IPS[0], onProgress),
  },
  {
    id: "credential_stuffing",
    label: "Credential Stuffing",
    description: "6 IPs each attempting 4-6 logins → multiple flags",
    icon: "🔑",
    color: "#ff6600",
    run: runCredentialStuffing,
  },
  {
    id: "normal_traffic",
    label: "Normal Traffic",
    description: "15 mixed events across normal IPs → no flags",
    icon: "✅",
    color: "#00cc88",
    run: runNormalTraffic,
  },
  {
    id: "slow_burn",
    label: "Slow Burn Attack",
    description: "6 spaced attempts from one IP → tests time-window logic",
    icon: "🐢",
    color: "#aa44ff",
    run: (onProgress) => runSlowBurn(ATTACKER_IPS[2], onProgress),
  },
];
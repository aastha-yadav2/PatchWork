# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| `0.1.x` (Main) | :white_check_mark: |
| `< 0.1.0` | :x:                |

---

## Reporting a Vulnerability

We take the security of PATCHWORK and player data seriously. If you discover a security vulnerability or exploit in our Devvit application, please report it responsibly.

### Disclosure Process
1. **Do NOT open a public GitHub issue** for undisclosed security vulnerabilities.
2. Please report findings via **GitHub Private Vulnerability Reporting** on the repository:
   - Navigate to **Security** → **Advisories** → **Report a vulnerability**.
   - Or email the maintainers directly at `aastha.yadav.dev@gmail.com`.
3. Include the following details in your report:
   - Detailed description of the vulnerability.
   - Exact steps or code to reproduce the behavior.
   - Potential impact (e.g., bypassing Redis duplicate checks, client-side injection).
   - Any recommended remediation steps.

### Response Timeline
- **Initial Response**: Within 48 hours acknowledging receipt of the report.
- **Triage & Status Update**: Within 5 business days detailing confirmation and timeline.
- **Fix & Disclosure**: Coordinated patch deployed to Reddit Devvit and disclosed after remediation.

---

## Security Architecture & Design Principles

### 1. Reddit Devvit Sandboxing
PATCHWORK runs within Reddit's sandboxed Devvit Web runtime. The application:
- Does not execute arbitrary scripts, `eval()`, or unvetted external scripts.
- Uses strict Content Security Policies (CSP) enforced by Devvit Web.
- Does not import or expose third-party analytics, tracking pixels, or non-essential external endpoints.

### 2. Zero External Cloud Dependencies
- All persistence runs directly on Reddit's native infrastructure via `@devvit/web/server` and its backing Redis instance.
- No third-party database credentials (Firebase, Supabase, AWS, etc.) are embedded, eliminating credential leakage attack vectors.

### 3. Server-Side Campaign & Rate Guarding
- **Atomic Concurrency**: Contributions to community progress utilize atomic Redis operations (`hSetNX` and `incrBy`).
- **Date Boundary Validation**: The server validates incoming submissions against the active UTC date key, preventing submission against past or future campaign keys.
- **Payload Sanitization**: Server routes validate payload types and boundaries before executing Redis operations.

### 4. Client Board Isolation
- Puzzles execute in isolated client-side memory.
- There is no peer-to-peer or shared multiplayer state that allows one user to tamper with or disrupt another player's circuit board.

---
name: ops
description: Set up, deploy and check the web app's environments with the devops role — Docker / Caddy (free HTTPS) / a VPS when nothing exists yet, deploys of client-side (static) or server-side (SSR) apps with zero downtime and rollback, Telegram alerts, read-only health and security checks. Deploys and server changes run only after the person types "deploy <env>" / "setup <env>" (a mod enforces it). A shortcut for the dev skill's ops mode. Use when the user calls /ops or asks to deploy, set up a server or check an environment.
---
# /ops setup [env] | deploy <env> [branch | commit] | check [env]

Shortcut for `/dev ops`: read `../dev/SKILL.md` (same plugin; its `SKILL_DIR` is the `dev` directory next to this
one), then run exactly as if the user typed `/dev ops <args>`, following the "Ops" section in `../dev/modes.md`, in
this tab.

- `setup` → what the repo or the server lacks: Dockerfile, compose, Caddyfile, deploy / rollback scripts, alerts; the
  server (Docker, firewall, ssh by key) only after "setup <env>".
- `deploy <env>` → shows what will ship, then waits for the person's "deploy <env>".
- `check [env]` → health, version, resources, certificates, security headers, dependency audit, alerts; read-only.
- The environments are `ops.targets` in `.agents/team.json`; secrets stay in the server's `.env`.

The flow, roles and rules all follow the `dev` skill; this skill adds no rules.

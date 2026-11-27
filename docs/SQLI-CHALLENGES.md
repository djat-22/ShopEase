# SQL Injection Challenges (compatibility copy)

The authoritative catalog is **[../SQLI_CHALLENGES.md](../SQLI_CHALLENGES.md)**.

The lab now exposes **50 active challenges** (`CH-001`–`CH-050`). The older
39-challenge table and the `CH-040 retired` note are obsolete:
`database/mysql/migrate-sqli-lab.sql` repurposes CH-040 as
**MySQL Comment Syntax & String Context** and adds CH-041–CH-050.

Full metadata for every challenge is available via:

```bash
curl -s http://127.0.0.1:8080/api/challenges/catalog | python3 -m json.tool
curl -s http://127.0.0.1:8080/api/challenges/CH-042 | python3 -m json.tool
```

The UI at **http://127.0.0.1:8080/challenges** has a **Details** button that
renders all 20 teaching fields.

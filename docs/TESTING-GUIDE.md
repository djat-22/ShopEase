# Testing Guide (compatibility copy)

The authoritative testing documentation is **[../TEST_CASES.md](../TEST_CASES.md)**.
Challenge payload notes are in **[../SQLI_CHALLENGES.md](../SQLI_CHALLENGES.md)**.

Key corrections from the older copy:

- Application base URL: **http://127.0.0.1:8080**, not port 3000.
- Database: **MariaDB 11.8.6**; use `LabPass123!` only in the disposable lab.
- The repository now includes a real executable runner; no external scanner is
  required to produce PASS/FAIL evidence.
- Time-based payloads use `SLEEP(2)` with a 4-second query timeout. Do not use
  `SLEEP(5)` examples from the older guide.
- Login bypass must account for bcrypt verification; see the UNION-with-known-hash
  payload used by TC-002.

```bash
# Full automated suite
cd /home/diya/ShopEase
node tests/sqli/run.js all

# Focused runs
node tests/sqli/run.js category union
node tests/sqli/run.js case TC-013
node tests/sqli/run.js rerun-failed
node tests/sqli/run.js reports
```

The frontend Lab dashboard and browser test runner were removed; run tests with
the CLI above or the `/api/lab/tests*` HTTP API. Manual challenge testing happens
in the storefront via **http://127.0.0.1:8080/challenges**.

Expected verified result: `Total 63 | PASS 63 | FAIL 0`.

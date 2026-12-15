#!/usr/bin/env python3
"""Execute the Admin Logs 90-day retention SQL against in-memory SQLite.

This is an offline SQL behavior test. It does not connect to remote Cloudflare D1.
"""
from datetime import datetime, timedelta
from pathlib import Path
import re
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "worker" / "migrations-platform" / "0008_admin_logs.sql"
SERVICE = ROOT / "worker" / "src" / "core" / "adminLogs.js"

FIXED_NOW = datetime(2026, 12, 14, 12, 0, 0)


def fixed_datetime(*args):
    # SQLite's datetime('now', '-90 days') is pinned to a fixed instant so
    # rows exactly on the retention boundary are deterministic.
    if args != ("now", "-90 days"):
        raise AssertionError(f"Unexpected datetime() call: {args!r}")
    return (FIXED_NOW - timedelta(days=90)).strftime("%Y-%m-%d %H:%M:%S")


def main():
    source = SERVICE.read_text(encoding="utf-8")
    match = re.search(r'^const PRUNE_SQL = "([^"]+)";$', source, re.MULTILINE)
    if not match:
        raise AssertionError("Could not find the Admin Logs PRUNE_SQL constant")
    prune_sql = match.group(1)
    expected_sql = "DELETE FROM admin_logs WHERE created_at < datetime('now', '-90 days')"
    if prune_sql != expected_sql:
        raise AssertionError(f"Unexpected retention SQL: {prune_sql}")

    db = sqlite3.connect(":memory:")
    db.create_function("datetime", -1, fixed_datetime)
    try:
        db.executescript(SCHEMA.read_text(encoding="utf-8"))
        rows = [
            (1, "cms_create", "success", (FIXED_NOW - timedelta(days=89)).strftime("%Y-%m-%d %H:%M:%S")),
            (2, "cms_update", "success", (FIXED_NOW - timedelta(days=90)).strftime("%Y-%m-%d %H:%M:%S")),
            (3, "cms_delete", "success", (FIXED_NOW - timedelta(days=91)).strftime("%Y-%m-%d %H:%M:%S")),
        ]
        db.executemany(
            "INSERT INTO admin_logs (id, action_code, result_code, created_at) VALUES (?, ?, ?, ?)",
            rows,
        )

        db.execute(prune_sql)
        remaining = db.execute(
            "SELECT id FROM admin_logs ORDER BY id"
        ).fetchall()
        if remaining != [(1,), (2,)]:
            raise AssertionError(
                "Expected 89-day and exactly-90-day rows to remain, "
                f"and 91-day row to be deleted; found {remaining}"
            )

        print("Admin Logs 89/90/91-day SQLite retention boundary: PASS")
        print("Executed the exact PRUNE_SQL against the 0008 admin_logs schema.")
        print("Remote Cloudflare D1 behavior/application: NOT TESTED.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

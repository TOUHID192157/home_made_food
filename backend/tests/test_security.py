import unittest
import asyncio
import json
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from starlette.requests import Request

from src.core import security
from src.main import app, database_unavailable
from src.db.models import Base, LoginAttempt, RefreshToken, User
from src.schemas.auth import LoginInput, RegisterInput
from src.services import auth
from src.main import app


class SecurityTests(unittest.TestCase):
    def test_argon2_password_hash_verifies_only_matching_password(self):
        stored = security.hash_password("StrongPassword123")
        self.assertTrue(stored.startswith("$argon2id$"))
        self.assertTrue(security.verify_password("StrongPassword123", stored))
        self.assertFalse(security.verify_password("WrongPassword123", stored))

    def test_access_jwt_round_trip_and_subject(self):
        previous = security.settings.jwt_secret
        security.settings.jwt_secret = "test-only-secret-that-is-long-enough-0123456789"
        try:
            subject = uuid4()
            token, _ = security.issue_access_token(subject)
            self.assertEqual(security.decode_access_token(token), subject)
        finally:
            security.settings.jwt_secret = previous

    def test_versioned_api_routes_are_registered(self):
        paths = app.openapi()["paths"]
        self.assertIn("/api/v1/auth/register", paths)
        self.assertIn("/api/v1/auth/refresh", paths)
        self.assertIn("/api/v1/catalog/meals", paths)
        self.assertIn("/api/v1/marketplace/cart", paths)
        self.assertIn("/api/v1/marketplace/grocery-list", paths)
        self.assertIn("/api/v1/marketplace/orders", paths)
        self.assertIn("/api/v1/chef/meals", paths)
        self.assertIn("/api/v1/supplier/products", paths)
        self.assertIn("/api/v1/partner/orders/{order_number}", paths)
        self.assertIn("/api/v1/admin/users", paths)
        self.assertIn("/api/v1/admin/users/{account_id}", paths)

    def test_database_connection_failure_returns_retryable_503(self):
        scope = {
            "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
            "method": "POST", "scheme": "http", "path": "/api/v1/auth/register",
            "raw_path": b"/api/v1/auth/register", "query_string": b"", "headers": [],
            "server": ("test", 80), "client": ("127.0.0.1", 50000),
        }
        request = Request(scope)
        error = OperationalError("SELECT 1", {}, OSError("DNS resolution failed"))

        response = asyncio.run(database_unavailable(request, error))

        self.assertEqual(app.exception_handlers[OperationalError], database_unavailable)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["retry-after"], "5")
        self.assertIn("Database is unavailable", json.loads(response.body)["detail"])

    def test_public_registration_creates_customer_and_refresh_rotation_detects_reuse(self):
        previous = security.settings.jwt_secret
        security.settings.jwt_secret = "test-only-secret-that-is-long-enough-0123456789"
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine, tables=[User.__table__, RefreshToken.__table__, LoginAttempt.__table__])
        try:
            with Session(engine) as db:
                issued = auth.register(db, RegisterInput(name="Test Customer", email="test@example.com", password="StrongPassword123"))
                self.assertEqual(issued["user"].role, "customer")
                rotated = auth.refresh(db, issued["refresh_token"])
                self.assertNotEqual(rotated["refresh_token"], issued["refresh_token"])
                with self.assertRaises(HTTPException) as raised:
                    auth.refresh(db, issued["refresh_token"])
                self.assertEqual(raised.exception.status_code, 401)
                self.assertEqual(db.query(RefreshToken).filter(RefreshToken.revoked_at.is_(None)).count(), 0)
        finally:
            engine.dispose()
            security.settings.jwt_secret = previous

    def test_partner_registration_stays_pending_until_approval(self):
        previous = security.settings.jwt_secret
        security.settings.jwt_secret = "test-only-secret-that-is-long-enough-0123456789"
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine, tables=[User.__table__, RefreshToken.__table__, LoginAttempt.__table__])
        try:
            with Session(engine) as db:
                issued = auth.register(db, RegisterInput(name="Home Chef", email="chef@example.com", password="StrongPassword123", role="chef"))
                self.assertEqual(issued["user"].role, "chef")
                self.assertEqual(issued["user"].status, "pending")
        finally:
            engine.dispose()
            security.settings.jwt_secret = previous

    def test_admin_registration_requires_bootstrap_code_and_is_single_use(self):
        previous_secret = security.settings.jwt_secret
        previous_code = security.settings.admin_bootstrap_code
        security.settings.jwt_secret = "test-only-secret-that-is-long-enough-0123456789"
        security.settings.admin_bootstrap_code = "one-time-test-admin-code"
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine, tables=[User.__table__, RefreshToken.__table__, LoginAttempt.__table__])
        try:
            with Session(engine) as db:
                issued = auth.register(db, RegisterInput(name="Admin User", email="admin@example.com", password="StrongPassword123", role="admin", admin_code="one-time-test-admin-code"))
                self.assertEqual(issued["user"].role, "admin")
                with self.assertRaises(HTTPException) as raised:
                    auth.register(db, RegisterInput(name="Second Admin", email="admin2@example.com", password="StrongPassword123", role="admin", admin_code="one-time-test-admin-code"))
                self.assertEqual(raised.exception.status_code, 403)
        finally:
            engine.dispose()
            security.settings.jwt_secret = previous_secret
            security.settings.admin_bootstrap_code = previous_code

    def test_login_throttle_limits_repeated_failures(self):
        previous = security.settings.jwt_secret
        security.settings.jwt_secret = "test-only-secret-that-is-long-enough-0123456789"
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine, tables=[User.__table__, RefreshToken.__table__, LoginAttempt.__table__])
        try:
            with Session(engine) as db:
                for _ in range(5):
                    with self.assertRaises(HTTPException) as raised:
                        auth.login(db, LoginInput(email="nobody@example.com", password="wrong-password"), "192.0.2.10")
                    self.assertEqual(raised.exception.status_code, 401)
                with self.assertRaises(HTTPException) as raised:
                    auth.login(db, LoginInput(email="nobody@example.com", password="wrong-password"), "192.0.2.10")
                self.assertEqual(raised.exception.status_code, 429)
        finally:
            engine.dispose()
            security.settings.jwt_secret = previous


if __name__ == "__main__":
    unittest.main()

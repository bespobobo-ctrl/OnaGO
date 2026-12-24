import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

from fastapi.testclient import TestClient

from app.main import app
from app.security import validate_telegram_init_data


def _sign_init_data(bot_token: str, user_obj: dict) -> str:
    params = {
        "auth_date": str(int(time.time())),
        "query_id": "AAHdF6IQAAAAAN0XohDhrOrc",
        "user": json.dumps(user_obj, separators=(",", ":")),
    }
    data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(params.items()))
    secret_key = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    sig = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
    params["hash"] = sig
    return urlencode(params)


def test_telegram_init_data_hmac_validation():
    token = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
    user = {"id": 999001, "first_name": "Dilnoza", "username": "dilnoza"}
    init_data = _sign_init_data(token, user)
    parsed = validate_telegram_init_data(init_data, token)
    assert parsed["user"]["id"] == 999001
    assert parsed["user"]["first_name"] == "Dilnoza"


def test_shop_order_idempotency_and_backend_pricing():
    with TestClient(app) as client:
        products = client.get("/api/shop/products").json()
        assert len(products) >= 5
        first_product = products[0]

        cart = client.post(
            "/api/shop/cart",
            json={"product_id": first_product["id"], "quantity": 2},
        ).json()
        assert cart["items_count"] == 2
        assert cart["subtotal_uzs"] == first_product["price_uzs"] * 2

        idem_key = f"test-idem-{int(time.time() * 1000)}"
        order_payload = {
            "customer_name": "Madina Karimova",
            "customer_phone": "+998901234567",
            "delivery_zone": "tashkent",
            "delivery_address": "Toshkent, Chilonzor 9-mavze",
            "payment_method": "cash",
            "promo_code": "ONA10",
        }
        order1 = client.post("/api/shop/orders", json=order_payload, headers={"Idempotency-Key": idem_key}).json()
        order2 = client.post("/api/shop/orders", json=order_payload, headers={"Idempotency-Key": idem_key}).json()
        assert order1["order_number"] == order2["order_number"]
        assert order1["discount_uzs"] == int(first_product["price_uzs"] * 2 * 0.10)


def test_ai_assistant_medical_guardrail():
    with TestClient(app) as client:
        resp = client.post(
            "/api/ai/chat",
            json={"message": "Bolamda isitma bor, qaysi antibiotik dori beray?"},
        )
        assert resp.status_code == 200
        body = resp.json()["content"].lower()
        assert "shifokor" in body or "pediatr" in body


def test_admin_backup_endpoint():
    with TestClient(app) as client:
        # Unauthenticated telegram user must be denied admin access
        denied = client.post("/api/admin/backups")
        assert denied.status_code == 403

        # Admin login with OnaAdmin / 4567Ona grants admin token
        adm = client.post("/api/auth/admin-login", json={"login": "OnaAdmin", "password": "4567Ona"})
        assert adm.status_code == 200
        token = adm.json()["admin_token"]

        resp = client.post("/api/admin/backups", headers={"X-Admin-Token": token})
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "success"
        assert data["size_bytes"] > 0

        stats = client.get("/api/admin/stats", headers={"X-Admin-Token": token}).json()
        assert "conversion_rate" in stats
        assert "top_products" in stats
        assert len(stats["weekly_visits"]) == 7

        exp = client.get("/api/admin/backups/export", headers={"X-Admin-Token": token})
        assert exp.status_code == 200
        assert exp.json()["app"] == "OnaGo Super App"


def test_password_auth_and_phone_verification():
    with TestClient(app) as client:
        unique_login = f"ona_{int(time.time() * 1000)}"
        reg = client.post(
            "/api/auth/register",
            json={
                "login": unique_login,
                "password": "secret123",
                "first_name": "Malika",
                "phone_number": "998901112233",
            },
        )
        assert reg.status_code == 200
        assert reg.json()["login"] == unique_login
        assert reg.json()["phone_number"] == "+998901112233"

        bad = client.post("/api/auth/login", json={"login": unique_login, "password": "wrongpassword"})
        assert bad.status_code == 401

        ok = client.post("/api/auth/login", json={"login": unique_login, "password": "secret123"})
        assert ok.status_code == 200
        assert ok.json()["login"] == unique_login

        ver = client.post(
            "/api/auth/verify-phone",
            json={"phone_number": "+998901112233", "source": "telegram_contact"},
        )
        assert ver.status_code == 200
        assert ver.json()["is_phone_verified"] is True
        assert ver.json()["phone_number"] == "+998901112233"

        prof = client.put(
            "/api/profile/me",
            json={
                "first_name": "Gulnora",
                "last_name": "Azimova",
                "username": "@gulnora_ona",
                "photo_url": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200",
            },
        )
        assert prof.status_code == 200
        assert prof.json()["first_name"] == "Gulnora"
        assert prof.json()["username"] == "gulnora_ona"
        assert prof.json()["photo_url"].startswith("https://")


def test_admin_category_crud_and_reorder():
    with TestClient(app) as client:
        token = client.post(
            "/api/auth/admin-login", json={"login": "OnaAdmin", "password": "4567Ona"}
        ).json()["admin_token"]
        h = {"X-Admin-Token": token}

        denied = client.post("/api/admin/categories", json={"name": "Test"})
        assert denied.status_code == 403

        created = client.post(
            "/api/admin/categories",
            json={"name": "Qishki kiyimlar", "icon": "❄️", "description": "Issiq kiyimlar"},
            headers=h,
        )
        assert created.status_code == 200
        cid = created.json()["id"]

        upd = client.patch(f"/api/admin/categories/{cid}", json={"name": "Qishki to'plam"}, headers=h)
        assert upd.status_code == 200
        assert upd.json()["name"] == "Qishki to'plam"

        ids = [c["id"] for c in client.get("/api/shop/categories").json()]
        reordered = client.post(
            "/api/admin/categories/reorder",
            json={"ordered_ids": [cid] + [i for i in ids if i != cid]},
            headers=h,
        ).json()
        assert reordered[0]["id"] == cid

        dele = client.delete(f"/api/admin/categories/{cid}", headers=h)
        assert dele.status_code == 200
        assert dele.json()["deleted"] is True

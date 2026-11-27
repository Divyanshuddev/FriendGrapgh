import uuid
from fastapi.testclient import TestClient

from main import app


def _csrf_headers(client: TestClient) -> dict[str, str]:
    token = client.cookies.get("fg_csrf", "")
    return {"X-CSRF-Token": token} if token else {}


def test_full_friendgraph_flow_and_isolation():
    suffix = uuid.uuid4().hex[:8]
    email_a = f"alice_{suffix}@example.com"
    email_b = f"bob_{suffix}@example.com"

    client_a = TestClient(app)
    client_b = TestClient(app)

    # 1. Register User A
    r = client_a.post(
        "/api/auth/register",
        json={"name": "Alice Test", "email": email_a, "password": "StrongPassword123!"},
    )
    assert r.status_code == 201, r.text
    assert r.json()["email"] == email_a
    assert "fg_session" in client_a.cookies
    assert "fg_csrf" in client_a.cookies

    # 2. Verify /me and default seeded groups + Personal Network
    me = client_a.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["name"] == "Alice Test"

    groups = client_a.get("/api/groups")
    assert groups.status_code == 200
    group_names = {g["name"] for g in groups.json()}
    assert "Best Friends" in group_names
    assert "College Friends" in group_names
    assert len(groups.json()) >= 8

    nets = client_a.get("/api/networks")
    assert nets.status_code == 200
    assert len(nets.json()) >= 1
    net_id = nets.json()[0]["id"]

    # 3. CSRF protection check on mutating endpoint
    bad_post = client_a.post("/api/networks", json={"name": "No CSRF"})
    assert bad_post.status_code == 403

    # 4. Create second network
    net2 = client_a.post(
        "/api/networks",
        json={"name": "College Circle", "description": "Campus friends"},
        headers=_csrf_headers(client_a),
    )
    assert net2.status_code == 201
    net2_id = net2.json()["id"]

    # 5. Create people: Rahul, Aman, Priya, Ankit, Neha, Rohan
    names = ["Rahul", "Aman", "Priya", "Ankit", "Neha", "Rohan"]
    people_ids = {}
    for idx, name in enumerate(names):
        resp = client_a.post(
            "/api/people",
            json={
                "name": f"{name} Sharma" if name == "Rahul" else name,
                "nickname": name,
                "location": "Lucknow" if name == "Rahul" else "Delhi",
                "relationship_category": "College Friend",
                "company": "ABC Technologies" if name == "Rahul" else None,
                "tags": ["friend", "college"],
                "custom_fields": [{"label": "Hometown", "value": "Lucknow"}],
                "network_id": net_id,
                "node_position_x": 100.0 + idx * 120.0,
                "node_position_y": 150.0,
                "node_style": {"color": "#635BDB", "shape": "rounded"},
            },
            headers=_csrf_headers(client_a),
        )
        assert resp.status_code == 201, resp.text
        people_ids[name] = resp.json()["id"]

    # 6. Connect Rahul -> Aman, Rahul -> Priya, Aman -> Ankit, Priya -> Neha, Ankit -> Rohan
    pairs = [
        ("Rahul", "Aman", "Best Friend", False),
        ("Rahul", "Priya", "College Friend", False),
        ("Aman", "Ankit", "Colleague", True),
        ("Priya", "Neha", "Friend", False),
        ("Ankit", "Rohan", "Classmate", True),
    ]
    conn_ids = []
    for src, tgt, rel, directed in pairs:
        cr = client_a.post(
            f"/api/networks/{net_id}/connections",
            json={
                "source_person_id": people_ids[src],
                "target_person_id": people_ids[tgt],
                "relationship_type": rel,
                "is_directed": directed,
                "color": "#635BDB",
            },
            headers=_csrf_headers(client_a),
        )
        assert cr.status_code == 201, cr.text
        conn_ids.append(cr.json()["id"])

    # 7. Shortest path: Rahul -> Neha goes through Priya
    path = client_a.get(
        f"/api/networks/{net_id}/path",
        params={"from_id": people_ids["Rahul"], "to_id": people_ids["Neha"]},
    )
    assert path.status_code == 200
    pdata = path.json()
    assert pdata["connected"] is True
    assert pdata["distance"] == 2
    assert pdata["person_ids"] == [people_ids["Rahul"], people_ids["Priya"], people_ids["Neha"]]

    # 8. Mutual connections & 2nd-degree suggestions for Rahul
    mut = client_a.get(
        f"/api/networks/{net_id}/mutual-connections",
        params={"person_id": people_ids["Rahul"]},
    )
    assert mut.status_code == 200
    sugg_ids = {s["person"]["id"] for s in mut.json()["second_degree_suggestions"]}
    assert people_ids["Ankit"] in sugg_ids
    assert people_ids["Neha"] in sugg_ids

    # 9. Graph save + viewport + auto-layout
    save_res = client_a.put(
        f"/api/networks/{net_id}/graph",
        json={
            "nodes": [
                {
                    "person_id": people_ids["Rahul"],
                    "node_position_x": 420.0,
                    "node_position_y": 310.0,
                    "node_style": {"shape": "profile", "color": "#28A879"},
                }
            ],
            "settings": {"viewport": {"x": 50, "y": -20, "zoom": 1.15}},
        },
        headers=_csrf_headers(client_a),
    )
    assert save_res.status_code == 200
    rahul_node = next(n for n in save_res.json()["nodes"] if n["person_id"] == people_ids["Rahul"])
    assert rahul_node["node_position_x"] == 420.0
    assert save_res.json()["network"]["settings"]["viewport"]["zoom"] == 1.15

    layout_res = client_a.post(
        f"/api/networks/{net_id}/auto-layout",
        json={"algorithm": "radial"},
        headers=_csrf_headers(client_a),
    )
    assert layout_res.status_code == 200
    assert len(layout_res.json()["nodes"]) == 6

    # 10. Search, Export JSON/CSV, Import CSV preview + commit
    sr = client_a.get("/api/search", params={"q": "Lucknow"})
    assert sr.status_code == 200
    assert len(sr.json()["people"]) >= 1

    exp_json = client_a.get(f"/api/networks/{net_id}/export", params={"format": "json"})
    assert exp_json.status_code == 200
    assert "Rahul" in exp_json.text

    csv_payload = "name,email,location\nRahul Sharma,rahul@example.com,Lucknow\nKavya Patel,kavya@example.com,Pune\n"
    imp_dry = client_a.post(
        f"/api/networks/{net2_id}/import",
        json={"format": "csv", "content": csv_payload, "dry_run": True},
        headers=_csrf_headers(client_a),
    )
    assert imp_dry.status_code == 200
    assert imp_dry.json()["duplicate_count"] == 1
    assert imp_dry.json()["parsed_count"] == 2

    imp_commit = client_a.post(
        f"/api/networks/{net2_id}/import",
        json={"format": "csv", "content": csv_payload, "dry_run": False, "skip_duplicates": True},
        headers=_csrf_headers(client_a),
    )
    assert imp_commit.status_code == 200
    assert imp_commit.json()["imported_people_count"] == 1

    # 11. User isolation: Register User B and verify User B cannot read or modify User A resources
    rb = client_b.post(
        "/api/auth/register",
        json={"name": "Bob Isolation", "email": email_b, "password": "StrongPassword123!"},
    )
    assert rb.status_code == 201

    assert client_b.get(f"/api/networks/{net_id}").status_code == 404
    assert client_b.get(f"/api/networks/{net_id}/graph").status_code == 404
    assert client_b.get(f"/api/people/{people_ids['Rahul']}").status_code == 404
    assert (
        client_b.delete(
            f"/api/connections/{conn_ids[0]}", headers=_csrf_headers(client_b)
        ).status_code
        == 404
    )

    # 12. Logout + Re-login + Delete test accounts so DB stays clean
    assert client_a.post("/api/auth/logout", headers=_csrf_headers(client_a)).status_code == 204
    assert client_a.get("/api/auth/me").status_code == 401

    login_a = client_a.post(
        "/api/auth/login",
        json={"email": email_a, "password": "StrongPassword123!"},
    )
    assert login_a.status_code == 200

    assert client_a.delete("/api/auth/account", headers=_csrf_headers(client_a)).status_code == 204
    assert client_b.delete("/api/auth/account", headers=_csrf_headers(client_b)).status_code == 204

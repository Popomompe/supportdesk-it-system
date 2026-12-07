import json, os, sys, tempfile, threading, unittest, urllib.request, urllib.error
from http.server import ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import app

T = dict(employee="Test User", department="IT", category="Network", priority="High", description="Wi-Fi down")
A = dict(tag="ast-100", device_type="Laptop", model="Dell 5440", serial="SN1", condition="Good")


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        app.DB_PATH = os.path.join(self.tmp.name, "test.db")
        app.init_db()

    def tearDown(self):
        self.tmp.cleanup()


class TestData(Base):
    def test_seed_and_idempotent(self):
        n = len(app.list_rows("tickets")), len(app.list_rows("assets"))
        self.assertGreaterEqual(min(n), 10)
        app.init_db()
        self.assertEqual(n, (len(app.list_rows("tickets")), len(app.list_rows("assets"))))

    def test_ticket_crud(self):
        t = app.create("tickets", T)
        self.assertEqual(t["status"], "Open")
        self.assertEqual(app.update("tickets", t["id"], {"status": "In Progress"})["status"], "In Progress")
        self.assertEqual(app.update("tickets", t["id"], {"status": "Resolved"})["employee"], "Test User")
        app.delete("tickets", t["id"])
        with self.assertRaises(LookupError):
            app.get_row("tickets", t["id"])

    def test_ticket_validation(self):
        for bad in ({"priority": "Urgent"}, {"category": "Coffee"}, {"employee": " "}):
            with self.assertRaises(ValueError):
                app.create("tickets", {**T, **bad})

    def test_search_and_filter(self):
        app.create("tickets", {**T, "employee": "Zzyzx Person"})
        self.assertEqual(len(app.list_rows("tickets", {"q": "zzyzx"})), 1)
        self.assertTrue(all(r["priority"] == "High" for r in app.list_rows("tickets", {"priority": "High"})))
        self.assertTrue(all(r["status"] == "Resolved" for r in app.list_rows("tickets", {"status": "Resolved"})))

    def test_asset_crud(self):
        a = app.create("assets", A)
        self.assertEqual(a["tag"], "AST-100")
        self.assertEqual(a["assigned_to"], "")
        u = app.update("assets", a["id"], {"assigned_to": "Sipho", "condition": "Needs Repair"})
        self.assertEqual((u["assigned_to"], u["condition"]), ("Sipho", "Needs Repair"))
        with self.assertRaises(ValueError):
            app.create("assets", A)  # duplicate tag
        with self.assertRaises(ValueError):
            app.create("assets", {**A, "tag": "AST-101", "condition": "Broken"})
        app.delete("assets", a["id"])
        self.assertEqual(app.list_rows("assets", {"q": "AST-100"}), [])

    def test_summary(self):
        before = app.summary()
        app.create("tickets", T)
        after = app.summary()
        self.assertEqual(after["open_tickets"], before["open_tickets"] + 1)
        self.assertEqual(after["high_priority"], before["high_priority"] + 1)
        self.assertEqual(after["total_assets"], len(app.list_rows("assets")))

    def test_csv(self):
        app.create("tickets", {**T, "description": "=HYPERLINK(1)"})
        lines = app.to_csv("tickets").splitlines()
        self.assertTrue(lines[0].startswith("id,employee"))
        self.assertIn("'=HYPERLINK(1)", app.to_csv("tickets"))
        self.assertTrue(app.to_csv("assets").startswith("id,tag"))


class TestHttp(Base):
    def setUp(self):
        super().setUp()
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), app.H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.srv.server_address[1]}"

    def tearDown(self):
        self.srv.shutdown(); self.srv.server_close()
        super().tearDown()

    def call(self, path, method="GET", body=None):
        req = urllib.request.Request(self.base + path, method=method,
                                     data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers

    def test_api(self):
        code, body, _ = self.call("/api/tickets", "POST", T)
        self.assertEqual(code, 201)
        tid = json.loads(body)["id"]
        self.assertEqual(self.call(f"/api/tickets/{tid}", "PUT", {"status": "Resolved"})[0], 200)
        self.assertEqual(self.call("/api/tickets", "POST", {**T, "priority": "x"})[0], 400)
        self.assertEqual(self.call("/api/tickets/9999", "DELETE")[0], 404)
        self.assertEqual(self.call(f"/api/tickets/{tid}", "DELETE")[0], 200)
        self.assertIn("open_tickets", json.loads(self.call("/api/summary")[1]))

    def test_pages_and_export(self):
        code, body, _ = self.call("/")
        self.assertEqual(code, 200)
        self.assertIn(b"SupportDesk", body)
        code, _, h = self.call("/api/assets/export.csv")
        self.assertEqual(code, 200)
        self.assertIn("attachment", h["Content-Disposition"])
        self.assertEqual(self.call("/nothing.html")[0], 404)


if __name__ == "__main__":
    unittest.main()

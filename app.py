"""SupportDesk SA - IT Helpdesk & Asset Register. Python 3 standard library only."""
from contextlib import contextmanager
import csv, io, json, mimetypes, os, sqlite3, threading, webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE, "supportdesk.db")
PORT = 8000
STATUS = ["Open", "In Progress", "Resolved"]

CFG = {
    "tickets": {
        "cols": ["employee", "department", "category", "priority", "description", "status"],
        "enums": {"category": ["Password Reset", "Network", "Hardware", "Software"],
                  "priority": ["Low", "Medium", "High"], "status": STATUS},
        "defaults": {"status": "Open"}, "optional": [],
        "search": ["employee", "department", "description"], "filters": ["status", "priority"],
        "order": "id DESC"},
    "assets": {
        "cols": ["tag", "device_type", "model", "serial", "assigned_to", "condition"],
        "enums": {"condition": ["Good", "Needs Repair", "Retired"]},
        "defaults": {}, "optional": ["assigned_to"],
        "search": ["tag", "device_type", "model", "serial", "assigned_to"], "filters": ["condition"],
        "order": "tag"},
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY AUTOINCREMENT, employee TEXT NOT NULL,
  department TEXT NOT NULL, category TEXT NOT NULL, priority TEXT NOT NULL, description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS assets(id INTEGER PRIMARY KEY AUTOINCREMENT, tag TEXT NOT NULL UNIQUE,
  device_type TEXT NOT NULL, model TEXT NOT NULL, serial TEXT NOT NULL,
  assigned_to TEXT NOT NULL DEFAULT '', condition TEXT NOT NULL);
"""

SEED_TICKETS = [
    ("Thabo Mokoena", "Finance", "Password Reset", "Medium", "Locked out of Sage Pastel after password expiry.", "Open"),
    ("Naledi Dlamini", "HR", "Network", "High", "Telkom fibre line down at Sandton office, no internet for HR team.", "In Progress"),
    ("Pieter van der Merwe", "Operations", "Hardware", "High", "UPS beeping and not holding charge during load shedding. Server rack at risk.", "Open"),
    ("Ayesha Patel", "Sales", "Software", "Low", "Please install Microsoft Teams update and Adobe Reader.", "Resolved"),
    ("Sipho Nkosi", "Logistics", "Hardware", "Medium", "Laptop screen flickers and battery drains in under an hour.", "In Progress"),
    ("Lerato Khumalo", "Marketing", "Software", "Medium", "Canva and Office 365 sign-in keeps failing.", "Open"),
    ("Johan Botha", "Finance", "Network", "High", "VPN will not connect from home, needed for month-end close.", "Open"),
    ("Zanele Mthembu", "Reception", "Hardware", "Low", "Receptionist printer jams on every second page.", "Resolved"),
    ("Kagiso Molefe", "Legal", "Password Reset", "Low", "Forgot email password after leave.", "Resolved"),
    ("Fatima Adams", "Operations", "Network", "Medium", "Wi-Fi drops in the Cape Town warehouse every afternoon.", "Open"),
]
SEED_ASSETS = [
    ("AST-001", "Laptop", "Dell Latitude 5440", "DL5440-ZA1001", "Thabo Mokoena", "Good"),
    ("AST-002", "Laptop", "Lenovo ThinkPad T14", "LT14-ZA2002", "Naledi Dlamini", "Good"),
    ("AST-003", "Laptop", "HP EliteBook 840 G9", "HP840-ZA3003", "Sipho Nkosi", "Needs Repair"),
    ("AST-004", "Laptop", "Apple MacBook Air M2", "MBA-ZA4004", "Lerato Khumalo", "Good"),
    ("AST-005", "Monitor", "Dell P2422H 24 inch", "DP24-ZA5005", "Johan Botha", "Good"),
    ("AST-006", "Printer", "HP LaserJet Pro M404", "HPLJ-ZA6006", "Reception", "Needs Repair"),
    ("AST-007", "UPS", "APC Back-UPS 1500VA", "APC-ZA7007", "Server Room", "Needs Repair"),
    ("AST-008", "Router", "MikroTik hAP ax3", "MT-ZA8008", "Cape Town Warehouse", "Good"),
    ("AST-009", "Tablet", "Samsung Galaxy Tab A9", "SGT-ZA9009", "", "Good"),
    ("AST-010", "Laptop", "Acer Aspire 5 (2019)", "ACR-ZA1010", "", "Retired"),
]


@contextmanager
def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    try:
        with c:
            yield c
    finally:
        c.close()


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def init_db():
    with conn() as c:
        c.executescript(SCHEMA)
        if c.execute("SELECT COUNT(*) FROM tickets").fetchone()[0] == 0:
            c.executemany("INSERT INTO tickets(employee,department,category,priority,description,status,created_at)"
                          " VALUES(?,?,?,?,?,?,?)", [t + (now(),) for t in SEED_TICKETS])
        if c.execute("SELECT COUNT(*) FROM assets").fetchone()[0] == 0:
            c.executemany("INSERT INTO assets(tag,device_type,model,serial,assigned_to,condition) VALUES(?,?,?,?,?,?)", SEED_ASSETS)


def validate(kind, data, existing=None):
    cfg, out = CFG[kind], {}
    for col in cfg["cols"]:
        v = data.get(col, existing.get(col) if existing else None)
        v = "" if v is None else str(v).strip()[:2000]
        if not v:
            v = cfg["defaults"].get(col, "")
        if not v and col not in cfg["optional"]:
            raise ValueError(col.replace("_", " ").capitalize() + " is required")
        if col in cfg["enums"] and v not in cfg["enums"][col]:
            raise ValueError(f"{col.capitalize()} must be one of: " + ", ".join(cfg["enums"][col]))
        out[col] = v.upper() if col == "tag" else v
    return out


def list_rows(kind, params=None):
    cfg, params, where, args = CFG[kind], params or {}, [], []
    q = params.get("q", "").strip()
    if q:
        where.append("(" + " OR ".join(f"{c} LIKE ?" for c in cfg["search"]) + ")")
        args += [f"%{q}%"] * len(cfg["search"])
    for f in cfg["filters"]:
        if params.get(f):
            where.append(f"{f} = ?")
            args.append(params[f])
    sql = f"SELECT * FROM {kind}" + (" WHERE " + " AND ".join(where) if where else "") + " ORDER BY " + cfg["order"]
    with conn() as c:
        return [dict(r) for r in c.execute(sql, args)]


def get_row(kind, rid):
    with conn() as c:
        r = c.execute(f"SELECT * FROM {kind} WHERE id=?", (rid,)).fetchone()
    if not r:
        raise LookupError("Record not found")
    return dict(r)


def create(kind, data):
    row = validate(kind, data)
    if kind == "tickets":
        row["created_at"] = now()
    try:
        with conn() as c:
            cur = c.execute(f"INSERT INTO {kind}({','.join(row)}) VALUES({','.join('?' * len(row))})", list(row.values()))
            rid = cur.lastrowid
    except sqlite3.IntegrityError:
        raise ValueError("Asset tag already exists")
    return get_row(kind, rid)


def update(kind, rid, data):
    row = validate(kind, data, get_row(kind, rid))
    try:
        with conn() as c:
            c.execute(f"UPDATE {kind} SET {','.join(k + '=?' for k in row)} WHERE id=?", list(row.values()) + [rid])
    except sqlite3.IntegrityError:
        raise ValueError("Asset tag already exists")
    return get_row(kind, rid)


def delete(kind, rid):
    get_row(kind, rid)
    with conn() as c:
        c.execute(f"DELETE FROM {kind} WHERE id=?", (rid,))
    return {"deleted": rid}


def summary():
    with conn() as c:
        n = lambda sql: c.execute(sql).fetchone()[0]
        return {
            "open_tickets": n("SELECT COUNT(*) FROM tickets WHERE status!='Resolved'"),
            "high_priority": n("SELECT COUNT(*) FROM tickets WHERE priority='High' AND status!='Resolved'"),
            "resolved_tickets": n("SELECT COUNT(*) FROM tickets WHERE status='Resolved'"),
            "total_assets": n("SELECT COUNT(*) FROM assets"),
            "assets_in_use": n("SELECT COUNT(*) FROM assets WHERE assigned_to!='' AND condition!='Retired'"),
            "assets_in_repair": n("SELECT COUNT(*) FROM assets WHERE condition='Needs Repair'"),
        }


def to_csv(kind, params=None):
    rows, buf = list_rows(kind, params), io.StringIO()
    cols = ["id"] + CFG[kind]["cols"] + (["created_at"] if kind == "tickets" else [])
    w = csv.writer(buf)
    w.writerow(cols)
    for r in rows:  # leading ' stops spreadsheet formula injection
        w.writerow([("'" + str(r[c])) if str(r[c])[:1] in "=+-@" and r[c] != "" else r[c] for c in cols])
    return buf.getvalue()


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, body, ctype="application/json", headers=None):
        if ctype == "application/json":
            body = json.dumps(body)
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if ctype.startswith("text") else ""))
        self.send_header("Content-Length", str(len(body)))
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def static(self, path):
        name = os.path.basename(path) or "index.html"
        f = os.path.join(BASE, "static", name)
        if not os.path.isfile(f):
            return self.reply(404, {"error": "Not found"})
        with open(f, "rb") as fh:
            self.reply(200, fh.read(), mimetypes.guess_type(f)[0] or "application/octet-stream")

    def route(self, method):
        u = urlparse(self.path)
        parts = [p for p in u.path.split("/") if p]
        qs = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if parts[:1] != ["api"]:
                return self.static(u.path) if method == "GET" else self.reply(405, {"error": "Method not allowed"})
            if parts == ["api", "summary"] and method == "GET":
                return self.reply(200, summary())
            if len(parts) < 2 or parts[1] not in CFG:
                return self.reply(404, {"error": "Not found"})
            kind = parts[1]
            if len(parts) == 2 and method == "GET":
                return self.reply(200, list_rows(kind, qs))
            if len(parts) == 3 and parts[2] == "export.csv" and method == "GET":
                return self.reply(200, to_csv(kind, qs), "text/csv",
                                  {"Content-Disposition": f"attachment; filename={kind}.csv"})
            body = {}
            if method in ("POST", "PUT"):
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
                if not isinstance(body, dict):
                    raise ValueError("Body must be a JSON object")
            if len(parts) == 2 and method == "POST":
                return self.reply(201, create(kind, body))
            if len(parts) == 3 and parts[2].isdigit():
                rid = int(parts[2])
                if method == "PUT":
                    return self.reply(200, update(kind, rid, body))
                if method == "DELETE":
                    return self.reply(200, delete(kind, rid))
            self.reply(405, {"error": "Method not allowed"})
        except LookupError as e:
            self.reply(404, {"error": str(e)})
        except ValueError as e:
            self.reply(400, {"error": str(e)})
        except Exception as e:
            self.reply(500, {"error": "Server error: " + str(e)})

    def do_GET(self): self.route("GET")
    def do_POST(self): self.route("POST")
    def do_PUT(self): self.route("PUT")
    def do_DELETE(self): self.route("DELETE")


def main():
    init_db()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    except OSError:
        print(f"Port {PORT} is busy. Close the other program using it and try again.")
        return
    url = f"http://localhost:{PORT}"
    print(f"SupportDesk SA is running at {url}  (press Ctrl+C to stop)")
    threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
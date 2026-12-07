# 🛠️ SupportDesk SA — IT Helpdesk & Asset Register

I built **SupportDesk SA** to solve a common problem in small South African offices: tracking IT support requests and company hardware without messy spreadsheets or expensive software.

It runs locally using **Python 3 and SQLite** (no external packages needed) and comes with sample South African office tickets and equipment so you can test everything right away.

---
🔗 **Live Interactive Demo:** [https://popomompe.github.io/supportdesk-it-system/](https://popomompe.github.io/supportdesk-it-system/) *(browser preview; full Python + SQLite backend runs locally with `py app.py`)*

---

## ✨ What It Does
- 📊 **Live Overview Dashboard:** Shows open tickets, high-priority issues, resolved tickets, and how many devices are in use or need repair.
- 🎫 **IT Support Tickets:** Log new requests (Password Reset, Network, Hardware, Software), update statuses (`Open` → `In Progress` → `Resolved`), search, and filter by priority.
- 💻 **IT Asset Register:** Track laptops, monitors, routers, UPS units, serial numbers, who has each device, and device condition.
- 📥 **Excel-Ready CSV Exports:** Download filtered ticket and asset reports in one click (with formula-injection protection built in).
- 🌓 **Dark & Light Mode:** Works cleanly on both desktop and mobile screens.

---

## 📸 Screenshots
<img width="1919" height="909" alt="Screenshot 2026-12-07 182715" src="https://github.com/user-attachments/assets/b2a4afa5-0ca5-424a-b819-a54ea6045b4c" />
<img width="1919" height="916" alt="Screenshot 2026-12-07 182745" src="https://github.com/user-attachments/assets/45865aa4-c880-4c31-a0c3-81ee24e95fa0" />
<img width="1919" height="918" alt="Screenshot 2026-12-07 182805" src="https://github.com/user-attachments/assets/78c7a844-8334-48f8-8dae-18f89524863e" />

---

## 🧰 Tech Stack
- **Backend & Database:** Python 3 (`http.server`, `sqlite3`, `csv`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Testing:** Python `unittest` (data validation, CRUD, CSV export, and HTTP API tests)

---

## 🚀 How to Run Locally
1. Make sure **Python 3** is installed.
2. Open the folder in VS Code and open the terminal (`Ctrl + \``).
3. Run the app:
   `py app.py`
4. Open **`http://localhost:8000`** in your browser (or double-click `run.bat`).
5. Run the unit tests anytime with:
   `py -m unittest discover tests`

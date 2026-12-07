# SupportDesk SA

A simple IT Helpdesk and Asset Register for a small South African business.
It uses only Python 3 (no pip, no Node.js). Data is saved in a SQLite file.

## What you can do
- **Dashboard:** open tickets, high priority tickets, resolved tickets, total assets, assets in use, assets in repair.
- **Tickets:** add, edit, delete, change status (Open, In Progress, Resolved), search, filter by status or priority.
- **Assets:** add, edit, delete, search, filter, change who has the device and its condition.
- **Export CSV:** buttons on the Tickets and Assets pages. Open the file in Excel.
- **Dark / light theme:** click "Theme" at the top. It also works on a phone.

## How to run (Windows)
1. Install Python 3 from python.org. Tick "Add Python to PATH" (the `py` command comes with it).
2. Open the folder in VS Code (File > Open Folder).
3. Open the terminal (Ctrl + `) and type: `py app.py`
4. Your browser opens at http://localhost:8000. If not, open that address yourself.
5. To stop, click the terminal and press Ctrl + C.

You can also double-click `run.bat`.

## How to run the tests
`py -m unittest discover tests`

The tests use a temporary database, so your real data is safe.

## Notes
- The first run creates `supportdesk.db` and adds sample tickets and equipment.
- To start fresh, stop the app and delete `supportdesk.db`. It is rebuilt on the next run.
- "Open tickets" means tickets that are not Resolved. "Assets in use" means assigned and not Retired.
- The server only listens on your own computer (127.0.0.1). Do not put it on the internet as it has no login.
- If port 8000 is busy, change `PORT` near the top of `app.py`.

## Files
- `app.py` - server, database and API
- `run.bat` - double-click start
- `static/` - web page (`index.html`, `style.css`, `app.js`)
- `tests/test_app.py` - unit tests

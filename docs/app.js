(() => {
    const STORE_KEY = "supportdesk_sa_demo_v1";
    const THEME_KEY = "supportdesk_sa_theme";
    const ENUMS = {
      category: ["Password Reset", "Network", "Hardware", "Software"],
      priority: ["Low", "Medium", "High"],
      status: ["Open", "In Progress", "Resolved"],
      condition: ["Good", "Needs Repair", "Retired"]
    };
  
    const SEED_TICKETS = [
      ["Thabo Mokoena", "Finance", "Password Reset", "Medium", "Locked out of Sage Pastel after password expiry.", "Open"],
      ["Naledi Dlamini", "HR", "Network", "High", "Telkom fibre line down at Sandton office, no internet for HR team.", "In Progress"],
      ["Pieter van der Merwe", "Operations", "Hardware", "High", "UPS beeping and not holding charge during load shedding. Server rack at risk.", "Open"],
      ["Ayesha Patel", "Sales", "Software", "Low", "Please install Microsoft Teams update and Adobe Reader.", "Resolved"],
      ["Sipho Nkosi", "Logistics", "Hardware", "Medium", "Laptop screen flickers and battery drains in under an hour.", "In Progress"],
      ["Lerato Khumalo", "Marketing", "Software", "Medium", "Canva and Office 365 sign-in keeps failing.", "Open"],
      ["Johan Botha", "Finance", "Network", "High", "VPN will not connect from home, needed for month-end close.", "Open"],
      ["Zanele Mthembu", "Reception", "Hardware", "Low", "Receptionist printer jams on every second page.", "Resolved"],
      ["Kagiso Molefe", "Legal", "Password Reset", "Low", "Forgot email password after leave.", "Resolved"],
      ["Fatima Adams", "Operations", "Network", "Medium", "Wi-Fi drops in the Cape Town warehouse every afternoon.", "Open"]
    ];
  
    const SEED_ASSETS = [
      ["AST-001", "Laptop", "Dell Latitude 5440", "DL5440-ZA1001", "Thabo Mokoena", "Good"],
      ["AST-002", "Laptop", "Lenovo ThinkPad T14", "LT14-ZA2002", "Naledi Dlamini", "Good"],
      ["AST-003", "Laptop", "HP EliteBook 840 G9", "HP840-ZA3003", "Sipho Nkosi", "Needs Repair"],
      ["AST-004", "Laptop", "Apple MacBook Air M2", "MBA-ZA4004", "Lerato Khumalo", "Good"],
      ["AST-005", "Monitor", "Dell P2422H 24 inch", "DP24-ZA5005", "Johan Botha", "Good"],
      ["AST-006", "Printer", "HP LaserJet Pro M404", "HPLJ-ZA6006", "Reception", "Needs Repair"],
      ["AST-007", "UPS", "APC Back-UPS 1500VA", "APC-ZA7007", "Server Room", "Needs Repair"],
      ["AST-008", "Router", "MikroTik hAP ax3", "MT-ZA8008", "Cape Town Warehouse", "Good"],
      ["AST-009", "Tablet", "Samsung Galaxy Tab A9", "SGT-ZA9009", "", "Good"],
      ["AST-010", "Laptop", "Acer Aspire 5 (2019)", "ACR-ZA1010", "", "Retired"]
    ];
  
    function stamp() {
      const d = new Date(), p = n => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  
    function freshData() {
      const ts = stamp();
      return {
        tickets: SEED_TICKETS.map((t, i) => ({
          id: i + 1, employee: t[0], department: t[1], category: t[2],
          priority: t[3], description: t[4], status: t[5], created_at: ts
        })),
        assets: SEED_ASSETS.map((a, i) => ({
          id: i + 1, tag: a[0], device_type: a[1], model: a[2],
          serial: a[3], assigned_to: a[4], condition: a[5]
        }))
      };
    }
  
    function load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.tickets) && Array.isArray(parsed.assets)) return parsed;
        }
      } catch {}
      const db = freshData();
      save(db);
      return db;
    }
  
    function save(d) {
      localStorage.setItem(STORE_KEY, JSON.stringify(d));
    }
  
    let db = load();
    let mode = null, editId = null;
    const $ = id => document.getElementById(id);
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  
    function applyTheme(t) {
      if (t) document.documentElement.setAttribute("data-theme", t);
    }
    applyTheme(localStorage.getItem(THEME_KEY));
    $("theme").onclick = () => {
      const cur = document.documentElement.getAttribute("data-theme") ||
        (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
      const next = cur === "dark" ? "light" : "dark";
      applyTheme(next);
      localStorage.setItem(THEME_KEY, next);
    };
  
    $("resetDemo").onclick = () => {
      db = freshData();
      save(db);
      renderAll();
    };
  
    document.querySelectorAll("#nav button").forEach(b => {
      b.onclick = () => {
        document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("on", x === b));
        ["dash", "tickets", "assets"].forEach(id => { $(id).hidden = id !== b.dataset.tab; });
      };
    });
  
    function renderDash() {
      const open = db.tickets.filter(t => t.status !== "Resolved").length;
      const high = db.tickets.filter(t => t.priority === "High" && t.status !== "Resolved").length;
      const resolved = db.tickets.filter(t => t.status === "Resolved").length;
      const totalAssets = db.assets.length;
      const inUse = db.assets.filter(a => a.assigned_to.trim() !== "" && a.condition !== "Retired").length;
      const inRepair = db.assets.filter(a => a.condition === "Needs Repair").length;
      const cards = [
        ["Open tickets", open, "big"],
        ["High priority", high, "hot"],
        ["Resolved tickets", resolved, ""],
        ["Total IT assets", totalAssets, ""],
        ["Assets in use", inUse, "big"],
        ["Assets in repair", inRepair, "hot"]
      ];
      $("cards").innerHTML = cards.map(([lbl, val, cls]) =>
        `<div class="card ${cls}"><span>${lbl}</span><strong>${val}</strong></div>`
      ).join("");
    }
  
    function filteredTickets() {
      const q = $("tq").value.trim().toLowerCase();
      const s = $("ts").value, p = $("tp").value;
      return db.tickets
        .filter(t => (!q || `${t.employee} ${t.department} ${t.description}`.toLowerCase().includes(q)) && (!s || t.status === s) && (!p || t.priority === p))
        .sort((a, b) => b.id - a.id);
    }
  
    function renderTickets() {
      const rows = filteredTickets();
      $("tb-tickets").innerHTML = rows.length ? rows.map(t => `
        <tr>
          <td>${t.id}</td>
          <td>${esc(t.employee)}</td>
          <td>${esc(t.department)}</td>
          <td>${esc(t.category)}</td>
          <td><span class="pill ${esc(t.priority)}">${esc(t.priority)}</span></td>
          <td>
            <select data-kind="tickets" data-id="${t.id}" data-field="status">
              ${ENUMS.status.map(o => `<option ${o === t.status ? "selected" : ""}>${o}</option>`).join("")}
            </select>
          </td>
          <td class="d">${esc(t.description)}</td>
          <td>${esc(t.created_at)}</td>
          <td class="act">
            <button type="button" data-edit="tickets" data-id="${t.id}">Edit</button>
            <button type="button" class="del" data-del="tickets" data-id="${t.id}">Delete</button>
          </td>
        </tr>`).join("") : `<tr><td colspan="9" class="empty">No matching tickets.</td></tr>`;
    }
  
    function filteredAssets() {
      const q = $("aq").value.trim().toLowerCase();
      const c = $("ac").value;
      return db.assets
        .filter(a => (!q || `${a.tag} ${a.device_type} ${a.model} ${a.serial} ${a.assigned_to}`.toLowerCase().includes(q)) && (!c || a.condition === c))
        .sort((a, b) => a.tag.localeCompare(b.tag));
    }
  
    function renderAssets() {
      const rows = filteredAssets();
      $("tb-assets").innerHTML = rows.length ? rows.map(a => `
        <tr>
          <td><b>${esc(a.tag)}</b></td>
          <td>${esc(a.device_type)}</td>
          <td>${esc(a.model)}</td>
          <td>${esc(a.serial)}</td>
          <td>${a.assigned_to ? esc(a.assigned_to) : "<i style='color:var(--mute)'>Unassigned</i>"}</td>
          <td>
            <select data-kind="assets" data-id="${a.id}" data-field="condition">
              ${ENUMS.condition.map(o => `<option ${o === a.condition ? "selected" : ""}>${o}</option>`).join("")}
            </select>
          </td>
          <td class="act">
            <button type="button" data-edit="assets" data-id="${a.id}">Edit</button>
            <button type="button" class="del" data-del="assets" data-id="${a.id}">Delete</button>
          </td>
        </tr>`).join("") : `<tr><td colspan="7" class="empty">No matching assets.</td></tr>`;
    }
  
    function renderAll() { renderDash(); renderTickets(); renderAssets(); }
  
    ["tq", "ts", "tp"].forEach(id => $(id).addEventListener("input", renderTickets));
    ["aq", "ac"].forEach(id => $(id).addEventListener("input", renderAssets));
  
    document.addEventListener("change", e => {
      const el = e.target;
      if (!el.dataset.kind) return;
      const item = db[el.dataset.kind].find(x => x.id === Number(el.dataset.id));
      if (item) {
        item[el.dataset.field] = el.value;
        save(db);
        renderDash();
      }
    });
  
    function openForm(kind, id = null) {
      mode = kind; editId = id;
      $("err").textContent = "";
      const cur = id ? db[kind].find(x => x.id === id) : {};
      $("dt").textContent = (id ? "Edit " : "New ") + (kind === "tickets" ? "ticket" : "asset");
      const defs = kind === "tickets" ? [
        ["employee", "Employee name", "text", true],
        ["department", "Department", "text", true],
        ["category", "Category", ENUMS.category, true],
        ["priority", "Priority", ENUMS.priority, true],
        ["status", "Status", ENUMS.status, true],
        ["description", "Issue description", "textarea", true]
      ] : [
        ["tag", "Asset tag (e.g. AST-011)", "text", true],
        ["device_type", "Device type (Laptop, Monitor, UPS...)", "text", true],
        ["model", "Brand / Model", "text", true],
        ["serial", "Serial number", "text", true],
        ["assigned_to", "Assigned to (optional)", "text", false],
        ["condition", "Condition", ENUMS.condition, true]
      ];
      $("fields").innerHTML = defs.map(([name, label, type, req]) => {
        const val = cur[name] ?? (Array.isArray(type) ? type[0] : "");
        if (Array.isArray(type)) {
          return `<label>${label}<select name="${name}">${type.map(o => `<option ${o === val ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
        }
        if (type === "textarea") {
          return `<label>${label}<textarea name="${name}" rows="3" ${req ? "required" : ""}>${esc(val)}</textarea></label>`;
        }
        return `<label>${label}<input name="${name}" value="${esc(val)}" ${req ? "required" : ""}></label>`;
      }).join("");
      $("dlg").showModal();
    }
  
    document.querySelectorAll("[data-new]").forEach(b => b.onclick = () => openForm(b.dataset.new));
    $("cancel").onclick = () => $("dlg").close();
  
    document.addEventListener("click", e => {
      const b = e.target;
      if (b.dataset.edit) openForm(b.dataset.edit, Number(b.dataset.id));
      if (b.dataset.del) {
        db[b.dataset.del] = db[b.dataset.del].filter(x => x.id !== Number(b.dataset.id));
        save(db);
        renderAll();
      }
    });
  
    $("f").onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target), row = {};
      for (const [k, v] of fd.entries()) row[k] = v.trim();
      if (mode === "assets") {
        row.tag = row.tag.toUpperCase();
        if (db.assets.some(a => a.tag === row.tag && a.id !== editId)) {
          $("err").textContent = "Asset tag already exists";
          return;
        }
      }
      if (editId) {
        const idx = db[mode].findIndex(x => x.id === editId);
        db[mode][idx] = { ...db[mode][idx], ...row };
      } else {
        const nextId = db[mode].reduce((m, x) => Math.max(m, x.id), 0) + 1;
        db[mode].push(mode === "tickets" ? { id: nextId, ...row, created_at: stamp() } : { id: nextId, ...row });
      }
      save(db);
      $("dlg").close();
      renderAll();
    };
  
    function downloadCsv(kind) {
      const rows = kind === "tickets" ? filteredTickets() : filteredAssets();
      const cols = kind === "tickets"
        ? ["id", "employee", "department", "category", "priority", "description", "status", "created_at"]
        : ["id", "tag", "device_type", "model", "serial", "assigned_to", "condition"];
      const cell = v => {
        const s = String(v ?? "");
        const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const csv = [cols.join(","), ...rows.map(r => cols.map(c => cell(r[c])).join(","))].join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      a.download = `${kind}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  
    $("exp-tickets").onclick = () => downloadCsv("tickets");
    $("exp-assets").onclick = () => downloadCsv("assets");
  
    renderAll();
  })();
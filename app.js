const api = {
  seller: "http://localhost:5101/api/v1",
  distributor: "http://localhost:5102/api/v1",
  manufacturer: "http://localhost:5103/api/v1",
};
const apiKey = "cozy-secret-123";

const pageMap = {
  seller: {
    dashboard: "seller-dashboard.html",
    products: "products.html?system=seller",
    orders: "orders.html",
    requests: "seller-responses.html",
    profile: "profile.html?system=seller",
  },
  distributor: {
    dashboard: "distributor-dashboard.html",
    products: "products.html?system=distributor",
    sellerRequests: "seller-requests.html",
    profile: "profile.html?system=distributor",
  },
  manufacturer: {
    dashboard: "manufacturer-dashboard.html",
    products: "products.html?system=manufacturer",
    distributorRequests: "distributor-requests.html",
    profile: "profile.html?system=manufacturer",
  },
};

const menus = {
  seller: [["dashboard", "dashboard", "Dashboard"], ["products", "products", "Products"], ["orders", "orders", "Orders"], ["requests", "responses", "Distributor Responses"], ["profile", "users", "Profile & Users"]],
  distributor: [["dashboard", "dashboard", "Dashboard"], ["products", "products", "Products"], ["sellerRequests", "requests", "Seller Requests"], ["profile", "users", "Profile & Users"]],
  manufacturer: [["dashboard", "dashboard", "Dashboard"], ["products", "products", "Products"], ["distributorRequests", "factory", "Distributor Requests"], ["profile", "users", "Profile & Users"]],
};

const navIcons = {
  dashboard: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h7V4H4v9Zm0 7h7v-5H4v5Zm9 0h7v-9h-7v9Zm0-16v5h7V4h-7Z"/></svg>`,
  products: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 2.3L6.4 8.4 12 11.6l5.6-3.2L12 5.3Zm-6 5v5.1l5 2.8v-5.1l-5-2.8Zm7 7.9 5-2.8v-5.1l-5 2.8v5.1Z"/></svg>`,
  orders: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10a2 2 0 0 1 2 2v16l-3-1.5-3 1.5-3-1.5L7 21l-2-1V5a2 2 0 0 1 2-2Zm1 5h8V6H8v2Zm0 4h8v-2H8v2Zm0 4h5v-2H8v2Z"/></svg>`,
  requests: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h10a4 4 0 0 1 4 4v1h2.4L17 14l-3.4-4H16V9a2 2 0 0 0-2-2H4V5Zm16 14H10a4 4 0 0 1-4-4v-1H3.6L7 10l3.4 4H8v1a2 2 0 0 0 2 2h10v2Z"/></svg>`,
  responses: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h10V7H7v2Zm0 4h7v-2H7v2Z"/></svg>`,
  factory: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V9l6 3V9l6 3V5h4v16H3Zm3-3h3v-3H6v3Zm5 0h3v-3h-3v3Zm5 0h3v-3h-3v3Z"/></svg>`,
  users: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0 2c3.3 0 6 1.8 6 4v2H3v-2c0-2.2 2.7-4 6-4Zm8.5-1.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm0 1.8c2.5 0 4.5 1.4 4.5 3.1V19h-5v-2c0-1.3-.7-2.6-1.9-3.6.7-.1 1.5-.1 2.4-.1Z"/></svg>`,
};

let system = "seller";
let currentView = "dashboard";
let currentUser = null;
let orderProducts = [];
let orderLineCounter = 0;
let editingUserId = null;
const pageState = { sellerRequests: 1, distributorRequests: 1, manufacturerRequests: 1 };
const pageSize = 5;

function headers() {
  return { "Content-Type": "application/json", "X-Api-Key": apiKey };
}
function base() { return api[system]; }
function val(id) { return document.getElementById(id)?.value || ""; }
function currentUserId() { return currentUser?.id ? Number(currentUser.id) : null; }
function label(key) { return key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()); }
function pagePrefix() { return document.body.dataset.page === "app" ? "" : "pages/"; }
function getQuerySystem() { return new URLSearchParams(window.location.search).get("system"); }
function pageFor(view) { return `${pagePrefix()}${pageMap[system][view]}`; }
function quantityInputs(prefix, items, codeKey, maxKey, labelText) {
  return items.map((item) => {
    const min = Math.max(1, item.quantity || 1);
    const maxValue = item[maxKey] && item[maxKey] > 0 ? item[maxKey] : item.quantity;
    const max = Math.max(min, maxValue);
    return `<label class="quantity-card">
      <span class="quantity-copy">
        <strong>${item.productName}</strong>
        <span>${labelText}</span>
        <span class="muted">Required: ${min} | Max allowed: ${max}</span>
      </span>
      <input id="${prefix}-${item[codeKey]}" type="number" min="${min}" max="${max}" value="${min}" aria-label="${labelText} for ${item.productName}" />
    </label>`;
  }).join("");
}
function collectQuantities(prefix, items, codeKey, maxKey = null) {
  const values = items.map((item) => ({ productCode: item[codeKey], quantity: Number(val(`${prefix}-${item[codeKey]}`)) }));
  for (const value of values) {
    const source = items.find((item) => item[codeKey] === value.productCode);
    const min = source?.quantity || 1;
    const max = maxKey ? (source?.[maxKey] && source[maxKey] > 0 ? source[maxKey] : min) : null;
    if (!value.quantity || value.quantity < min) {
      notice("Quantity cannot be less than the requested quantity.", "err");
      return null;
    }
    if (max !== null && value.quantity > max) {
      notice("Quantity cannot be greater than available/supplied stock.", "err");
      return null;
    }
  }
  return values;
}
function normalizePage(response) {
  if (Array.isArray(response)) {
    return { items: response, total: response.length, page: 1, pageSize: response.length || pageSize, totalPages: 1 };
  }
  return {
    items: response.items || [],
    total: response.total || 0,
    page: response.page || 1,
    pageSize: response.pageSize || pageSize,
    totalPages: response.totalPages || 1,
  };
}
function tablePage(items, page) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return { totalPages, current, rows: items.slice((current - 1) * pageSize, current * pageSize) };
}
function paginationControls(kind, current, totalPages) {
  return `<div class="pagination">
    <button class="ghost" ${current <= 1 ? "disabled" : ""} onclick="changeRequestPage('${kind}', ${current - 1})">Previous</button>
    <span class="muted">Page ${current} of ${totalPages}</span>
    <button class="ghost" ${current >= totalPages ? "disabled" : ""} onclick="changeRequestPage('${kind}', ${current + 1})">Next</button>
  </div>`;
}
function changeRequestPage(kind, page) {
  pageState[kind] = page;
  if (kind === "sellerRequests") renderSellerRequests();
  if (kind === "distributorRequests") renderDistributorSellerRequests();
  if (kind === "manufacturerRequests") renderManufacturerRequests();
}
function statusText(status) {
  const map = {
    New: "New request",
    SentToDistributor: "Sent to distributor",
    DistributorAvailable: "Distributor stock available",
    SentToManufacturer: "Sent to manufacturer",
    ManufacturerAvailable: "Manufacturer stock available",
    InProduction: "In production",
    ReadyForCollection: "Ready for collection",
    Dispatched: "Dispatched",
    ReceivedToDistributorWarehouse: "Received to distributor warehouse",
    DeliveredToSeller: "Delivered to seller",
    ReceivedBySeller: "Received by seller",
    HoldWaitingDistributor: "Waiting for distributor",
    FulfilledBySellerStock: "Fulfilled by seller stock",
    WaitingDistributorDelivery: "Waiting distributor delivery",
    WaitingManufacturerProduction: "Waiting manufacturer production",
    StockReceivedFromDistributor: "Stock received from distributor",
    Completed: "Completed",
  };
  return map[status] || status || "-";
}

function notice(message, type = "ok") {
  const el = document.getElementById("notice");
  if (!el) return;
  el.className = `notice ${type}`;
  el.textContent = message;
  setTimeout(() => (el.className = "notice"), 3500);
}

function loginNotice(message, type = "err") {
  const el = document.getElementById("loginNotice");
  el.className = `notice ${type}`;
  el.textContent = message;
}

async function request(path, options = {}) {
  const response = await fetch(`${base()}${path}`, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  if (!response.ok) throw new Error(await response.text());
  if (response.status === 204) return null;
  return response.json();
}

async function login() {
  const loginButton = document.getElementById("loginButton");
  try {
    system = val("loginSystem");
    loginButton.disabled = true;
    loginButton.textContent = "Signing In...";
    loginNotice(`Connecting to ${api[system]} ...`, "ok");

    const response = await fetch(`${api[system]}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": apiKey },
      body: JSON.stringify({ username: val("loginUsername"), password: val("loginPassword") }),
    });
    if (!response.ok) {
      loginNotice(await response.text());
      return;
    }

    currentUser = await response.json();
    sessionStorage.setItem("cozySession", JSON.stringify({ ...currentUser, system }));
    window.location.href = pageFor("dashboard");
  } catch (err) {
    loginNotice(`Cannot connect to ${api[system]}. Start the ${system} API first, then try again.`);
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Sign In";
  }
}

function logout() {
  sessionStorage.removeItem("cozySession");
  window.location.href = "../index.html";
}

function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  const app = document.getElementById("app");
  if (window.matchMedia("(max-width: 900px)").matches) {
    sidebar.classList.toggle("open");
  } else {
    sidebar.classList.toggle("collapsed");
    app.classList.toggle("sidebar-collapsed", sidebar.classList.contains("collapsed"));
  }
}

function closeSidebarOnMobile() {
  if (window.matchMedia("(max-width: 900px)").matches) {
    document.getElementById("sidebar")?.classList.remove("open");
  }
}

function assetPath(path) {
  return window.location.pathname.includes("/pages/") ? `../${path}` : path;
}

function appShell() {
  document.getElementById("app").innerHTML = `
    <aside class="sidebar" id="sidebar">
      <div class="brand">
        <div class="brand-mark">
          <img class="brand-logo" src="${assetPath("assets/cozy-comfort-logo.svg")}" alt="Cozy Comfort logo" />
        </div>
        <h1>Cozy Comfort<br />SOC System</h1>
      </div>
      <div class="toolbar">
        <button class="ghost icon-button" onclick="toggleSidebar()" title="Collapse or expand sidebar" aria-label="Collapse or expand sidebar"><span class="hamburger"><span></span><span></span><span></span></span></button>
        <button class="ghost icon-button refresh-action" onclick="loadView(currentView)" title="Refresh page" aria-label="Refresh page"><span class="reload-icon"></span></button>
      </div>
      <div class="user-panel">
        <strong id="signedName">User</strong>
        <span class="role-chip" id="signedRole">Workspace</span>
        <button class="ghost" onclick="logout()">Logout</button>
      </div>
      <nav class="nav" id="nav"></nav>
    </aside>
    <main class="main">
      <div class="topbar">
        <button class="mobile-menu icon-button" onclick="toggleSidebar()" title="Open sidebar" aria-label="Open sidebar"><span class="hamburger"><span></span><span></span><span></span></span></button>
        <div class="topbar-title">
          <h2 id="pageTitle">Dashboard</h2>
          <div class="muted" id="pageSub">Workspace</div>
        </div>
      </div>
      <div id="notice" class="notice"></div>
      <section id="content"></section>
    </main>`;
}

function renderNav() {
  document.getElementById("nav").innerHTML = menus[system]
    .map(([view, icon, text]) => `<a class="${view === currentView ? "active" : ""}" href="${pageMap[system][view]}" onclick="closeSidebarOnMobile()"><span class="icon">${navIcons[icon] || navIcons.dashboard}</span><span class="nav-text">${text}</span></a>`)
    .join("");
}

async function loadView(view) {
  currentView = view;
  renderNav();
  const title = menus[system].find((m) => m[0] === view)?.[2] || "Dashboard";
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageSub").textContent = `${system[0].toUpperCase() + system.slice(1)} system workspace`;
  try {
    if (view === "dashboard") await renderDashboard();
    if (view === "products") await renderProducts();
    if (view === "orders") await renderOrders();
    if (view === "requests") await renderSellerRequests();
    if (view === "sellerRequests") await renderDistributorSellerRequests();
    if (view === "distributorRequests") await renderManufacturerRequests();
    if (view === "profile") await renderProfile();
  } catch (err) {
    document.getElementById("content").innerHTML = `<div class="card"><strong>Could not load view.</strong><p>${err.message}</p></div>`;
  }
}

async function renderDashboard() {
  const data = await request("/dashboard");
  const dashboardCopy = {
    seller: {
      eyebrow: "Seller Control Desk",
      title: "Manage customer orders, local stock, and distributor follow-ups from one workspace.",
      body: "Track order fulfilment, identify low stock requests, and confirm received distributor deliveries.",
      actions: [["Create Order", pageMap.seller.orders], ["View Products", pageMap.seller.products], ["Distributor Responses", pageMap.seller.requests]],
    },
    distributor: {
      eyebrow: "Distributor Operations",
      title: "Monitor seller demand, warehouse stock, and manufacturer requests clearly.",
      body: "Respond to seller requests, escalate unavailable stock to manufacturing, and update warehouse receipts.",
      actions: [["Seller Requests", pageMap.distributor.sellerRequests], ["View Products", pageMap.distributor.products]],
    },
    manufacturer: {
      eyebrow: "Manufacturer Planning",
      title: "Review distributor requests, production availability, and dispatch progress.",
      body: "Confirm available stock, provide production lead times, and update ready or dispatched statuses.",
      actions: [["Distributor Requests", pageMap.manufacturer.distributorRequests], ["View Products", pageMap.manufacturer.products]],
    },
  };
  const copy = dashboardCopy[system];
  document.getElementById("content").innerHTML = `
    <div class="dashboard-hero">
      <div>
        <span class="status-pill">${copy.eyebrow}</span>
        <h3>${copy.title}</h3>
        <p>${copy.body}</p>
      </div>
      <div class="hero-actions">${copy.actions.map(([text, href]) => `<a class="action-link" href="${href}">${text}</a>`).join("")}</div>
    </div>
    <div class="grid dashboard-grid">${Object.entries(data).map(([key, value]) => `<div class="card metric-card"><div class="metric-label">${label(key)}</div><div class="metric">${value}</div><div class="metric-foot">Live ${system} service data</div></div>`).join("")}</div>`;
}

async function renderProducts() {
  const items = await request("/products");
  document.getElementById("content").innerHTML = `
    <div class="card product-form-card">
      <div class="section-head">
        <div>
          <h3>Add Product</h3>
          <p class="muted">${system === "manufacturer" ? "Create manufacturer stock items. Product codes are generated automatically." : "Create stock items and link them with the upstream product codes."}</p>
        </div>
        <button onclick="createProduct()">Save Product</button>
      </div>
      <div class="form-grid product-form">
        <input id="pName" placeholder="Product name" />
        <input id="pMaterial" placeholder="Material" />
        <input id="pPrice" type="number" placeholder="Price" />
        <input id="pQty" type="number" placeholder="Quantity" />
        ${system === "distributor" ? `<input id="pManufacturerCode" placeholder="Manufacturer product code" />` : ""}
        ${system === "seller" ? `<input id="pDistributorCode" placeholder="Distributor product code" />` : ""}
        ${system === "manufacturer" ? `<input id="pCapacity" type="number" placeholder="Production capacity per day" />` : `<input id="pCapacity" class="hidden" value="0" />`}
      </div>
      <textarea id="pDescription" placeholder="Description"></textarea>
    </div>
    <div class="card table-card">
      <div class="section-head">
        <div>
          <h3>Products</h3>
          <p class="muted">Update available stock, review linked codes, or soft delete products.</p>
        </div>
      </div>
      <div class="table-scroll"><table class="product-table"><thead><tr><th>Code</th><th>Name</th><th>Stock</th><th>Status</th><th>Links</th><th>Actions</th></tr></thead><tbody>${items.map(productRow).join("")}</tbody></table></div>
    </div>`;
}

function productRow(p) {
  const offerLabel = system === "manufacturer" ? "Offer Distributor" : system === "distributor" ? "Offer Seller" : "";
  const offer = offerLabel ? `
    <label class="offer-qty field-label">Offer qty
      <input id="offer-${p.id}" type="number" min="1" max="${p.quantity}" value="${p.quantity > 0 ? 1 : 0}" />
    </label>
    <button onclick="offerProduct(${p.id}, ${p.quantity})" ${p.quantity <= 0 ? "disabled" : ""}>${offerLabel}</button>` : "";
  return `<tr>
    <td data-label="Code"><strong>${p.commonCode}</strong></td>
    <td data-label="Name">${p.name}<div class="muted">${p.material || ""}</div></td>
    <td data-label="Stock"><input id="qty-${p.id}" type="number" value="${p.quantity}" /></td>
    <td data-label="Status"><span class="status-pill">${p.isActive ? "Active" : "Inactive"}</span></td>
    <td data-label="Links"><span class="muted">D: ${p.distributorProductCode || "-"}<br />M: ${p.manufacturerProductCode || "-"}</span></td>
    <td data-label="Actions" class="actions"><button class="success" onclick="updateQty(${p.id})">Update Qty</button>${offer}<button class="danger" onclick="deleteProduct(${p.id})">Soft Delete</button></td>
  </tr>`;
}

async function createProduct() {
  const payload = {
    name: val("pName"), material: val("pMaterial"), description: val("pDescription"),
    price: Number(val("pPrice")), quantity: Number(val("pQty")),
    manufacturerProductCode: val("pManufacturerCode") || null,
    distributorProductCode: val("pDistributorCode") || null,
    productionCapacityPerDay: Number(val("pCapacity") || 0),
  };
  await request("/products", { method: "POST", body: JSON.stringify(payload) });
  notice("Product saved successfully.");
  renderProducts();
}
async function updateQty(id) {
  await request(`/products/${id}/quantity`, { method: "PATCH", body: JSON.stringify({ quantity: Number(val(`qty-${id}`)) }) });
  notice("Stock quantity updated.");
  renderProducts();
}
async function deleteProduct(id) {
  if (!confirm("Soft delete this product? Historical orders will still keep the product details.")) return;
  await request(`/products/${id}`, { method: "DELETE" });
  notice("Product marked inactive.");
  renderProducts();
}
async function offerProduct(id) {
  const product = (await request("/products")).find((item) => item.id === id);
  const available = product?.quantity ?? 0;
  const quantity = Number(val(`offer-${id}`));
  if (!quantity || quantity <= 0) {
    notice("Offer quantity must be greater than zero.", "err");
    return;
  }
  if (quantity > available) {
    notice(`Offer quantity cannot be greater than available stock (${available}).`, "err");
    return;
  }
  const path = system === "manufacturer" ? `/products/${id}/offer-to-distributor` : `/products/${id}/offer-to-seller`;
  await request(path, { method: "POST", body: JSON.stringify({ quantity }) });
  notice("Product offer was accepted into the next system.");
  renderProducts();
}

async function renderOrders() {
  orderProducts = await request("/products");
  const orders = await request("/orders");
  const requestPage = normalizePage(await request("/orders/requests?page=1&pageSize=50"));
  const requests = requestPage.items;
  orderLineCounter = 0;
  document.getElementById("content").innerHTML = `
    <div class="card">
      <h3>Create Customer Order</h3>
      <div class="form-grid">
        <input id="cName" placeholder="Customer name" />
        <input id="cPhone" placeholder="Customer phone" />
        <input id="cAddress" placeholder="Customer address" />
      </div>
      <h4>Order Products</h4>
      <div id="orderLines"></div>
      <button class="ghost" onclick="addOrderLine()">Add Another Product</button>
      <button onclick="createOrder()">Place Order</button>
    </div>
    <div class="card table-card">
      <h3>Orders</h3>
      <div class="table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Items</th><th>View</th></tr></thead><tbody>
        ${orders.map((o) => `<tr><td>${o.orderNo}<div class="muted">Seller: ${o.sellerUserName || "-"}</div></td><td>${o.customerName}<div class="muted">${o.customerPhone}</div></td><td><span class="status-pill">${statusText(o.status)}</span></td><td>${(o.items || []).map((i) => `${i.productName} x ${i.quantity}`).join("<br />")}</td><td><button onclick="showOrderDetail(${o.id})">View Order</button></td></tr>`).join("")}
      </tbody></table></div>
    </div>
    <div id="orderDetail"></div>`;
  window.currentOrders = orders;
  window.currentSellerRequests = requests;
  addOrderLine();
}

function showOrderDetail(orderId) {
  const order = (window.currentOrders || []).find((item) => item.id === orderId);
  const orderRequests = (window.currentSellerRequests || []).filter((item) => item.customerOrderId === orderId);
  if (!order) return;
  const canComplete = ["FulfilledBySellerStock", "StockReceivedFromDistributor"].includes(order.status);
  const receivedRequestStatuses = ["ReceivedBySeller", "DeliveredToSeller"];
  const sellerReceivableStatuses = ["DistributorAvailable"];
  document.getElementById("orderDetail").innerHTML = `
    <div class="card detail-card">
      <div class="detail-head">
        <div>
          <h3>${order.orderNo}</h3>
          <p class="muted">${order.customerName} | ${order.customerPhone} | ${order.customerAddress || "No address"}</p>
          <p class="muted">Order created by: ${order.sellerUserName || "-"}</p>
        </div>
        <span class="status-pill">${statusText(order.status)}</span>
      </div>
      <h4>Ordered Products</h4>
      <div class="detail-grid">${(order.items || []).map((item) => `<div class="mini-card"><strong>${item.productName}</strong><span>${item.quantity} ordered</span><span class="muted">Seller code: ${item.sellerProductCode}</span></div>`).join("")}</div>
      <h4>Distributor Response</h4>
      ${orderRequests.length ? orderRequests.map((req) => `
        <div class="response-box">
          <div class="detail-head"><strong>Request #${req.id}</strong><span class="status-pill">${statusText(req.status)}</span></div>
          <p>${req.distributorMessage || "Waiting for distributor response."}</p>
          <p class="muted">Estimated working days: ${req.estimatedWorkingDays || "-"}</p>
          <div class="detail-grid">${(req.items || []).map((item) => `<div class="mini-card"><strong>${item.productName}</strong><span>Shortage requested: ${item.quantity}</span>${item.suppliedQuantity ? `<span>Distributor sends: ${item.suppliedQuantity}</span>` : ""}<span class="muted">Distributor code: ${item.distributorProductCode}</span></div>`).join("")}</div>
          ${sellerReceivableStatuses.includes(req.status) && order.status !== "Completed" ? `<button class="success" onclick="sellerReceived(${req.id}, ${order.id})">Mark Products Received</button>` : receivedRequestStatuses.includes(req.status) || order.status === "StockReceivedFromDistributor" || order.status === "Completed" ? `<span class="status-pill">Products received</span>` : `<span class="status-pill">Waiting for distributor confirmation</span>`}
        </div>`).join("") : `<p class="muted">This order was fulfilled using seller stock. No distributor request was needed.</p>`}
      <div class="actions">${canComplete ? `<button class="success" onclick="completeOrder(${order.id})">Complete Order</button>` : order.status === "Completed" ? `<span class="status-pill">Order completed</span>` : `<span class="muted">Order can be completed after stock is ready.</span>`}</div>
    </div>`;
  document.getElementById("orderDetail").scrollIntoView({ behavior: "smooth", block: "start" });
}

function addOrderLine() {
  const id = ++orderLineCounter;
  const html = `<div class="order-line" id="orderLine-${id}">
    <select id="orderProduct-${id}">${orderProducts.map((p) => `<option value="${p.id}">${p.name} (${p.commonCode}) - stock ${p.quantity}</option>`).join("")}</select>
    <input id="orderQty-${id}" type="number" value="1" min="1" />
    <button class="danger" onclick="removeOrderLine(${id})">Remove</button>
  </div>`;
  document.getElementById("orderLines").insertAdjacentHTML("beforeend", html);
}
function removeOrderLine(id) { document.getElementById(`orderLine-${id}`)?.remove(); }

async function createOrder() {
  const items = [...document.querySelectorAll(".order-line")].map((line) => {
    const id = line.id.replace("orderLine-", "");
    return { productId: Number(val(`orderProduct-${id}`)), quantity: Number(val(`orderQty-${id}`)) };
  }).filter((i) => i.productId && i.quantity > 0);
  if (items.length === 0) return notice("Add at least one product to the order.", "err");
  await request("/orders", { method: "POST", body: JSON.stringify({ customerName: val("cName"), customerPhone: val("cPhone"), customerAddress: val("cAddress"), sellerUserId: currentUserId(), items }) });
  notice("Order created. Low stock items were sent to Distributor automatically.");
  renderOrders();
}

async function renderSellerRequests() {
  const response = normalizePage(await request(`/orders/requests?page=${pageState.sellerRequests}&pageSize=${pageSize}`));
  const requests = response.items;
  window.currentSellerRequests = requests;
  document.getElementById("content").innerHTML = `<div class="card table-card"><h3>Distributor Responses</h3>
    <div class="table-scroll"><table><thead><tr><th>Request</th><th>Status</th><th>Distributor Message</th><th>Items</th><th>Actions</th></tr></thead><tbody>
    ${requests.map((r) => `<tr><td>${r.id}<div class="muted">${r.externalDistributorRequestNo || "Waiting response"}</div><div class="muted">Seller: ${r.sellerUserName || "-"}</div></td><td><span class="status-pill">${statusText(r.status)}</span></td><td>${r.distributorMessage || "-"}</td><td>${(r.items || []).map((i) => `${i.productName} requested ${i.quantity}${i.suppliedQuantity ? `, distributor sends ${i.suppliedQuantity}` : ""}`).join("<br />")}</td><td>${["ReceivedBySeller", "DeliveredToSeller"].includes(r.status) ? `<span class="status-pill">Received</span>` : r.status === "DistributorAvailable" ? `<button class="success" onclick="sellerReceived(${r.id})">Mark Received</button>` : `<span class="status-pill">Waiting</span>`}</td></tr>`).join("")}
    </tbody></table></div>${paginationControls("sellerRequests", response.page, response.totalPages)}</div>`;
}
async function sellerReceived(id, orderId = null) {
  await request(`/orders/mark-received/${id}`, { method: "POST", body: "{}" });
  notice("Products marked as received and Distributor was updated.");
  if (location.pathname.includes("orders.html")) {
    await renderOrders();
    if (orderId) showOrderDetail(orderId);
  } else {
    renderSellerRequests();
  }
}

async function completeOrder(id) {
  await request(`/orders/${id}/complete`, { method: "POST" });
  notice("Order completed successfully.");
  renderOrders();
}

async function renderDistributorSellerRequests() {
  const response = normalizePage(await request(`/seller-requests?page=${pageState.distributorRequests}&pageSize=${pageSize}`));
  const products = await request("/products?includeInactive=true");
  const requests = response.items;
  window.currentDistributorRequests = requests;
  window.currentDistributorPage = response;
  window.currentDistributorProducts = products;
  renderDistributorSellerRequestsTable();
  if (requests[0]) showDistributorRequest(requests[0].id);
}

function renderDistributorSellerRequestsTable() {
  const requests = window.currentDistributorRequests || [];
  const page = window.currentDistributorPage || tablePage(requests, pageState.distributorRequests);
  document.getElementById("content").innerHTML = `<div class="card"><h3>Seller Requests</h3><p class="muted">Click a row to view stock comparison and response actions.</p></div>
    <div class="card table-card"><div class="table-scroll"><table><thead><tr><th>Request</th><th>Customer</th><th>Status</th><th>Items</th></tr></thead><tbody>
      ${(page.items || page.rows || []).map((r) => `<tr class="click-row" onclick="showDistributorRequest(${r.id})"><td>${r.requestNo}<div class="muted">Seller request: ${r.sellerRequestId}</div><div class="muted">Seller account: ${r.sellerUserName || "-"}</div></td><td>${r.customerName || "-"}</td><td><span class="status-pill">${statusText(r.status)}</span></td><td>${(r.items || []).map((i) => `${i.productName} requested ${i.quantity}${i.suppliedQuantity ? `, manufacturer dispatched ${i.suppliedQuantity}` : ""}`).join("<br />")}</td></tr>`).join("")}
    </tbody></table></div>${paginationControls("distributorRequests", page.page || page.current, page.totalPages)}</div>
    <div id="distributorRequestDetail"></div>`;
}

function showDistributorRequest(id) {
  const req = (window.currentDistributorRequests || []).find((item) => item.id === id);
  if (!req) return;
  const products = window.currentDistributorProducts || [];
  const checks = (req.items || []).map((item) => {
    const product = products.find((p) => p.commonCode === item.distributorProductCode);
    const available = product?.quantity || 0;
    return { ...item, available, shortage: Math.max(item.quantity - available, 0) };
  });
  const canSupply = checks.every((item) => item.available >= item.quantity);
  const finalDistributorStatuses = ["DeliveredToSeller", "ReceivedBySeller"];
  const manufacturerPendingStatuses = ["SentToManufacturer", "InProduction"];
  const manufacturerWaitingDispatchStatuses = ["ManufacturerAvailable", "ReadyForCollection"];
  const manufacturerReadyStatuses = [...manufacturerWaitingDispatchStatuses, "Dispatched"];
  const manufacturerAskReady = !canSupply && !manufacturerReadyStatuses.includes(req.status) && !manufacturerPendingStatuses.includes(req.status);
  const actionButton = finalDistributorStatuses.includes(req.status)
    ? `<span class="status-pill">Products already delivered to seller</span>`
    : req.status === "DistributorAvailable"
      ? `<span class="status-pill">Waiting for seller confirmation</span>`
      : req.status === "ReceivedToDistributorWarehouse"
        ? `<button class="success" onclick="approveSellerRequest(${req.id})">Send To Seller</button>`
        : canSupply
          ? `<button class="success" onclick="approveSellerRequest(${req.id})">Send To Seller</button>`
          : req.status === "Dispatched"
            ? `<button class="success" onclick="warehouseReceived(${req.id})">Mark Warehouse Received</button>`
            : manufacturerWaitingDispatchStatuses.includes(req.status)
              ? `<span class="status-pill">Waiting for manufacturer dispatch</span>`
            : manufacturerPendingStatuses.includes(req.status)
              ? `<span class="status-pill">Waiting for manufacturer response</span>`
              : `<button onclick="askManufacturer(${req.id})">Ask From Manufacturer</button>`;
  const quantityControls = req.status === "ReceivedToDistributorWarehouse" || canSupply
    ? quantityInputs(`dist-send-${req.id}`, checks, "distributorProductCode", "available", "Quantity to send to seller")
    : "";
  const decisionInputs = finalDistributorStatuses.includes(req.status) || req.status === "DistributorAvailable" || manufacturerPendingStatuses.includes(req.status) || manufacturerAskReady || manufacturerReadyStatuses.includes(req.status)
    ? ""
    : `<label class="field-label">Message to seller
          <input id="msg-${req.id}" value="${req.message || "Stock is available. Delivery can be arranged."}" />
        </label>
        <label class="field-label">Estimated delivery days
          <input id="days-${req.id}" type="number" value="${req.estimatedWorkingDays || 3}" min="1" />
        </label>`;
  document.getElementById("distributorRequestDetail").innerHTML = `
    <div class="card detail-card">
      <div class="detail-head">
        <div><h3>${req.requestNo}</h3><p class="muted">Seller request: ${req.sellerRequestId} | Customer: ${req.customerName || "-"}</p><p class="muted">Seller account: ${req.sellerUserName || "-"} | Distributor action by: ${req.distributorUserName || "-"}</p></div>
        <span class="status-pill">${statusText(req.status)}</span>
      </div>
      <div class="detail-grid">${checks.map((item) => `<div class="mini-card ${item.shortage > 0 ? "needs-stock" : "has-stock"}"><strong>${item.productName}</strong><span>Requested: ${item.quantity}</span>${item.suppliedQuantity ? `<span>Manufacturer dispatched: ${item.suppliedQuantity}</span>` : ""}<span>Distributor stock: ${item.available}</span><span class="muted">${item.suppliedQuantity ? "Received from manufacturer flow" : item.shortage > 0 ? `Need from manufacturer: ${item.shortage}` : "Ready to send from warehouse"}</span></div>`).join("")}</div>
      <div class="decision-box ${finalDistributorStatuses.includes(req.status) ? "readonly-box" : ""}">
        ${decisionInputs}
        ${quantityControls}
        <div class="actions">${actionButton}</div>
      </div>
    </div>`;
}
async function approveSellerRequest(id) {
  const req = (window.currentDistributorRequests || []).find((item) => item.id === id);
  const products = window.currentDistributorProducts || [];
  const checks = (req?.items || []).map((item) => ({ ...item, available: products.find((p) => p.commonCode === item.distributorProductCode)?.quantity || 0 }));
  const items = collectQuantities(`dist-send-${id}`, checks, "distributorProductCode", "available");
  if (!items) return;
  await request(`/seller-requests/${id}/approve-from-stock`, { method: "POST", body: JSON.stringify({ message: val(`msg-${id}`), estimatedWorkingDays: Number(val(`days-${id}`)), distributorUserId: currentUserId(), items }) });
  notice("Seller was notified with Distributor availability.");
  renderDistributorSellerRequests();
}
async function askManufacturer(id) {
  await request(`/seller-requests/${id}/ask-manufacturer`, { method: "POST", body: JSON.stringify({ userId: currentUserId() }) });
  notice("Manufacturer request sent.");
  renderDistributorSellerRequests();
}
async function warehouseReceived(id) {
  await request(`/seller-requests/${id}/warehouse-received`, { method: "POST", body: JSON.stringify({ userId: currentUserId() }) });
  notice("Products received into Distributor warehouse.");
  renderDistributorSellerRequests();
}

async function renderManufacturerRequests() {
  const response = normalizePage(await request(`/distributor-requests?page=${pageState.manufacturerRequests}&pageSize=${pageSize}`));
  const products = await request("/products?includeInactive=true");
  const requests = response.items;
  window.currentManufacturerRequests = requests;
  window.currentManufacturerPage = response;
  window.currentManufacturerProducts = products;
  renderManufacturerRequestsTable();
  if (requests[0]) showManufacturerRequest(requests[0].id);
}

function renderManufacturerRequestsTable() {
  const requests = window.currentManufacturerRequests || [];
  const page = window.currentManufacturerPage || tablePage(requests, pageState.manufacturerRequests);
  document.getElementById("content").innerHTML = `<div class="card"><h3>Distributor Requests</h3><p class="muted">Click a row to compare requested quantities with manufacturer stock.</p></div>
    <div class="card table-card"><div class="table-scroll"><table><thead><tr><th>Request</th><th>Distributor Ref</th><th>Status</th><th>Items</th></tr></thead><tbody>
      ${(page.items || page.rows || []).map((r) => `<tr class="click-row" onclick="showManufacturerRequest(${r.id})"><td>${r.requestNo}<div class="muted">Distributor: ${r.distributorUserName || "-"}</div></td><td>${r.distributorRequestId}</td><td><span class="status-pill">${statusText(r.status)}</span></td><td>${(r.items || []).map((i) => `${i.productName} requested ${i.quantity}${i.suppliedQuantity ? `, dispatched ${i.suppliedQuantity}` : ""}`).join("<br />")}</td></tr>`).join("")}
    </tbody></table></div>${paginationControls("manufacturerRequests", page.page || page.current, page.totalPages)}</div>
    <div id="manufacturerRequestDetail"></div>`;
}

function showManufacturerRequest(id) {
  const req = (window.currentManufacturerRequests || []).find((item) => item.id === id);
  if (!req) return;
  const products = window.currentManufacturerProducts || [];
  const checks = (req.items || []).map((item) => {
    const product = products.find((p) => p.commonCode === item.manufacturerProductCode);
    const available = product?.quantity || 0;
    return { ...item, available, capacity: product?.productionCapacityPerDay || 0, shortage: Math.max(item.quantity - available, 0) };
  });
  const canSupply = checks.every((item) => item.available >= item.quantity);
  const manufacturerFinalStatuses = ["Dispatched"];
  const manufacturerDecisionInputs = req.status === "New"
    ? `<label class="field-label">Message to distributor
          <input id="mmsg-${req.id}" value="${req.message || (canSupply ? "Products are available for distributor collection." : "Production is required before dispatch.")}" />
        </label>
        <label class="field-label">${canSupply ? "Collection days" : "Production days"}
          <input id="mdays-${req.id}" type="number" value="${req.estimatedWorkingDays || (canSupply ? 2 : 6)}" min="1" />
        </label>`
    : "";
  const manufacturerAction = manufacturerFinalStatuses.includes(req.status)
    ? `<span class="status-pill">Products dispatched to distributor</span>`
    : req.status === "ManufacturerAvailable"
      ? `<button class="success" onclick="manufacturerDispatch(${req.id})">Dispatch</button>`
      : req.status === "InProduction"
        ? `<button class="success" onclick="manufacturerReady(${req.id})">Ready For Collection</button>`
        : req.status === "ReadyForCollection"
          ? `<button class="success" onclick="manufacturerDispatch(${req.id})">Dispatch</button>`
          : canSupply
            ? `<button class="success" onclick="manufacturerAvailable(${req.id})">Notify Available</button>`
            : `<button onclick="manufacturerProduce(${req.id})">Send Production Days</button>`;
  document.getElementById("manufacturerRequestDetail").innerHTML = `
    <div class="card detail-card">
      <div class="detail-head">
        <div><h3>${req.requestNo}</h3><p class="muted">Distributor request: ${req.distributorRequestId}</p><p class="muted">Requested by distributor: ${req.distributorUserName || "-"} | Manufacturer response by: ${req.manufacturerUserName || "-"}</p></div>
        <span class="status-pill">${statusText(req.status)}</span>
      </div>
      <div class="detail-grid">${checks.map((item) => `<div class="mini-card ${item.shortage > 0 ? "needs-stock" : "has-stock"}"><strong>${item.productName}</strong><span>Requested: ${item.quantity}</span>${item.suppliedQuantity ? `<span>Dispatched quantity: ${item.suppliedQuantity}</span>` : ""}<span>Manufacturer stock: ${item.available}</span>${item.shortage > 0 ? `<span>Daily capacity: ${item.capacity}</span>` : ""}<span class="muted">${item.suppliedQuantity ? "Sent to distributor" : item.shortage > 0 ? `Production needed: ${item.shortage}` : "Available for collection"}</span></div>`).join("")}</div>
      <div class="decision-box">
        ${manufacturerDecisionInputs}
        ${["ManufacturerAvailable", "InProduction", "ReadyForCollection"].includes(req.status) ? quantityInputs(`manu-send-${req.id}`, checks, "manufacturerProductCode", "available", "Quantity to dispatch") : ""}
        <div class="actions">${manufacturerAction}</div>
      </div>
    </div>`;
}
async function manufacturerAvailable(id) {
  await request(`/distributor-requests/${id}/available`, { method: "POST", body: JSON.stringify({ message: val(`mmsg-${id}`), estimatedWorkingDays: Number(val(`mdays-${id}`)), manufacturerUserId: currentUserId() }) });
  notice("Distributor was notified with Manufacturer availability.");
  renderManufacturerRequests();
}
async function manufacturerProduce(id) {
  await request(`/distributor-requests/${id}/produce`, { method: "POST", body: JSON.stringify({ message: val(`mmsg-${id}`), estimatedWorkingDays: Number(val(`mdays-${id}`)), manufacturerUserId: currentUserId() }) });
  notice("Production lead time was sent to Distributor.");
  renderManufacturerRequests();
}
async function manufacturerReady(id) {
  const req = (window.currentManufacturerRequests || []).find((item) => item.id === id);
  const products = window.currentManufacturerProducts || [];
  const checks = (req?.items || []).map((item) => ({ ...item, available: products.find((p) => p.commonCode === item.manufacturerProductCode)?.quantity || 0 }));
  const items = collectQuantities(`manu-send-${id}`, checks, "manufacturerProductCode", "available");
  if (!items) return;
  await request(`/distributor-requests/${id}/ready`, { method: "POST", body: JSON.stringify({ items, manufacturerUserId: currentUserId() }) });
  notice("Ready-for-collection status sent.");
  renderManufacturerRequests();
}
async function manufacturerDispatch(id) {
  const req = (window.currentManufacturerRequests || []).find((item) => item.id === id);
  const products = window.currentManufacturerProducts || [];
  const checks = (req?.items || []).map((item) => ({ ...item, available: products.find((p) => p.commonCode === item.manufacturerProductCode)?.quantity || 0 }));
  const items = collectQuantities(`manu-send-${id}`, checks, "manufacturerProductCode", "available");
  if (!items) return;
  await request(`/distributor-requests/${id}/dispatch`, { method: "POST", body: JSON.stringify({ items, manufacturerUserId: currentUserId() }) });
  notice("Dispatch status sent.");
  renderManufacturerRequests();
}

async function renderProfile() {
  const users = await request("/users");
  const me = users.find((u) => u.id === currentUser.id) || currentUser;
  const editingUser = users.find((u) => u.id === editingUserId);
  const workspaceName = `${label(system)} workspace`;
  document.getElementById("content").innerHTML = `
    <div class="profile-hero">
      <div class="profile-identity">
        <div class="avatar-lg">${userInitials(me)}</div>
        <div>
          <span class="role-chip">${workspaceName}</span>
          <h3>${me.fullName || "Workspace User"}</h3>
          <p>${me.email || "No email saved"}${me.phone ? ` | ${me.phone}` : ""}</p>
        </div>
      </div>
      <div class="profile-summary">
        <div><span>${users.length}</span><small>Active users</small></div>
        <div><span>${me.username || "-"}</span><small>Signed in as</small></div>
      </div>
    </div>
    <div class="profile-layout">
    <div class="card profile-card">
      <div class="section-head">
        <div>
          <h3>My Profile</h3>
          <p class="muted">Update the signed-in ${system} account details.</p>
        </div>
      </div>
      <div class="form-grid profile-form">
        <label class="field-label">Full name<input id="profileFullName" value="${me.fullName || ""}" placeholder="Full name" /></label>
        <label class="field-label">Username<input id="profileUsername" value="${me.username || ""}" placeholder="Username" /></label>
        <label class="field-label">Email<input id="profileEmail" value="${me.email || ""}" placeholder="Email" /></label>
        <label class="field-label">Phone<input id="profilePhone" value="${me.phone || ""}" placeholder="Phone" /></label>
        <label class="field-label">New password<input id="profilePassword" type="password" placeholder="Optional" /></label>
        <label class="field-label">Confirm password<input id="profileConfirm" type="password" placeholder="Confirm new password" /></label>
      </div>
      <button onclick="updateProfile()">Update My Profile</button>
    </div>
    <div class="card profile-card">
      <div class="section-head">
        <div>
          <h3>Add User</h3>
          <p class="muted">Create another user for this workspace.</p>
        </div>
      </div>
      <div class="form-grid profile-form">
        <label class="field-label">Full name<input id="uFullName" placeholder="Full name" /></label>
        <label class="field-label">Username<input id="uUsername" placeholder="Username" /></label>
        <label class="field-label">Email<input id="uEmail" placeholder="Email" /></label>
        <label class="field-label">Phone<input id="uPhone" placeholder="Phone" /></label>
        <label class="field-label">Password<input id="uPassword" type="password" placeholder="Password" /></label>
        <label class="field-label">Confirm password<input id="uConfirm" type="password" placeholder="Confirm password" /></label>
      </div>
      <button onclick="createUser()">Save User</button>
    </div>
    </div>
    ${editingUser ? userEditPanel(editingUser) : ""}
    <div class="card table-card">
      <div class="section-head">
        <div>
          <h3>Users</h3>
          <p class="muted">Edit account details or soft delete inactive users.</p>
        </div>
      </div>
      <div class="table-scroll"><table class="user-table"><thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Phone</th><th>Actions</th></tr></thead><tbody>${users.map(userRow).join("")}</tbody></table></div>
    </div>`;
}

function userInitials(user) {
  const source = user?.fullName || user?.username || "User";
  return source.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
}

function userRow(u) {
  const isMe = u.id === currentUser.id;
  return `<tr>
    <td data-label="Name"><div class="user-cell"><span class="avatar-sm">${userInitials(u)}</span><span><strong>${u.fullName || "-"}</strong>${isMe ? `<div class="muted">Current user</div>` : ""}</span></div></td>
    <td data-label="Username">${u.username || "-"}</td>
    <td data-label="Email">${u.email || "-"}</td>
    <td data-label="Phone">${u.phone || "-"}</td>
    <td data-label="Actions" class="actions">
      <button onclick="editUser(${u.id})">Edit</button>
      ${isMe ? `<span class="status-pill">Signed in</span>` : `<button class="danger" onclick="deleteUser(${u.id})">Delete</button>`}
    </td>
  </tr>`;
}

function userEditPanel(user) {
  return `<div class="card profile-card edit-user-card">
    <div class="section-head">
      <div>
        <h3>Edit User</h3>
        <p class="muted">Leave password blank to keep the current password.</p>
      </div>
      <button class="ghost" onclick="cancelEditUser()">Cancel</button>
    </div>
    <div class="form-grid profile-form">
      <label class="field-label">Full name<input id="editFullName" value="${user.fullName || ""}" placeholder="Full name" /></label>
      <label class="field-label">Username<input id="editUsername" value="${user.username || ""}" placeholder="Username" /></label>
      <label class="field-label">Email<input id="editEmail" value="${user.email || ""}" placeholder="Email" /></label>
      <label class="field-label">Phone<input id="editPhone" value="${user.phone || ""}" placeholder="Phone" /></label>
      <label class="field-label">New password<input id="editPassword" type="password" placeholder="Optional" /></label>
      <label class="field-label">Confirm password<input id="editConfirm" type="password" placeholder="Confirm new password" /></label>
    </div>
    <button class="success" onclick="updateUser(${user.id})">Update User</button>
  </div>`;
}

function editUser(id) {
  editingUserId = id;
  renderProfile();
}

function cancelEditUser() {
  editingUserId = null;
  renderProfile();
}
async function updateProfile() {
  const password = val("profilePassword");
  await request(`/users/${currentUser.id}`, {
    method: "PUT",
    body: JSON.stringify({
      fullName: val("profileFullName"),
      username: val("profileUsername"),
      email: val("profileEmail"),
      phone: val("profilePhone"),
      password,
      confirmPassword: password || val("profileConfirm"),
    }),
  });
  currentUser.fullName = val("profileFullName");
  currentUser.username = val("profileUsername");
  currentUser.email = val("profileEmail");
  currentUser.phone = val("profilePhone");
  sessionStorage.setItem("cozySession", JSON.stringify({ ...currentUser, system }));
  document.getElementById("signedName").textContent = currentUser.fullName;
  notice("Profile updated.");
  renderProfile();
}
async function createUser() {
  await request("/users", { method: "POST", body: JSON.stringify({ fullName: val("uFullName"), username: val("uUsername"), email: val("uEmail"), phone: val("uPhone"), password: val("uPassword"), confirmPassword: val("uConfirm") }) });
  notice("User saved.");
  renderProfile();
}

async function updateUser(id) {
  const password = val("editPassword");
  await request(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      fullName: val("editFullName"),
      username: val("editUsername"),
      email: val("editEmail"),
      phone: val("editPhone"),
      password,
      confirmPassword: password ? val("editConfirm") : "",
    }),
  });
  if (id === currentUser.id) {
    currentUser.fullName = val("editFullName");
    currentUser.username = val("editUsername");
    currentUser.email = val("editEmail");
    currentUser.phone = val("editPhone");
    sessionStorage.setItem("cozySession", JSON.stringify({ ...currentUser, system }));
    document.getElementById("signedName").textContent = currentUser.fullName;
  }
  editingUserId = null;
  notice("User updated.");
  renderProfile();
}

async function deleteUser(id) {
  if (!confirm("Delete this user? The account will be hidden from active users.")) return;
  await request(`/users/${id}`, { method: "DELETE" });
  notice("User deleted.");
  renderProfile();
}

function initLoginPage() {
  const systemSelect = document.getElementById("loginSystem");
  const setLoginSystem = (value, shouldClearFields = true) => {
    systemSelect.value = value;
    document.querySelectorAll(".role-option").forEach((button) => {
      button.classList.toggle("active", button.dataset.system === value);
    });
    if (shouldClearFields) {
      document.getElementById("loginUsername").value = "";
      document.getElementById("loginPassword").value = "";
    }
  };
  systemSelect.addEventListener("change", () => setLoginSystem(systemSelect.value));
  document.querySelectorAll(".role-option").forEach((button) => {
    button.addEventListener("click", () => setLoginSystem(button.dataset.system));
  });
  document.getElementById("loginButton").addEventListener("click", login);
  ["loginSystem", "loginUsername", "loginPassword"].forEach((id) => {
    document.getElementById(id).addEventListener("keydown", (event) => {
      if (event.key === "Enter") login();
    });
  });
  setLoginSystem(systemSelect.value, false);
}

function initAppPage() {
  const session = JSON.parse(sessionStorage.getItem("cozySession") || "null");
  if (!session) {
    window.location.href = "../index.html";
    return;
  }
  currentUser = session;
  system = document.body.dataset.system || getQuerySystem() || session.system;
  if (system !== session.system) {
    window.location.href = pageMap[session.system].dashboard;
    return;
  }
  currentView = document.body.dataset.view || "dashboard";
  appShell();
  document.getElementById("signedName").textContent = currentUser.fullName;
  document.getElementById("signedRole").textContent = `${system[0].toUpperCase() + system.slice(1)} workspace`;
  loadView(currentView);
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page === "login") initLoginPage();
  if (document.body.dataset.page === "app") initAppPage();
});

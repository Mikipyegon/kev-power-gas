(() => {
  const cfg = window.KEV_CONFIG;
  const ORDER_KEY = "kev_power_gas_orders_v1";
  let activeTier = "ALL";
  let searchTerm = "";

  const waLink = (text) =>
    `https://wa.me/${cfg.contact.whatsappNumber}?text=${encodeURIComponent(text)}`;

  const loadOrders = () => {
    try { return JSON.parse(localStorage.getItem(ORDER_KEY) || "[]"); }
    catch { return []; }
  };

  const saveOrder = (order) => {
    const list = loadOrders();
    list.unshift(order);
    localStorage.setItem(ORDER_KEY, JSON.stringify(list));
    updateOrderCount();
  };

  const updateOrderCount = () => {
    const badge = document.getElementById("savedOrdersCount");
    if (badge) badge.textContent = loadOrders().length;
  };

  const downloadCsv = (filename, headers, rows) => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  };

  function exportInventoryCsv() {
    const headers = ["Brand", "Tier", "Size_6kg_Refill_KSh", "Size_6kg_Deposit_KSh", "Size_13kg_Refill_KSh", "Size_13kg_Deposit_KSh", "Phone"];
    const rows = cfg.kenyaBrands.map(b => [
      b.name,
      b.tier,
      cfg.prices["6kg"].refill,
      cfg.prices["6kg"].deposit,
      cfg.prices["13kg"].refill,
      cfg.prices["13kg"].deposit,
      cfg.contact.phoneDisplay
    ]);
    downloadCsv("gas_inventory.csv", headers, rows);
  }

  function exportOrdersCsv() {
    const orders = loadOrders();
    if (!orders.length) {
      alert("No orders logged yet. Click Call or WhatsApp inside the order modal to log one.");
      return;
    }
    const headers = ["Timestamp", "Division", "Brand", "Size", "OrderType", "Channel", "EstimatedTotal_KSh"];
    const rows = orders.map(o => [o.timestamp, o.division, o.brand, o.size, o.mode, o.channel, o.total]);
    downloadCsv("gas_orders.csv", headers, rows);
  }

  function getOrderDetails() {
    const brand = document.getElementById("orderBrand").value;
    const size = document.getElementById("orderSize").value;
    const mode = document.getElementById("orderType").value;
    const total = mode === "Refill Swap"
      ? cfg.prices[size].refill
      : cfg.prices[size].refill + cfg.prices[size].deposit;
    return {
      timestamp: new Date().toISOString(),
      division: "Gas",
      brand,
      size,
      mode,
      total
    };
  }

  function openOrderModal(brand = "Pro Gas", size = "6kg") {
    const modal = document.getElementById("orderModal");
    document.getElementById("orderBrand").value = brand;
    document.getElementById("orderSize").value = size;
    updateOrderLinks();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeOrderModal() {
    const modal = document.getElementById("orderModal");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function updateOrderLinks() {
    const { brand, size, mode, total } = getOrderDetails();
    document.getElementById("orderTotal").textContent = `KSh ${total.toLocaleString("en-KE")}`;
    const msg = `Hello ${cfg.brandName}, I'd like to order a ${size} ${brand} (${mode}) — Est. KSh ${total.toLocaleString("en-KE")}.`;
    document.getElementById("orderWaBtn").href = waLink(msg);
    document.getElementById("orderCallBtn").href = `tel:${cfg.contact.phoneTel}`;
  }

  function renderFeatured() {
    const el = document.getElementById("featuredGrid");
    el.innerHTML = cfg.featuredBrands.map(b => `
      <div class="bg-white rounded-2xl border border-slate-200 p-4 card-shadow flex flex-col items-center text-center">
        <div class="w-full h-44 rounded-xl bg-slate-50 flex items-center justify-center overflow-hidden mb-3">
          <img src="${b.img}" alt="${b.name}" class="w-full h-full img-contain p-2" />
        </div>
        <h3 class="text-lg font-extrabold text-[#0f2447]">${b.name}</h3>
        <span class="mt-1 px-3 py-0.5 rounded-full text-xs font-semibold text-white ${b.badgeClass}">${b.colorTag}</span>
        <button data-order-brand="${b.name}" class="mt-3 w-full py-2 rounded-lg bg-[#0f2447] hover:bg-[#16325c] text-white text-xs font-semibold">
          Order ${b.name}
        </button>
      </div>
    `).join("");

    el.querySelectorAll("[data-order-brand]").forEach(btn => {
      btn.addEventListener("click", () => openOrderModal(btn.dataset.orderBrand, "6kg"));
    });
  }

  function renderBrands() {
    const el = document.getElementById("catalogGrid");
    const list = cfg.kenyaBrands.filter(b => {
      const tierOk = activeTier === "ALL" || b.tier === activeTier;
      const textOk = b.name.toLowerCase().includes(searchTerm);
      return tierOk && textOk;
    });

    document.getElementById("catalogCount").textContent = `${list.length} brands`;
    el.innerHTML = list.map(b => `
      <div class="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 hover:border-amber-400 transition">
        <div>
          <div class="font-bold text-sm text-[#0f2447]">${b.name}</div>
          <div class="text-[11px] text-slate-500">${b.tier}</div>
        </div>
        <button data-order-brand="${b.name}" class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shrink-0">
          Order
        </button>
      </div>
    `).join("");

    el.querySelectorAll("[data-order-brand]").forEach(btn => {
      btn.addEventListener("click", () => openOrderModal(btn.dataset.orderBrand, "6kg"));
    });
  }

  function populateSelect() {
    const sel = document.getElementById("orderBrand");
    sel.innerHTML = cfg.kenyaBrands.map(b => `<option value="${b.name}">${b.name}</option>`).join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    populateSelect();
    renderFeatured();
    renderBrands();
    updateOrderCount();

    document.getElementById("brandSearch").addEventListener("input", (e) => {
      searchTerm = e.target.value.trim().toLowerCase();
      renderBrands();
    });

    document.querySelectorAll("[data-tier]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeTier = btn.dataset.tier;
        document.querySelectorAll("[data-tier]").forEach(b => {
          const on = b.dataset.tier === activeTier;
          b.className = on
            ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0f2447] text-white"
            : "px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700";
        });
        renderBrands();
      });
    });

    document.getElementById("closeModalBtn").addEventListener("click", closeOrderModal);
    ["orderBrand", "orderSize", "orderType"].forEach(id => {
      document.getElementById(id).addEventListener("change", updateOrderLinks);
    });

    document.getElementById("orderCallBtn").addEventListener("click", () => {
      saveOrder({ ...getOrderDetails(), channel: "Call" });
    });
    document.getElementById("orderWaBtn").addEventListener("click", () => {
      saveOrder({ ...getOrderDetails(), channel: "WhatsApp" });
    });

    document.querySelectorAll("[data-open-size]").forEach(btn => {
      btn.addEventListener("click", () => openOrderModal("Pro Gas", btn.dataset.openSize));
    });

    const expInv = document.getElementById("exportInventoryBtn");
    const expOrd = document.getElementById("exportOrdersBtn");
    if (expInv) expInv.addEventListener("click", exportInventoryCsv);
    if (expOrd) expOrd.addEventListener("click", exportOrdersCsv);

    document.getElementById("topWaBtn").href = waLink(`Hello ${cfg.brandName}, I'd like to place a gas order.`);
    document.getElementById("heroWaBtn").href = waLink(`Hello ${cfg.brandName}, I'd like to order a cylinder refill.`);
    document.getElementById("callPhoneText").textContent = cfg.contact.phoneDisplay;
  });
})();
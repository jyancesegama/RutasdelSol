
(() => {
  "use strict";

  const app = document.getElementById("app");
  const authNav = document.getElementById("authNav");
  const navToggle = document.getElementById("navToggle");
  const mainNav = document.getElementById("mainNav");
  const themeToggle = document.getElementById("themeToggle");
  const toastRegion = document.getElementById("toastRegion");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalClose = document.getElementById("modalClose");

  const state = {
    token: localStorage.getItem("rds_token") || "",
    user: null,
    destinations: [],
    adminTab: "overview",
    paymentMethod: "card",
    accountTab: "trips",
  };

  const statusLabels = {
    awaiting_payment: "Pendiente de pago",
    payment_review: "Pago en revisión",
    confirmed: "Confirmada",
    checked_in: "Check-in completado",
    completed: "Completada",
    cancelled: "Cancelada",
    pending: "Pendiente",
    approved: "Aprobado",
    rejected: "Rechazado",
    new: "Nuevo",
    in_progress: "En atención",
    resolved: "Resuelto",
    ready_to_board: "Listo para embarcar",
  };

  const money = new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  });

  const dateFormatter = new Intl.DateTimeFormat("es-PE", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function safeImage(value) {
    const path = String(value || "");
    return path.startsWith("/assets/images/") ? path : "/assets/images/banner1.jpg";
  }

  function formatDate(value) {
    try {
      return dateFormatter.format(new Date(`${value}`.includes("T") ? value : `${value}T00:00:00`));
    } catch {
      return value || "—";
    }
  }

  function discountedPrice(destination) {
    return destination.price * (1 - Number(destination.discountPercent || 0) / 100);
  }

  function setLoading(message = "Cargando información…") {
    app.innerHTML = `
      <section class="loading-page">
        <div class="spinner" aria-hidden="true"></div>
        <p>${escapeHtml(message)}</p>
      </section>`;
  }

  function toast(title, message, type = "") {
    const element = document.createElement("div");
    element.className = `toast ${type}`;
    element.innerHTML = `<strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p>`;
    toastRegion.appendChild(element);
    setTimeout(() => element.remove(), 4500);
  }

  function openModal(title, content) {
    modalTitle.textContent = title;
    modalBody.innerHTML = content;
    modalBackdrop.classList.remove("hidden");
    modalBackdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    modalClose.focus();
  }

  function closeModal() {
    modalBackdrop.classList.add("hidden");
    modalBackdrop.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    modalBody.innerHTML = "";
  }

  async function api(path, options = {}) {
    const headers = {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    };

    const response = await fetch(path, { ...options, headers });
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }

    if (response.status === 401 && state.token) {
      logout(false);
    }

    if (!response.ok) {
      throw new Error(payload.error || `Error ${response.status}`);
    }
    return payload;
  }

  function parseRoute() {
    const raw = (window.location.hash || "#/").slice(1);
    const [pathPart, queryPart = ""] = raw.split("?");
    const segments = pathPart.split("/").filter(Boolean);
    return {
      path: `/${segments.join("/")}`,
      segments,
      query: new URLSearchParams(queryPart),
    };
  }

  function navigate(path) {
    window.location.hash = path.startsWith("#") ? path.slice(1) : path;
  }

  function updateActiveNav() {
    const route = parseRoute();
    document.querySelectorAll("[data-nav]").forEach((link) => {
      const target = link.getAttribute("href").replace("#", "");
      const active =
        target === "/"
          ? route.path === "/"
          : route.path === target || route.path.startsWith(`${target}/`);
      link.classList.toggle("active", active);
    });
  }

  function updateAuthNav() {
    if (state.user) {
      const adminButton =
        state.user.role === "admin"
          ? `<a class="btn btn-outline btn-sm" href="#/admin">Administración</a>`
          : "";
      const pointsBadge =
        state.user.role === "customer"
          ? `<a class="btn btn-outline btn-sm" href="#/club-sol" title="Puntos Club Sol">☀ ${Number(state.user.loyaltyPoints || 0).toLocaleString("es-PE")}</a>`
          : "";
      authNav.innerHTML = `
        ${adminButton}
        ${pointsBadge}
        <a class="btn btn-outline btn-sm" href="#/account">${escapeHtml(state.user.name.split(" ")[0])}</a>
        <button class="btn btn-primary btn-sm" id="logoutButton" type="button">Salir</button>`;
      document.getElementById("logoutButton")?.addEventListener("click", () => logout());
    } else {
      authNav.innerHTML = `
        <a class="btn btn-outline btn-sm" href="#/login">Ingresar</a>
        <a class="btn btn-primary btn-sm" href="#/register">Crear cuenta</a>`;
    }
  }

  function logout(showMessage = true) {
    state.token = "";
    state.user = null;
    localStorage.removeItem("rds_token");
    updateAuthNav();
    if (showMessage) toast("Sesión cerrada", "Tu sesión se cerró correctamente.", "success");
    navigate("/");
  }

  function requireLogin(returnTo = window.location.hash || "#/") {
    if (state.user) return true;
    sessionStorage.setItem("rds_return_to", returnTo);
    toast("Inicia sesión", "Necesitas una cuenta para continuar.");
    navigate("/login");
    return false;
  }

  function destinationCard(destination) {
    const salePrice = discountedPrice(destination);
    const oldPrice =
      destination.discountPercent > 0
        ? `<span class="old-price">${money.format(destination.price)}</span>`
        : "";
    return `
      <article class="destination-card">
        <a class="card-image" href="#/destination/${encodeURIComponent(destination.slug)}" aria-label="Ver ${escapeHtml(destination.name)}">
          <img src="${safeImage(destination.image)}" alt="${escapeHtml(destination.name)}" loading="lazy">
          ${destination.discountPercent > 0 ? `<span class="badge badge-sale">-${destination.discountPercent}%</span>` : ""}
          ${destination.featured ? `<span class="badge badge-featured">Destacado</span>` : ""}
        </a>
        <div class="card-body">
          <div class="card-meta">
            <span class="badge">${escapeHtml(destination.region)}</span>
            <span class="badge">${escapeHtml(destination.category)}</span>
            <span class="rating">★ ${Number(destination.rating).toFixed(1)}</span>
          </div>
          <h3><a href="#/destination/${encodeURIComponent(destination.slug)}">${escapeHtml(destination.name)}</a></h3>
          <p>${escapeHtml(destination.summary)}</p>
          <div class="card-footer">
            <div class="price-block">
              <small>Desde / persona</small>
              <strong>${money.format(salePrice)}</strong>${oldPrice}
            </div>
            <a class="btn btn-primary btn-sm" href="#/destination/${encodeURIComponent(destination.slug)}">Ver viaje</a>
          </div>
        </div>
      </article>`;
  }

  function pageHero(title, description, current) {
    return `
      <section class="page-hero compact">
        <div class="container">
          <div class="breadcrumbs"><a href="#/">Inicio</a><span>›</span><span>${escapeHtml(current || title)}</span></div>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(description)}</p>
        </div>
      </section>`;
  }

  function emptyState(icon, title, description, action = "") {
    return `
      <div class="empty-state">
        <span class="empty-icon" aria-hidden="true">${icon}</span>
        <h3>${escapeHtml(title)}</h3>
        <p class="muted">${escapeHtml(description)}</p>
        ${action}
      </div>`;
  }

  async function loadDestinations(force = false) {
    if (state.destinations.length && !force) return state.destinations;
    const payload = await api("/api/destinations");
    state.destinations = payload.destinations;
    return state.destinations;
  }

  async function renderHome() {
    const destinations = await loadDestinations();
    const featured = destinations.filter((item) => item.featured).slice(0, 6);
    app.innerHTML = `
      <section class="hero">
        <div class="container hero-content">
          <span class="eyebrow">Viajes diseñados para recordar</span>
          <h1>Descubre un Perú que <span>te transforma.</span></h1>
          <p>Compra tu experiencia, paga, realiza el check-in, genera tus pases de abordar y acumula Puntos Sol desde una sola plataforma.</p>
          <div class="hero-actions">
            <a class="btn btn-sun" href="#/destinations">Explorar destinos</a>
            <a class="btn btn-outline" href="#/promotions">Ver promociones</a>
          </div>
        </div>
        <div class="hero-search">
          <form class="container search-panel" id="heroSearchForm">
            <div>
              <label for="heroDestination">¿A dónde quieres ir?</label>
              <input class="form-control" id="heroDestination" name="search" placeholder="Cusco, playa, aventura…">
            </div>
            <div>
              <label for="heroRegion">Región</label>
              <select class="form-select" id="heroRegion" name="region">
                <option value="">Todas</option>
                <option>Sur</option>
                <option>Norte</option>
                <option>Costa</option>
                <option>Sierra</option>
                <option>Selva</option>
              </select>
            </div>
            <div>
              <label for="heroCategory">Experiencia</label>
              <select class="form-select" id="heroCategory" name="category">
                <option value="">Todas</option>
                <option>Cultura</option>
                <option>Aventura</option>
                <option>Naturaleza</option>
                <option>Relax</option>
              </select>
            </div>
            <button class="btn btn-primary" type="submit">Buscar viaje</button>
          </form>
        </div>
      </section>

      <section class="metric-strip">
        <div class="container metrics">
          <div class="metric"><strong>12+</strong><span>destinos seleccionados</span></div>
          <div class="metric"><strong>4.8/5</strong><span>valoración promedio</span></div>
          <div class="metric"><strong>24/7</strong><span>check-in y pases digitales</span></div>
          <div class="metric"><strong>250</strong><span>puntos de bienvenida</span></div>
        </div>
      </section>

      <section class="section product-flow">
        <div class="container">
          <div class="section-header centered">
            <span class="eyebrow">Un flujo completo</span>
            <h2>De la búsqueda al embarque.</h2>
            <p>La experiencia conecta cada etapa y mantiene trazabilidad del viaje, el pago, el check-in y los beneficios.</p>
          </div>
          <div class="journey-grid">
            <article class="journey-step"><h3>Descubre</h3><p>Busca destinos, compara campañas y encuentra la experiencia ideal.</p></article>
            <article class="journey-step"><h3>Compra</h3><p>Elige fecha, horario, pasajeros y aplica códigos promocionales.</p></article>
            <article class="journey-step"><h3>Paga</h3><p>Completa una simulación segura con tarjeta demo, Yape o transferencia.</p></article>
            <article class="journey-step"><h3>Haz check-in</h3><p>Confirma pasajeros y selecciona asientos disponibles.</p></article>
            <article class="journey-step"><h3>Viaja y gana</h3><p>Genera pases digitales y acumula Puntos Sol para nuevos descuentos.</p></article>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Selección del mes</span>
              <h2>Experiencias destacadas</h2>
              <p>Paquetes pensados para combinar cultura, naturaleza, seguridad y una excelente organización.</p>
            </div>
            <a class="text-link" href="#/destinations">Ver todo →</a>
          </div>
          <div class="card-grid">${featured.map(destinationCard).join("")}</div>
        </div>
      </section>

      <section class="section feature-band">
        <div class="container feature-grid">
          <div class="feature-image">
            <img src="/assets/images/huacachina.jpg" alt="Viajera disfrutando la experiencia en Huacachina" loading="lazy">
            <div class="floating-card">
              <strong>Tu viaje, en un solo lugar</strong>
              <span>Reserva, pago referencial, confirmación y seguimiento.</span>
            </div>
          </div>
          <div class="feature-copy">
            <span class="eyebrow">Una experiencia mejor organizada</span>
            <h2>Del deseo de viajar a la confirmación.</h2>
            <p>La plataforma centraliza el catálogo turístico y el flujo operativo para reducir errores, demoras y registros dispersos.</p>
            <ul class="check-list">
              <li><div><strong>Reserva inteligente</strong><br><span>Precio automático según destino, personas y descuento.</span></div></li>
              <li><div><strong>Pago referencial seguro</strong><br><span>Tarjeta simulada, Yape o transferencia sin almacenar datos sensibles.</span></div></li>
              <li><div><strong>Check-in y pase digital</strong><br><span>Selección de asientos, validación de pasajeros y pase imprimible.</span></div></li>
              <li><div><strong>Club Sol</strong><br><span>Puntos, niveles, campañas multiplicadoras y vales canjeables.</span></div></li>
            </ul>
            <div class="hero-actions">
              <a class="btn btn-sun" href="${state.user ? "#/account" : "#/register"}">${state.user ? "Abrir Travel Wallet" : "Crear mi cuenta"}</a>
              <a class="btn btn-outline" href="#/club-sol">Conocer Club Sol</a>
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container promo-banner">
          <div>
            <span class="eyebrow">Promoción especial</span>
            <h2>Hasta 15% de descuento</h2>
            <p>Reserva una de nuestras rutas seleccionadas y obtén una tarifa especial por tiempo limitado.</p>
          </div>
          <a class="btn btn-sun" href="#/promotions">Aprovechar oferta</a>
        </div>
      </section>`;

    document.getElementById("heroSearchForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const query = new URLSearchParams();
      for (const [key, value] of form.entries()) {
        if (String(value).trim()) query.set(key, String(value).trim());
      }
      navigate(`/destinations${query.toString() ? `?${query}` : ""}`);
    });
  }

  async function renderDestinations(route) {
    const destinations = await loadDestinations();
    const regions = [...new Set(destinations.map((item) => item.region))].sort();
    const categories = [...new Set(destinations.map((item) => item.category))].sort();
    const initialSearch = route.query.get("search") || "";
    const initialRegion = route.query.get("region") || "";
    const initialCategory = route.query.get("category") || "";

    app.innerHTML = `
      ${pageHero("Destinos que inspiran", "Compara experiencias, filtra por región y encuentra el viaje ideal para tu próxima historia.", "Destinos")}
      <section class="section">
        <div class="container">
          <div class="filter-bar">
            <div class="input-wrap"><span class="input-icon">⌕</span><input class="form-control" id="filterSearch" value="${escapeHtml(initialSearch)}" placeholder="Buscar destino o experiencia"></div>
            <select class="form-select" id="filterRegion">
              <option value="">Todas las regiones</option>
              ${regions.map((value) => `<option ${value === initialRegion ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
            </select>
            <select class="form-select" id="filterCategory">
              <option value="">Todas las experiencias</option>
              ${categories.map((value) => `<option ${value === initialCategory ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}
            </select>
            <select class="form-select" id="filterSort">
              <option value="featured">Recomendados</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
              <option value="rating">Mejor valorados</option>
            </select>
          </div>
          <p class="muted small" id="resultCount"></p>
          <div class="card-grid" id="destinationGrid"></div>
        </div>
      </section>`;

    const searchInput = document.getElementById("filterSearch");
    const regionSelect = document.getElementById("filterRegion");
    const categorySelect = document.getElementById("filterCategory");
    const sortSelect = document.getElementById("filterSort");
    const grid = document.getElementById("destinationGrid");
    const count = document.getElementById("resultCount");

    function applyFilters() {
      const query = searchInput.value.trim().toLowerCase();
      let items = destinations.filter((item) => {
        const text = `${item.name} ${item.summary} ${item.region} ${item.category}`.toLowerCase();
        return (
          (!query || text.includes(query)) &&
          (!regionSelect.value || item.region === regionSelect.value) &&
          (!categorySelect.value || item.category === categorySelect.value)
        );
      });

      if (sortSelect.value === "price-asc") items.sort((a, b) => discountedPrice(a) - discountedPrice(b));
      else if (sortSelect.value === "price-desc") items.sort((a, b) => discountedPrice(b) - discountedPrice(a));
      else if (sortSelect.value === "rating") items.sort((a, b) => b.rating - a.rating);
      else items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);

      count.textContent = `${items.length} experiencia${items.length === 1 ? "" : "s"} encontrada${items.length === 1 ? "" : "s"}`;
      grid.innerHTML = items.length
        ? items.map(destinationCard).join("")
        : emptyState("🧭", "Sin resultados", "Prueba con otros filtros o una búsqueda más amplia.");
    }

    [searchInput, regionSelect, categorySelect, sortSelect].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" ? "input" : "change", applyFilters);
    });
    applyFilters();
  }

  async function renderPromotions() {
    const [{ promotions }, { campaigns }] = await Promise.all([
      api("/api/promotions"),
      api("/api/campaigns")
    ]);
    app.innerHTML = `
      ${pageHero("Campañas para viajar mejor", "Busca beneficios, copia un código y úsalo al reservar. Algunas campañas también multiplican tus Puntos Sol.", "Promociones")}
      <section class="section-tight">
        <div class="container">
          <div class="filter-bar campaign-filter">
            <div class="input-wrap"><span class="input-icon">⌕</span><input class="form-control" id="campaignSearch" placeholder="Buscar campaña, código o destino"></div>
            <select class="form-select" id="campaignDiscount">
              <option value="">Todos los descuentos</option>
              <option value="10">10% o más</option>
              <option value="15">15% o más</option>
            </select>
            <select class="form-select" id="campaignPoints">
              <option value="">Todos los beneficios</option>
              <option value="points">Multiplica puntos</option>
            </select>
          </div>
          <div class="campaign-grid" id="campaignGrid"></div>
        </div>
      </section>
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Precios especiales</span>
              <h2>Destinos con descuento directo</h2>
              <p>Estas tarifas ya incluyen una reducción propia del paquete y pueden combinarse con campañas hasta el límite permitido.</p>
            </div>
          </div>
          <div class="card-grid">
            ${promotions.length ? promotions.map(destinationCard).join("") : emptyState("🎁", "No hay promociones activas", "Pronto publicaremos nuevas tarifas especiales.")}
          </div>
        </div>
      </section>`;

    const grid = document.getElementById("campaignGrid");
    const search = document.getElementById("campaignSearch");
    const discount = document.getElementById("campaignDiscount");
    const points = document.getElementById("campaignPoints");

    function campaignMarkup(campaign) {
      const destinationText = campaign.destinations.map((item) => item.name).join(" ");
      return `
        <article class="campaign-card" data-search="${escapeHtml(`${campaign.title} ${campaign.code} ${destinationText}`.toLowerCase())}" data-discount="${Number(campaign.discountPercent)}" data-points="${Number(campaign.pointsMultiplier || 1)}">
          <span class="campaign-badge">${escapeHtml(campaign.badge || "Campaña")}</span>
          <h3>${escapeHtml(campaign.title)}</h3>
          <p>${escapeHtml(campaign.description)}</p>
          <div class="campaign-value">+${Number(campaign.discountPercent)}%</div>
          <p class="small muted">Compra mínima: ${money.format(campaign.minSpend || 0)} · ${Number(campaign.pointsMultiplier || 1) > 1 ? `Puntos x${Number(campaign.pointsMultiplier)}` : "Puntos estándar"}</p>
          <div class="campaign-destinations">
            ${campaign.destinations.map((item) => `<a href="#/destination/${encodeURIComponent(item.slug)}">${escapeHtml(item.name)}</a>`).join("")}
          </div>
          <div class="campaign-code-row">
            <span class="campaign-code">${escapeHtml(campaign.code)}</span>
            <button class="btn btn-primary btn-sm" type="button" data-copy-code="${escapeHtml(campaign.code)}">Copiar</button>
          </div>
        </article>`;
    }

    function applyCampaignFilters() {
      const query = search.value.trim().toLowerCase();
      const minDiscount = Number(discount.value || 0);
      const needsPoints = points.value === "points";
      const items = campaigns.filter((campaign) => {
        const haystack = `${campaign.title} ${campaign.code} ${campaign.description} ${campaign.destinations.map((item) => item.name).join(" ")}`.toLowerCase();
        return (
          (!query || haystack.includes(query)) &&
          Number(campaign.discountPercent) >= minDiscount &&
          (!needsPoints || Number(campaign.pointsMultiplier || 1) > 1)
        );
      });
      grid.innerHTML = items.length
        ? items.map(campaignMarkup).join("")
        : emptyState("🔎", "No encontramos campañas", "Prueba con otro destino o beneficio.");
      grid.querySelectorAll("[data-copy-code]").forEach((button) => {
        button.addEventListener("click", async () => {
          const code = button.dataset.copyCode;
          try {
            await navigator.clipboard.writeText(code);
          } catch {
            sessionStorage.setItem("rds_discount_code", code);
          }
          sessionStorage.setItem("rds_discount_code", code);
          toast("Código listo", `${code} se aplicará cuando reserves.`, "success");
          button.textContent = "Copiado";
        });
      });
    }

    [search, discount, points].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" ? "input" : "change", applyCampaignFilters);
    });
    applyCampaignFilters();
  }

  async function renderDestinationDetail(slug) {
    const { destination } = await api(`/api/destinations/${encodeURIComponent(slug)}`);
    const salePrice = discountedPrice(destination);
    app.innerHTML = `
      <section class="detail-hero" style="background-image:url('${safeImage(destination.image)}')">
        <div class="container detail-hero-content">
          <div class="breadcrumbs"><a href="#/">Inicio</a><span>›</span><a href="#/destinations">Destinos</a><span>›</span><span>${escapeHtml(destination.name)}</span></div>
          <h1>${escapeHtml(destination.name)}</h1>
          <div class="detail-meta">
            <span class="badge">${escapeHtml(destination.region)}</span>
            <span class="badge">${escapeHtml(destination.category)}</span>
            <span class="badge">${destination.durationDays} días / ${destination.durationNights} noches</span>
            <span class="badge">★ ${Number(destination.rating).toFixed(1)}</span>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container detail-layout">
          <div>
            <article class="content-card">
              <span class="eyebrow">La experiencia</span>
              <h2>Un viaje diseñado con intención</h2>
              <p class="muted">${escapeHtml(destination.description)}</p>
              <div class="highlight-grid">
                ${destination.highlights.map((item) => `<div class="highlight-item">${escapeHtml(item)}</div>`).join("")}
              </div>
            </article>
            <article class="content-card">
              <span class="eyebrow">Itinerario</span>
              <h2>Día a día</h2>
              <ol class="timeline">
                ${destination.itinerary.map((item, index) => `
                  <li><span class="timeline-index">${index + 1}</span><div><strong>Día ${index + 1}</strong><p class="muted">${escapeHtml(item)}</p></div></li>`).join("")}
              </ol>
            </article>
            <article class="content-card">
              <h2>Información importante</h2>
              <div class="notice">El itinerario puede ajustarse por condiciones climáticas o logísticas. La agencia informará cualquier cambio antes de la salida.</div>
            </article>
          </div>

          <aside class="booking-summary">
            ${destination.discountPercent > 0 ? `<span class="badge">Ahorra ${destination.discountPercent}%</span>` : ""}
            <small class="muted">Precio por persona</small>
            <span class="price-large">${money.format(salePrice)}</span>
            ${destination.discountPercent > 0 ? `<span class="old-price">${money.format(destination.price)}</span>` : ""}
            <div class="summary-list">
              <div class="summary-row"><span>Duración</span><strong>${destination.durationDays} días</strong></div>
              <div class="summary-row"><span>Cupos por salida</span><strong>${destination.capacity}</strong></div>
              <div class="summary-row"><span>Valoración</span><strong>★ ${Number(destination.rating).toFixed(1)}</strong></div>
              <div class="summary-row"><span>Pago</span><strong>Referencial</strong></div>
            </div>
            <a class="btn btn-primary btn-block" href="#/booking/${encodeURIComponent(destination.slug)}">Reservar ahora</a>
            <a class="btn btn-outline btn-block" href="#/contact">Consultar asesor</a>
            <p class="form-help">No se realiza ningún cobro bancario real en esta versión académica.</p>
          </aside>
        </div>
      </section>`;
  }

  async function renderBooking(slug) {
    if (!requireLogin(`#/booking/${slug}`)) return;
    const { destination } = await api(`/api/destinations/${encodeURIComponent(slug)}`);
    const minDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const savedCode = sessionStorage.getItem("rds_discount_code") || "";
    let appliedDiscount = null;

    app.innerHTML = `
      ${pageHero("Compra tu experiencia", "Selecciona fecha, horario, pasajeros y beneficio. El pago y el check-in se completan desde tu cuenta.", "Compra")}
      <section class="section">
        <div class="container">
          <div class="booking-progress" aria-label="Progreso de compra">
            <span class="active">1. Viaje</span>
            <span>2. Pago</span>
            <span>3. Check-in</span>
            <span>4. Pase de abordar</span>
          </div>
          <div class="detail-layout">
            <form class="form-card" id="bookingForm">
              <div class="trip-product-card">
                <img src="${safeImage(destination.image)}" alt="${escapeHtml(destination.name)}">
                <div>
                  <span class="eyebrow">Paquete seleccionado</span>
                  <h2>${escapeHtml(destination.name)}</h2>
                  <p class="muted">${escapeHtml(destination.summary)}</p>
                  <div class="card-meta">
                    <span class="badge">${destination.durationDays} días</span>
                    <span class="badge">${escapeHtml(destination.transportMode)}</span>
                    <span class="badge">★ ${Number(destination.rating).toFixed(1)}</span>
                  </div>
                </div>
              </div>

              <span class="eyebrow">1. Elige tu salida</span>
              <div class="form-grid">
                <div class="form-group">
                  <label for="bookingDate">Fecha de viaje</label>
                  <input class="form-control" id="bookingDate" name="travelDate" type="date" min="${minDate}" required>
                </div>
                <div class="form-group">
                  <label for="bookingTime">Horario</label>
                  <select class="form-select" id="bookingTime" name="departureTime" required>
                    ${destination.departureSlots.map((time) => `<option value="${escapeHtml(time)}">${escapeHtml(time)}</option>`).join("")}
                  </select>
                </div>
                <div class="form-group">
                  <label for="bookingPeople">Pasajeros</label>
                  <input class="form-control" id="bookingPeople" name="people" type="number" min="1" max="12" value="1" required>
                </div>
                <div class="form-group">
                  <label for="bookingPassenger">Pasajero principal</label>
                  <input class="form-control" id="bookingPassenger" name="leadPassengerName" value="${escapeHtml(state.user.name)}" required>
                </div>
                <div class="form-group">
                  <label for="bookingDocumentType">Tipo de documento</label>
                  <select class="form-select" id="bookingDocumentType" name="documentType">
                    <option>DNI</option>
                    <option>Pasaporte</option>
                    <option>Carné de extranjería</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="bookingDocument">Número de documento</label>
                  <input class="form-control" id="bookingDocument" name="documentNumber" inputmode="numeric" minlength="6" maxlength="20" placeholder="Ejemplo: 71234567" required>
                </div>
              </div>

              <div class="transport-card">
                <span class="transport-icon">${destination.transportMode.includes("Vuelo") ? "✈" : "🚌"}</span>
                <div>
                  <strong>${escapeHtml(destination.operator)}</strong>
                  <p class="muted small">${escapeHtml(destination.boardingPoint)} · ${escapeHtml(destination.baggage)}</p>
                </div>
              </div>

              <div class="form-group" style="margin-top:22px">
                <label for="discountCode">Código de campaña o vale Club Sol</label>
                <div class="discount-code-control">
                  <input class="form-control" id="discountCode" name="discountCode" value="${escapeHtml(savedCode)}" placeholder="Ejemplo: VIVAELPERU">
                  <button class="btn btn-outline" id="applyDiscountButton" type="button">Aplicar</button>
                </div>
                <div class="applied-code" id="appliedCode"></div>
              </div>

              <div class="form-group">
                <label for="bookingNotes">Preferencias o comentarios</label>
                <textarea id="bookingNotes" name="notes" placeholder="Ejemplo: viajamos con una persona adulta mayor."></textarea>
              </div>

              <div class="notice warning">El pago es una simulación académica. Después de confirmarlo podrás completar el check-in, elegir asientos y generar pases de abordar.</div>
              <button class="btn btn-primary btn-block" type="submit">Crear reserva y continuar al pago</button>
            </form>

            <aside class="booking-summary">
              <span class="eyebrow">Resumen de compra</span>
              <h3>${escapeHtml(destination.name)}</h3>
              <div class="price-breakdown">
                <div><span>Tarifa base</span><strong id="summaryBase">${money.format(destination.price)}</strong></div>
                <div><span>Pasajeros</span><strong id="summaryPeople">1</strong></div>
                <div class="discount-line"><span>Descuento del paquete</span><strong id="summaryDestinationDiscount">-${destination.discountPercent}%</strong></div>
                <div class="discount-line" id="campaignDiscountRow" hidden><span>Beneficio adicional</span><strong id="summaryCampaignDiscount">—</strong></div>
                <div class="total-line"><span>Total</span><strong id="summaryTotal">${money.format(discountedPrice(destination))}</strong></div>
              </div>
              <div class="summary-list">
                <div class="summary-row"><span>Salida</span><strong id="summaryDeparture">${escapeHtml(destination.departureSlots[0])}</strong></div>
                <div class="summary-row"><span>Punto de embarque</span><strong>${escapeHtml(destination.boardingPoint)}</strong></div>
                <div class="summary-row"><span>Puntos estimados</span><strong id="summaryPoints">${Math.floor(discountedPrice(destination) / 10)} ☀</strong></div>
              </div>
              <p class="form-help">Los descuentos combinados tienen un límite de 35%. Los vales de puntos se descuentan después del beneficio porcentual.</p>
            </aside>
          </div>
        </div>
      </section>`;

    const form = document.getElementById("bookingForm");
    const peopleInput = document.getElementById("bookingPeople");
    const timeInput = document.getElementById("bookingTime");
    const codeInput = document.getElementById("discountCode");
    const applyButton = document.getElementById("applyDiscountButton");
    const appliedCode = document.getElementById("appliedCode");
    const campaignRow = document.getElementById("campaignDiscountRow");

    function localPricing() {
      const people = Math.max(1, Math.min(12, Number(peopleInput.value || 1)));
      const base = Number(destination.price) * people;
      const extraPercent = Number(appliedDiscount?.discountPercent || 0);
      const fixed = Number(appliedDiscount?.amount || 0);
      const totalPercent = Math.min(35, Number(destination.discountPercent || 0) + extraPercent);
      const total = Math.max(0, base * (1 - totalPercent / 100) - fixed);
      const multiplier = Number(appliedDiscount?.pointsMultiplier || 1);
      return { people, base, total, totalPercent, fixed, multiplier };
    }

    function updateSummary() {
      const pricing = localPricing();
      document.getElementById("summaryBase").textContent = money.format(pricing.base);
      document.getElementById("summaryPeople").textContent = String(pricing.people);
      document.getElementById("summaryTotal").textContent = money.format(pricing.total);
      document.getElementById("summaryDeparture").textContent = timeInput.value;
      document.getElementById("summaryPoints").textContent = `${Math.floor((pricing.total / 10) * pricing.multiplier)} ☀`;
      if (appliedDiscount) {
        campaignRow.hidden = false;
        document.getElementById("summaryCampaignDiscount").textContent =
          appliedDiscount.type === "reward"
            ? `-${money.format(appliedDiscount.amount)}`
            : `-${appliedDiscount.discountPercent}%`;
      } else {
        campaignRow.hidden = true;
      }
    }

    async function validateDiscount(showErrors = true) {
      const code = codeInput.value.trim().toUpperCase();
      if (!code) {
        appliedDiscount = null;
        appliedCode.classList.remove("visible");
        sessionStorage.removeItem("rds_discount_code");
        updateSummary();
        return;
      }
      applyButton.disabled = true;
      applyButton.textContent = "Validando…";
      try {
        const { discount } = await api("/api/discounts/validate", {
          method: "POST",
          body: JSON.stringify({
            destinationId: destination.id,
            people: Number(peopleInput.value || 1),
            code
          })
        });
        appliedDiscount = discount;
        codeInput.value = discount.code;
        sessionStorage.setItem("rds_discount_code", discount.code);
        appliedCode.textContent = `✓ ${discount.title} aplicado correctamente.`;
        appliedCode.classList.add("visible");
        updateSummary();
        if (showErrors) toast("Beneficio aplicado", discount.title, "success");
      } catch (error) {
        appliedDiscount = null;
        appliedCode.classList.remove("visible");
        updateSummary();
        if (showErrors) toast("Código no válido", error.message, "error");
      } finally {
        applyButton.disabled = false;
        applyButton.textContent = "Aplicar";
      }
    }

    peopleInput.addEventListener("input", () => {
      if (appliedDiscount) validateDiscount(false);
      else updateSummary();
    });
    timeInput.addEventListener("change", updateSummary);
    applyButton.addEventListener("click", () => validateDiscount(true));
    codeInput.addEventListener("input", () => {
      if (codeInput.value.trim().toUpperCase() !== appliedDiscount?.code) {
        appliedDiscount = null;
        appliedCode.classList.remove("visible");
        updateSummary();
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "Creando reserva…";
      try {
        const data = Object.fromEntries(new FormData(form).entries());
        const { reservation } = await api("/api/reservations", {
          method: "POST",
          body: JSON.stringify({
            destinationId: destination.id,
            travelDate: data.travelDate,
            departureTime: data.departureTime,
            people: Number(data.people),
            leadPassengerName: data.leadPassengerName,
            documentType: data.documentType,
            documentNumber: data.documentNumber,
            discountCode: data.discountCode,
            notes: data.notes
          })
        });
        sessionStorage.removeItem("rds_discount_code");
        toast("Reserva creada", `Código ${reservation.code}. Continúa con el pago.`, "success");
        navigate(`/payment/${reservation.id}`);
      } catch (error) {
        toast("No se pudo reservar", error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "Crear reserva y continuar al pago";
      }
    });

    updateSummary();
    if (savedCode) validateDiscount(false);
  }

  function renderLogin() {
    app.innerHTML = `
      <section class="auth-section">
        <div class="container auth-grid">
          <div class="auth-copy">
            <span class="eyebrow">Bienvenido de vuelta</span>
            <h1>Tu próxima aventura continúa aquí.</h1>
            <p>Accede a tus reservas, registra pagos referenciales y revisa el estado de cada viaje.</p>
            <ul class="check-list">
              <li><div><strong>Código único por reserva</strong><br><span>Encuentra tu operación rápidamente.</span></div></li>
              <li><div><strong>Historial centralizado</strong><br><span>Consulta viajes y pagos desde tu cuenta.</span></div></li>
              <li><div><strong>Roles protegidos</strong><br><span>Cliente y administrador con accesos separados.</span></div></li>
            </ul>
          </div>
          <form class="auth-form" id="loginForm">
            <span class="eyebrow">Acceso seguro</span>
            <h2>Iniciar sesión</h2>
            <p>Ingresa tus credenciales para continuar.</p>
            <div class="form-group">
              <label for="loginEmail">Correo electrónico</label>
              <input class="form-control" id="loginEmail" name="email" type="email" autocomplete="email" required>
            </div>
            <div class="form-group">
              <label for="loginPassword">Contraseña</label>
              <input class="form-control" id="loginPassword" name="password" type="password" autocomplete="current-password" required>
            </div>
            <button class="btn btn-primary btn-block" type="submit">Ingresar</button>
            <p class="small muted">¿Aún no tienes una cuenta? <a class="text-link" href="#/register">Regístrate</a></p>
            <div class="demo-credentials">
              <strong>Accesos de demostración</strong><br>
              Administrador: <code>admin@rutasdelsol.pe</code> / <code>Admin123!</code><br>
              Cliente: <code>cliente@rutasdelsol.pe</code> / <code>Cliente123!</code>
            </div>
          </form>
        </div>
      </section>`;

    document.getElementById("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button");
      button.disabled = true;
      button.textContent = "Validando…";
      try {
        const data = Object.fromEntries(new FormData(form).entries());
        const payload = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(data),
        });
        state.token = payload.token;
        state.user = payload.user;
        localStorage.setItem("rds_token", state.token);
        updateAuthNav();
        toast("Bienvenido", `Hola, ${state.user.name}.`, "success");
        const returnTo = sessionStorage.getItem("rds_return_to");
        sessionStorage.removeItem("rds_return_to");
        navigate(returnTo ? returnTo.replace("#", "") : state.user.role === "admin" ? "/admin" : "/account");
      } catch (error) {
        toast("Acceso denegado", error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "Ingresar";
      }
    });
  }

  function renderRegister() {
    app.innerHTML = `
      <section class="auth-section">
        <div class="container auth-grid">
          <div class="auth-copy">
            <span class="eyebrow">Empieza a viajar</span>
            <h1>Crea una cuenta y organiza todo en un solo lugar.</h1>
            <p>Tu cuenta permite reservar, pagar de forma referencial y dar seguimiento a cada solicitud.</p>
            <ul class="check-list">
              <li><div><strong>Registro inmediato</strong><br><span>Cuenta activa en pocos segundos.</span></div></li>
              <li><div><strong>Contraseña protegida</strong><br><span>Se almacena mediante hash con salt.</span></div></li>
              <li><div><strong>Experiencia responsiva</strong><br><span>Funciona en computadora, tablet y celular.</span></div></li>
            </ul>
          </div>
          <form class="auth-form" id="registerForm">
            <span class="eyebrow">Nueva cuenta</span>
            <h2>Regístrate</h2>
            <p>Completa tus datos para comenzar.</p>
            <div class="form-grid">
              <div class="form-group full">
                <label for="registerName">Nombres y apellidos</label>
                <input class="form-control" id="registerName" name="name" autocomplete="name" minlength="3" required>
              </div>
              <div class="form-group">
                <label for="registerEmail">Correo electrónico</label>
                <input class="form-control" id="registerEmail" name="email" type="email" autocomplete="email" required>
              </div>
              <div class="form-group">
                <label for="registerPhone">Teléfono</label>
                <input class="form-control" id="registerPhone" name="phone" inputmode="tel" maxlength="20">
              </div>
              <div class="form-group">
                <label for="registerPassword">Contraseña</label>
                <input class="form-control" id="registerPassword" name="password" type="password" autocomplete="new-password" minlength="8" required>
                <span class="form-help">Mínimo 8 caracteres, una mayúscula y un número.</span>
              </div>
              <div class="form-group">
                <label for="registerConfirm">Confirmar contraseña</label>
                <input class="form-control" id="registerConfirm" name="confirmPassword" type="password" autocomplete="new-password" required>
              </div>
              <label class="checkbox-row full"><input type="checkbox" required> Acepto las condiciones de uso de esta demostración académica.</label>
            </div>
            <button class="btn btn-primary btn-block" type="submit">Crear cuenta</button>
            <p class="small muted">¿Ya tienes cuenta? <a class="text-link" href="#/login">Inicia sesión</a></p>
          </form>
        </div>
      </section>`;

    document.getElementById("registerForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form).entries());
      if (data.password !== data.confirmPassword) {
        toast("Revisa la contraseña", "Las contraseñas no coinciden.", "error");
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "Creando cuenta…";
      try {
        const payload = await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: data.name,
            email: data.email,
            phone: data.phone,
            password: data.password,
          }),
        });
        state.token = payload.token;
        state.user = payload.user;
        localStorage.setItem("rds_token", state.token);
        updateAuthNav();
        toast("Cuenta creada", "Tu registro se completó correctamente.", "success");
        navigate("/destinations");
      } catch (error) {
        toast("No se pudo registrar", error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "Crear cuenta";
      }
    });
  }

  async function renderAccount() {
    if (!requireLogin("#/account")) return;
    const [{ reservations }, { loyalty }] = await Promise.all([
      api("/api/reservations/mine"),
      api("/api/loyalty/me")
    ]);
    state.user.loyaltyPoints = loyalty.points;
    state.user.loyaltyTier = loyalty.tier;
    updateAuthNav();

    const upcoming = reservations.filter((item) => !["cancelled", "completed"].includes(item.status)).length;
    const checked = reservations.filter((item) => item.checkIn || item.status === "checked_in").length;
    const tab = state.accountTab;

    let content = "";
    if (tab === "trips") {
      content = `
        <div class="dashboard-header">
          <div>
            <span class="eyebrow">Travel wallet</span>
            <h1>Mis viajes</h1>
            <p class="muted">${reservations.length} operación${reservations.length === 1 ? "" : "es"} registrada${reservations.length === 1 ? "" : "s"}.</p>
          </div>
          <a class="btn btn-primary" href="#/destinations">Comprar otro viaje</a>
        </div>
        <div class="reservation-list">
          ${reservations.length ? reservations.map(reservationCard).join("") : emptyState("🧳", "Aún no tienes viajes", "Explora nuestros destinos y crea tu primera experiencia.", `<a class="btn btn-primary" href="#/destinations">Explorar destinos</a>`)}
        </div>`;
    } else if (tab === "passes") {
      const passes = reservations.filter((item) => item.checkIn);
      content = `
        <div class="dashboard-header">
          <div><span class="eyebrow">Documentos digitales</span><h1>Pases de abordar</h1><p class="muted">Accede a los pases generados después del check-in.</p></div>
        </div>
        <div class="card-grid">
          ${passes.length ? passes.map((reservation) => `
            <article class="content-card">
              <span class="badge">${escapeHtml(reservation.checkIn.code)}</span>
              <h3>${escapeHtml(reservation.destination.name)}</h3>
              <p class="muted">${formatDate(reservation.travelDate)} · ${escapeHtml(reservation.departureTime)}</p>
              <p><strong>${reservation.checkIn.passengers.length}</strong> pase${reservation.checkIn.passengers.length === 1 ? "" : "s"} disponible${reservation.checkIn.passengers.length === 1 ? "" : "s"}.</p>
              <a class="btn btn-primary btn-block" href="#/boarding-pass/${encodeURIComponent(reservation.id)}">Abrir pases</a>
            </article>`).join("") : emptyState("🎫", "Aún no tienes pases", "Completa el pago y el check-in de una reserva confirmada.")}
        </div>`;
    } else {
      content = `
        <div class="loyalty-hero">
          <div>
            <span class="eyebrow" style="color:#a8ddff">Club Sol</span>
            <h1>Tu próxima aventura empieza con tus puntos.</h1>
            <span class="loyalty-points">${Number(loyalty.points).toLocaleString("es-PE")}</span>
            <p>Puntos disponibles</p>
            <a class="btn btn-sun" href="#/club-sol">Ver beneficios y canjear</a>
          </div>
          <div class="loyalty-tier-card">
            <small>Nivel actual</small>
            <h2>${escapeHtml(loyalty.tier)}</h2>
            <div class="loyalty-progress"><span style="width:${Math.min(100, (loyalty.lifetimePoints / loyalty.nextThreshold) * 100)}%"></span></div>
            <p class="small">${loyalty.pointsToNextTier > 0 ? `${loyalty.pointsToNextTier.toLocaleString("es-PE")} puntos para el siguiente nivel` : "Nivel máximo alcanzado"}</p>
          </div>
        </div>`;
    }

    app.innerHTML = `
      ${pageHero("Mi espacio de viaje", "Compra, paga, completa tu check-in, genera pases y acumula beneficios desde una sola cuenta.", "Mi cuenta")}
      <section class="section">
        <div class="container dashboard-shell-v2">
          <aside class="dashboard-sidebar sticky">
            <div class="user-card">
              <div class="avatar">${escapeHtml(state.user.name.slice(0, 2).toUpperCase())}</div>
              <strong>${escapeHtml(state.user.name)}</strong>
              <div class="small muted">${escapeHtml(state.user.email)}</div>
              <span class="tier-chip">☀ ${escapeHtml(loyalty.tier)} · ${Number(loyalty.points).toLocaleString("es-PE")} pts</span>
            </div>
            <div class="sidebar-menu">
              <button class="${tab === "trips" ? "active" : ""}" type="button" data-account-tab="trips">Mis viajes</button>
              <button class="${tab === "passes" ? "active" : ""}" type="button" data-account-tab="passes">Pases de abordar</button>
              <button class="${tab === "loyalty" ? "active" : ""}" type="button" data-account-tab="loyalty">Club Sol</button>
              <button type="button" data-account-action="explore">Explorar destinos</button>
              ${state.user.role === "admin" ? `<button type="button" data-account-action="admin">Administración</button>` : ""}
            </div>
          </aside>

          <div class="dashboard-content">
            <div class="account-quick-stats">
              <div class="quick-stat"><span>Viajes activos</span><strong>${upcoming}</strong></div>
              <div class="quick-stat"><span>Puntos Sol</span><strong>${Number(loyalty.points).toLocaleString("es-PE")}</strong></div>
              <div class="quick-stat"><span>Check-ins</span><strong>${checked}</strong></div>
            </div>
            ${content}
          </div>
        </div>
      </section>`;

    document.querySelectorAll("[data-account-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        state.accountTab = button.dataset.accountTab;
        renderAccount();
      });
    });
    document.querySelectorAll("[data-account-action]").forEach((button) => {
      button.addEventListener("click", () => {
        navigate(button.dataset.accountAction === "admin" ? "/admin" : "/destinations");
      });
    });
    document.querySelectorAll("[data-cancel-reservation]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset.cancelReservation;
        if (!window.confirm("¿Seguro que deseas cancelar esta reserva?")) return;
        try {
          await api(`/api/reservations/${encodeURIComponent(id)}/cancel`, { method: "PATCH" });
          toast("Reserva cancelada", "El estado se actualizó correctamente.", "success");
          renderAccount();
        } catch (error) {
          toast("No se pudo cancelar", error.message, "error");
        }
      });
    });
  }

  function reservationCard(reservation) {
    const destination = reservation.destination || {};
    const canPay = reservation.status === "awaiting_payment" && (!reservation.payment || reservation.payment.status === "rejected");
    const canCancel = ["awaiting_payment", "payment_review"].includes(reservation.status);
    const travelDate = new Date(`${reservation.travelDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntil = Math.ceil((travelDate.getTime() - today.getTime()) / 86_400_000);
    const canCheckIn = reservation.status === "confirmed" && daysUntil >= 0 && daysUntil <= 90;
    const hasPass = Boolean(reservation.checkIn);
    const progress = {
      purchased: true,
      paid: ["confirmed", "checked_in", "completed"].includes(reservation.status),
      checkin: hasPass || reservation.status === "checked_in",
      ready: hasPass || reservation.status === "completed"
    };

    return `
      <article class="reservation-card">
        <img src="${safeImage(destination.image)}" alt="${escapeHtml(destination.name || "Destino")}">
        <div class="reservation-content">
          <div class="reservation-top">
            <div>
              <span class="reservation-code">${escapeHtml(reservation.code)}</span>
              <h3>${escapeHtml(destination.name || "Destino")}</h3>
              <p class="muted small">${escapeHtml(reservation.transportMode || "")} · ${escapeHtml(reservation.departureTime || "")}</p>
            </div>
            <span class="status status-${escapeHtml(reservation.status)}">${escapeHtml(statusLabels[reservation.status] || reservation.status)}</span>
          </div>
          <div class="travel-timeline">
            <div class="travel-timeline-step ${progress.purchased ? "done" : ""}">Reserva</div>
            <div class="travel-timeline-step ${progress.paid ? "done" : ""}">Pago</div>
            <div class="travel-timeline-step ${progress.checkin ? "done" : ""}">Check-in</div>
            <div class="travel-timeline-step ${progress.ready ? "done" : ""}">Embarque</div>
          </div>
          <div class="reservation-grid">
            <div class="info-block"><small>Fecha</small><strong>${formatDate(reservation.travelDate)}</strong></div>
            <div class="info-block"><small>Pasajeros</small><strong>${reservation.people}</strong></div>
            <div class="info-block"><small>Total</small><strong>${money.format(reservation.total)}</strong></div>
            <div class="info-block"><small>Puntos</small><strong>${reservation.pointsAwarded ? `${reservation.pointsEstimated} ganados` : `${reservation.pointsEstimated || 0} estimados`}</strong></div>
          </div>
          <div class="table-actions">
            <a class="btn btn-outline btn-sm" href="#/trip/${encodeURIComponent(reservation.id)}">Ver itinerario</a>
            ${canPay ? `<a class="btn btn-primary btn-sm" href="#/payment/${encodeURIComponent(reservation.id)}">Completar pago</a>` : ""}
            ${canCheckIn ? `<a class="btn btn-sun btn-sm" href="#/check-in/${encodeURIComponent(reservation.id)}">Hacer check-in</a>` : ""}
            ${reservation.status === "confirmed" && daysUntil > 90 ? `<span class="small muted">Check-in disponible 90 días antes</span>` : ""}
            ${hasPass ? `<a class="btn btn-primary btn-sm" href="#/boarding-pass/${encodeURIComponent(reservation.id)}">Ver pase</a>` : ""}
            ${canCancel ? `<button class="btn btn-danger btn-sm" type="button" data-cancel-reservation="${escapeHtml(reservation.id)}">Cancelar</button>` : ""}
          </div>
        </div>
      </article>`;
  }


  async function renderTripDetail(reservationId) {
    if (!requireLogin(`#/trip/${reservationId}`)) return;
    const { reservations } = await api("/api/reservations/mine");
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation) throw new Error("El viaje no existe o no pertenece a tu cuenta.");
    const destination = reservation.destination;
    const paid = ["confirmed", "checked_in", "completed"].includes(reservation.status);
    const checked = Boolean(reservation.checkIn);
    app.innerHTML = `
      ${pageHero("Detalle de tu viaje", "Toda la información operativa de la reserva en un solo lugar.", "Mi viaje")}
      <section class="section">
        <div class="container">
          <div class="ticket-actions">
            <a class="btn btn-outline" href="#/account">← Volver a mis viajes</a>
            ${reservation.status === "awaiting_payment" ? `<a class="btn btn-primary" href="#/payment/${encodeURIComponent(reservation.id)}">Completar pago</a>` : ""}
            ${reservation.status === "confirmed" ? `<a class="btn btn-sun" href="#/check-in/${encodeURIComponent(reservation.id)}">Hacer check-in</a>` : ""}
            ${checked ? `<a class="btn btn-primary" href="#/boarding-pass/${encodeURIComponent(reservation.id)}">Abrir pase</a>` : ""}
          </div>
          <article class="trip-summary-hero">
            <img src="${safeImage(destination.image)}" alt="${escapeHtml(destination.name)}">
            <div>
              <span class="reservation-code">${escapeHtml(reservation.code)}</span>
              <h1>${escapeHtml(destination.name)}</h1>
              <p class="muted">${formatDate(reservation.travelDate)} · ${escapeHtml(reservation.departureTime)} · ${reservation.people} pasajero${reservation.people === 1 ? "" : "s"}</p>
              <span class="status status-${escapeHtml(reservation.status)}">${escapeHtml(statusLabels[reservation.status] || reservation.status)}</span>
            </div>
            <div class="trip-summary-price">
              <small>Total pagado / pendiente</small>
              <strong>${money.format(reservation.total)}</strong>
              <span class="small muted">${reservation.pointsEstimated || 0} Puntos Sol</span>
            </div>
          </article>

          <div class="travel-timeline" style="margin:34px 0">
            <div class="travel-timeline-step done">Reserva creada</div>
            <div class="travel-timeline-step ${paid ? "done" : ""}">Pago confirmado</div>
            <div class="travel-timeline-step ${checked ? "done" : ""}">Check-in</div>
            <div class="travel-timeline-step ${checked ? "done" : ""}">Listo para viajar</div>
          </div>

          <div class="admin-grid">
            <article class="content-card">
              <span class="eyebrow">Transporte</span>
              <h2>Información de salida</h2>
              <div class="summary-list">
                <div class="summary-row"><span>Operador</span><strong>${escapeHtml(destination.operator || "Rutas del Sol")}</strong></div>
                <div class="summary-row"><span>Modalidad</span><strong>${escapeHtml(reservation.transportMode)}</strong></div>
                <div class="summary-row"><span>Fecha</span><strong>${formatDate(reservation.travelDate)}</strong></div>
                <div class="summary-row"><span>Hora</span><strong>${escapeHtml(reservation.departureTime)}</strong></div>
                <div class="summary-row"><span>Embarque</span><strong>${escapeHtml(reservation.boardingPoint)}</strong></div>
                <div class="summary-row"><span>Equipaje</span><strong>${escapeHtml(destination.baggage || "1 equipaje de 20 kg")}</strong></div>
              </div>
            </article>
            <article class="content-card">
              <span class="eyebrow">Compra</span>
              <h2>Desglose de tarifa</h2>
              <div class="price-breakdown">
                <div><span>Tarifa base</span><strong>${money.format(reservation.baseTotal)}</strong></div>
                <div class="discount-line"><span>Descuento total</span><strong>-${Number(reservation.discountPercent || 0) + Number(reservation.campaignDiscountPercent || 0)}%</strong></div>
                ${reservation.fixedDiscount ? `<div class="discount-line"><span>Vale Club Sol</span><strong>-${money.format(reservation.fixedDiscount)}</strong></div>` : ""}
                <div class="total-line"><span>Total</span><strong>${money.format(reservation.total)}</strong></div>
              </div>
              ${reservation.promoCode ? `<div class="notice">Campaña aplicada: <strong>${escapeHtml(reservation.promoCode)}</strong></div>` : ""}
            </article>
          </div>

          <article class="content-card" style="margin-top:24px">
            <span class="eyebrow">Programa del viaje</span>
            <h2>Itinerario</h2>
            <ol class="timeline">
              ${destination.itinerary.map((item, index) => `
                <li><span class="timeline-index">${index + 1}</span><div><strong>Día ${index + 1}</strong><p class="muted">${escapeHtml(item)}</p></div></li>`).join("")}
            </ol>
          </article>
        </div>
      </section>`;
  }

  async function renderCheckIn(reservationId) {
    if (!requireLogin(`#/check-in/${reservationId}`)) return;
    const [{ reservations }, seatData] = await Promise.all([
      api("/api/reservations/mine"),
      api(`/api/check-ins/seats?reservationId=${encodeURIComponent(reservationId)}`)
    ]);
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation) throw new Error("La reserva no existe o no pertenece a tu cuenta.");
    if (reservation.checkIn) {
      navigate(`/boarding-pass/${reservationId}`);
      return;
    }
    const destination = reservation.destination;
    const occupied = new Set(seatData.occupied || []);
    const selectedSeats = new Map();
    let activePassenger = 0;

    const passengerPanels = Array.from({ length: reservation.people }, (_, index) => `
      <article class="passenger-panel ${index === 0 ? "active" : ""}" data-passenger-panel="${index}">
        <h3><span>Pasajero ${index + 1}</span><span class="badge" id="seatBadge${index}">Sin asiento</span></h3>
        <div class="form-grid">
          <div class="form-group full">
            <label for="passengerName${index}">Nombre completo</label>
            <input class="form-control" id="passengerName${index}" name="passengerName${index}" value="${index === 0 ? escapeHtml(reservation.leadPassenger?.name || state.user.name) : ""}" required>
          </div>
          <div class="form-group">
            <label for="documentType${index}">Documento</label>
            <select class="form-select" id="documentType${index}">
              <option ${reservation.leadPassenger?.documentType === "DNI" ? "selected" : ""}>DNI</option>
              <option ${reservation.leadPassenger?.documentType === "Pasaporte" ? "selected" : ""}>Pasaporte</option>
              <option>Carné de extranjería</option>
            </select>
          </div>
          <div class="form-group">
            <label for="documentNumber${index}">Número</label>
            <input class="form-control" id="documentNumber${index}" value="${index === 0 ? escapeHtml(reservation.leadPassenger?.documentNumber || "") : ""}" minlength="6" maxlength="20" required>
          </div>
        </div>
        <button class="btn btn-outline btn-sm" type="button" data-select-passenger="${index}">Elegir asiento para pasajero ${index + 1}</button>
      </article>`).join("");

    function seatButtons() {
      const buttons = [];
      for (let row = 1; row <= 10; row += 1) {
        for (const letter of ["A", "B"]) {
          const seat = `${row}${letter}`;
          buttons.push(`<button class="seat ${occupied.has(seat) ? "occupied" : ""}" type="button" data-seat="${seat}" ${occupied.has(seat) ? "disabled" : ""}>${seat}</button>`);
        }
        buttons.push(`<span class="aisle" aria-hidden="true"></span>`);
        for (const letter of ["C", "D"]) {
          const seat = `${row}${letter}`;
          buttons.push(`<button class="seat ${occupied.has(seat) ? "occupied" : ""}" type="button" data-seat="${seat}" ${occupied.has(seat) ? "disabled" : ""}>${seat}</button>`);
        }
      }
      return buttons.join("");
    }

    app.innerHTML = `
      ${pageHero("Check-in digital", "Confirma los pasajeros, elige asientos y genera tus pases de abordar.", "Check-in")}
      <section class="section">
        <div class="container">
          <div class="booking-progress">
            <span class="done">1. Viaje</span>
            <span class="done">2. Pago</span>
            <span class="active">3. Check-in</span>
            <span>4. Pase de abordar</span>
          </div>
          <div class="trip-summary-hero" style="margin-bottom:26px">
            <img src="${safeImage(destination.image)}" alt="${escapeHtml(destination.name)}">
            <div>
              <span class="reservation-code">${escapeHtml(reservation.code)}</span>
              <h2>${escapeHtml(destination.name)}</h2>
              <p class="muted">${formatDate(reservation.travelDate)} · ${escapeHtml(reservation.departureTime)} · ${escapeHtml(reservation.transportMode)}</p>
            </div>
            <span class="status status-confirmed">Pago confirmado</span>
          </div>

          <form id="checkInForm" class="checkin-layout">
            <div>
              <div class="notice">Selecciona un pasajero y luego un asiento. Los datos deben coincidir con el documento presentado al embarcar.</div>
              <div style="margin-top:18px">${passengerPanels}</div>
              <div class="form-group">
                <label for="emergencyPhone">Teléfono de emergencia</label>
                <input class="form-control" id="emergencyPhone" inputmode="tel" placeholder="Ejemplo: 999888777" required>
              </div>
              <label class="checkbox-row">
                <input type="checkbox" id="checkInTerms" required>
                <span>Confirmo que los datos de todos los pasajeros son correctos y acepto las condiciones de transporte.</span>
              </label>
              <button class="btn btn-primary btn-block" type="submit">Confirmar check-in y generar pases</button>
            </div>

            <aside class="seat-map-wrap">
              <span class="eyebrow">Selección de asientos</span>
              <h3 id="activePassengerLabel">Pasajero 1</h3>
              <div class="vehicle-front">Frente de la unidad</div>
              <div class="seat-map">${seatButtons()}</div>
              <div class="seat-legend">
                <span><i class="seat-dot"></i>Libre</span>
                <span><i class="seat-dot selected"></i>Seleccionado</span>
                <span><i class="seat-dot occupied"></i>Ocupado</span>
              </div>
            </aside>
          </form>
        </div>
      </section>`;

    function refreshSeatView() {
      document.querySelectorAll("[data-seat]").forEach((button) => {
        const selectedBy = [...selectedSeats.entries()].find(([, seat]) => seat === button.dataset.seat)?.[0];
        button.classList.toggle("selected", selectedBy !== undefined);
        if (!occupied.has(button.dataset.seat)) {
          button.disabled = selectedBy !== undefined && selectedBy !== activePassenger;
        }
      });
      for (let index = 0; index < reservation.people; index += 1) {
        const badge = document.getElementById(`seatBadge${index}`);
        badge.textContent = selectedSeats.get(index) || "Sin asiento";
        document.querySelector(`[data-passenger-panel="${index}"]`)?.classList.toggle("active", index === activePassenger);
      }
      document.getElementById("activePassengerLabel").textContent = `Pasajero ${activePassenger + 1}`;
    }

    document.querySelectorAll("[data-select-passenger]").forEach((button) => {
      button.addEventListener("click", () => {
        activePassenger = Number(button.dataset.selectPassenger);
        refreshSeatView();
      });
    });

    document.querySelectorAll("[data-seat]").forEach((button) => {
      button.addEventListener("click", () => {
        const seat = button.dataset.seat;
        const alreadyAssigned = [...selectedSeats.entries()].find(([, value]) => value === seat);
        if (alreadyAssigned && alreadyAssigned[0] !== activePassenger) return;
        selectedSeats.set(activePassenger, seat);
        if (activePassenger < reservation.people - 1) activePassenger += 1;
        refreshSeatView();
      });
    });

    document.getElementById("checkInForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (selectedSeats.size !== reservation.people) {
        toast("Faltan asientos", "Asigna un asiento a cada pasajero.", "error");
        return;
      }
      const passengers = Array.from({ length: reservation.people }, (_, index) => ({
        name: document.getElementById(`passengerName${index}`).value,
        documentType: document.getElementById(`documentType${index}`).value,
        documentNumber: document.getElementById(`documentNumber${index}`).value,
        seat: selectedSeats.get(index)
      }));
      const button = event.currentTarget.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "Generando pases…";
      try {
        await api("/api/check-ins", {
          method: "POST",
          body: JSON.stringify({
            reservationId,
            emergencyPhone: document.getElementById("emergencyPhone").value,
            passengers
          })
        });
        toast("Check-in completado", "Tus pases de abordar están listos.", "success");
        navigate(`/boarding-pass/${reservationId}`);
      } catch (error) {
        toast("No se pudo completar el check-in", error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = "Confirmar check-in y generar pases";
      }
    });

    refreshSeatView();
  }

  async function renderBoardingPass(reservationId) {
    if (!requireLogin(`#/boarding-pass/${reservationId}`)) return;
    const { reservations } = await api("/api/reservations/mine");
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation?.checkIn) {
      toast("Pase no disponible", "Primero completa el check-in.", "error");
      navigate(`/check-in/${reservationId}`);
      return;
    }
    const destination = reservation.destination;
    const checkIn = reservation.checkIn;
    const destinationCode = String(destination.name || "PER").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();

    app.innerHTML = `
      ${pageHero("Pases de abordar", "Documentos digitales generados para la demostración del flujo completo.", "Pase")}
      <section class="section">
        <div class="container">
          <div class="booking-progress">
            <span class="done">1. Viaje</span>
            <span class="done">2. Pago</span>
            <span class="done">3. Check-in</span>
            <span class="active">4. Pase de abordar</span>
          </div>
          <div class="ticket-actions">
            <a class="btn btn-outline" href="#/account">Volver a mis viajes</a>
            <button class="btn btn-primary" id="printPassButton" type="button">Imprimir / guardar PDF</button>
          </div>
          <div class="notice" style="margin-bottom:22px">Pase académico de demostración. Presenta también tu documento de identidad al embarcar.</div>
          <div class="boarding-pass-list">
            ${checkIn.passengers.map((passenger, index) => `
              <article class="boarding-pass">
                <div class="boarding-main">
                  <div class="boarding-brand">
                    <div class="brand"><span class="brand-mark">☀</span><span><strong>Rutas del Sol</strong><small>${escapeHtml(checkIn.operator)}</small></span></div>
                    <span class="badge">Pase ${index + 1} de ${checkIn.passengers.length}</span>
                  </div>
                  <div class="boarding-route">
                    <div><small>Origen</small><div class="route-city">LIM</div><span>Lima</span></div>
                    <div class="route-line">──── ${checkIn.transportMode.includes("Vuelo") ? "✈" : "🚌"} ────</div>
                    <div><small>Destino</small><div class="route-city">${escapeHtml(destinationCode)}</div><span>${escapeHtml(destination.name)}</span></div>
                  </div>
                  <div class="boarding-details">
                    <div><small>Pasajero</small><strong>${escapeHtml(passenger.name)}</strong></div>
                    <div><small>Fecha</small><strong>${formatDate(checkIn.travelDate)}</strong></div>
                    <div><small>Hora</small><strong>${escapeHtml(checkIn.departureTime)}</strong></div>
                    <div><small>Documento</small><strong>${escapeHtml(passenger.documentType)} ${escapeHtml(passenger.documentNumber)}</strong></div>
                    <div><small>Embarque</small><strong>${escapeHtml(checkIn.boardingPoint)}</strong></div>
                    <div><small>Equipaje</small><strong>${escapeHtml(checkIn.baggage)}</strong></div>
                    <div><small>Reserva</small><strong>${escapeHtml(reservation.code)}</strong></div>
                    <div><small>Check-in</small><strong>${escapeHtml(checkIn.code)}</strong></div>
                  </div>
                  <div class="barcode" aria-hidden="true"></div>
                </div>
                <aside class="boarding-stub">
                  <small>Asiento</small>
                  <div class="boarding-seat">${escapeHtml(passenger.seat)}</div>
                  <div class="fake-qr" aria-hidden="true"></div>
                  <small>Código de embarque</small>
                  <strong>${escapeHtml(passenger.boardingCode)}</strong>
                  <p class="small muted" style="margin-top:12px">Listo para embarcar</p>
                </aside>
              </article>`).join("")}
          </div>
        </div>
      </section>`;

    document.getElementById("printPassButton").addEventListener("click", () => window.print());
  }

  async function renderClubSol() {
    const { campaigns } = await api("/api/campaigns");
    let loyalty = null;
    if (state.user) {
      try {
        loyalty = (await api("/api/loyalty/me")).loyalty;
        state.user.loyaltyPoints = loyalty.points;
        state.user.loyaltyTier = loyalty.tier;
        updateAuthNav();
      } catch {
        loyalty = null;
      }
    }

    const progress = loyalty
      ? Math.min(100, (loyalty.lifetimePoints / Math.max(1, loyalty.nextThreshold)) * 100)
      : 0;

    app.innerHTML = `
      ${pageHero("Club Sol", "Viaja, acumula puntos, sube de nivel y convierte tus beneficios en nuevas experiencias.", "Club Sol")}
      <section class="section">
        <div class="container">
          ${loyalty ? `
            <div class="loyalty-hero">
              <div>
                <span class="eyebrow" style="color:#a8ddff">Tu saldo</span>
                <h1>Hola, ${escapeHtml(state.user.name.split(" ")[0])}.</h1>
                <span class="loyalty-points">${Number(loyalty.points).toLocaleString("es-PE")}</span>
                <p>Puntos Sol disponibles para canjear.</p>
              </div>
              <div class="loyalty-tier-card">
                <small>Nivel actual</small>
                <h2>${escapeHtml(loyalty.tier)}</h2>
                <div class="loyalty-progress"><span style="width:${progress}%"></span></div>
                <p class="small">${loyalty.pointsToNextTier > 0 ? `${Number(loyalty.pointsToNextTier).toLocaleString("es-PE")} puntos para avanzar` : "Has alcanzado el nivel máximo"}</p>
              </div>
            </div>

            <div class="section-header" style="margin-top:42px">
              <div><span class="eyebrow">Canje instantáneo</span><h2>Convierte puntos en descuentos</h2><p>Los vales generados aparecen en tu cuenta y se aplican durante la compra.</p></div>
            </div>
            <div class="reward-grid">
              <article class="reward-card">
                <span class="badge">Vale de viaje</span>
                <strong>S/25 de descuento</strong>
                <div class="reward-cost">500 pts</div>
                <button class="btn btn-primary btn-block" type="button" data-redeem="voucher25" ${loyalty.points < 500 ? "disabled" : ""}>Canjear</button>
              </article>
              <article class="reward-card">
                <span class="badge">Mejor valor</span>
                <strong>S/60 de descuento</strong>
                <div class="reward-cost">1,000 pts</div>
                <button class="btn btn-primary btn-block" type="button" data-redeem="voucher60" ${loyalty.points < 1000 ? "disabled" : ""}>Canjear</button>
              </article>
            </div>

            ${loyalty.rewards.length ? `
              <article class="content-card" style="margin-top:24px">
                <span class="eyebrow">Mis vales</span>
                <h2>Códigos disponibles</h2>
                <div class="transaction-list">
                  ${loyalty.rewards.map((reward) => `
                    <div class="transaction-item">
                      <span class="transaction-icon">🎟</span>
                      <div><strong>${escapeHtml(reward.title)}</strong><div class="small muted">${escapeHtml(reward.code)} · ${escapeHtml(reward.status)}</div></div>
                      ${reward.status === "available" ? `<button class="btn btn-outline btn-sm" type="button" data-copy-reward="${escapeHtml(reward.code)}">Usar</button>` : `<span class="status">${escapeHtml(reward.status)}</span>`}
                    </div>`).join("")}
                </div>
              </article>` : ""}

            <article class="content-card" style="margin-top:24px">
              <span class="eyebrow">Actividad</span>
              <h2>Movimientos de puntos</h2>
              <div class="transaction-list">
                ${loyalty.transactions.length ? loyalty.transactions.map((transaction) => `
                  <div class="transaction-item">
                    <span class="transaction-icon">${transaction.type === "earn" ? "☀" : "🎁"}</span>
                    <div><strong>${escapeHtml(transaction.description)}</strong><div class="small muted">${formatDate(transaction.createdAt)}</div></div>
                    <span class="transaction-points ${transaction.points >= 0 ? "positive" : "negative"}">${transaction.points >= 0 ? "+" : ""}${Number(transaction.points).toLocaleString("es-PE")} pts</span>
                  </div>`).join("") : `<p class="muted">Aún no hay movimientos.</p>`}
              </div>
            </article>` : `
            <div class="loyalty-hero">
              <div>
                <span class="eyebrow" style="color:#a8ddff">Programa de beneficios</span>
                <h1>Cada viaje te acerca al siguiente.</h1>
                <p>Recibe 250 puntos al crear tu cuenta y acumula puntos con cada pago confirmado.</p>
                <a class="btn btn-sun" href="#/register">Crear cuenta gratis</a>
              </div>
              <div class="loyalty-tier-card">
                <small>Niveles</small>
                <h2>Explorador → Embajador</h2>
                <p class="small">Sube de nivel con tus viajes y desbloquea mejores beneficios.</p>
              </div>
            </div>`}

          <div class="section-header" style="margin-top:52px">
            <div><span class="eyebrow">Beneficios activos</span><h2>Campañas que multiplican tu saldo</h2><p>Usa el código durante la compra para obtener descuento y más puntos.</p></div>
            <a class="text-link" href="#/promotions">Ver todas →</a>
          </div>
          <div class="campaign-grid">
            ${campaigns.slice(0, 3).map((campaign) => `
              <article class="campaign-card">
                <span class="campaign-badge">${escapeHtml(campaign.badge || "Campaña")}</span>
                <h3>${escapeHtml(campaign.title)}</h3>
                <p>${escapeHtml(campaign.description)}</p>
                <div class="campaign-value">x${Number(campaign.pointsMultiplier || 1)}</div>
                <div class="campaign-code-row">
                  <span class="campaign-code">${escapeHtml(campaign.code)}</span>
                  <button class="btn btn-primary btn-sm" type="button" data-copy-code="${escapeHtml(campaign.code)}">Usar</button>
                </div>
              </article>`).join("")}
          </div>
        </div>
      </section>`;

    document.querySelectorAll("[data-redeem]").forEach((button) => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          const { reward } = await api("/api/loyalty/redeem", {
            method: "POST",
            body: JSON.stringify({ rewardType: button.dataset.redeem })
          });
          sessionStorage.setItem("rds_discount_code", reward.code);
          toast("Vale generado", `${reward.code} está listo para tu próxima compra.`, "success");
          renderClubSol();
        } catch (error) {
          toast("No se pudo canjear", error.message, "error");
          button.disabled = false;
        }
      });
    });
    document.querySelectorAll("[data-copy-reward], [data-copy-code]").forEach((button) => {
      button.addEventListener("click", async () => {
        const code = button.dataset.copyReward || button.dataset.copyCode;
        sessionStorage.setItem("rds_discount_code", code);
        try {
          await navigator.clipboard.writeText(code);
        } catch {
          // Clipboard access is optional in local environments.
        }
        toast("Código seleccionado", `${code} se aplicará al reservar.`, "success");
        navigate("/destinations");
      });
    });
  }

  async function renderPayment(reservationId) {
    if (!requireLogin(`#/payment/${reservationId}`)) return;
    const { reservations } = await api("/api/reservations/mine");
    const reservation = reservations.find((item) => item.id === reservationId);
    if (!reservation) throw new Error("La reserva no existe o no pertenece a tu cuenta.");
    if (reservation.payment && reservation.payment.status !== "rejected") {
      toast("Pago ya registrado", "Esta reserva ya cuenta con un pago.", "error");
      navigate("/account");
      return;
    }

    state.paymentMethod = "card";
    app.innerHTML = `
      ${pageHero("Pago referencial", "Completa la demostración del flujo sin realizar un cobro bancario real.", "Pago")}
      <section class="section">
        <div class="container">
          <div class="booking-progress">
            <span class="done">1. Viaje</span>
            <span class="active">2. Pago</span>
            <span>3. Check-in</span>
            <span>4. Pase de abordar</span>
          </div>
          <div class="payment-layout">
          <div class="form-card">
            <span class="eyebrow">Selecciona un método</span>
            <h2>Registrar pago</h2>
            <div class="payment-methods" id="paymentMethods">
              <button class="payment-method active" data-method="card" type="button"><span>💳</span><span>Tarjeta demo</span></button>
              <button class="payment-method" data-method="yape" type="button"><span>📱</span><span>Yape</span></button>
              <button class="payment-method" data-method="bank" type="button"><span>🏦</span><span>Transferencia</span></button>
            </div>
            <form id="paymentForm">
              <div id="paymentFields"></div>
              <div class="notice warning">Demostración académica: no ingreses datos de una tarjeta real. El número se valida en el navegador y solo se envían los últimos cuatro dígitos.</div>
              <button class="btn btn-primary btn-block" type="submit">Registrar pago de ${money.format(reservation.total)}</button>
            </form>
          </div>

          <aside class="booking-summary">
            <span class="reservation-code">${escapeHtml(reservation.code)}</span>
            <h3>${escapeHtml(reservation.destination.name)}</h3>
            <div class="summary-list">
              <div class="summary-row"><span>Fecha</span><strong>${formatDate(reservation.travelDate)}</strong></div>
              <div class="summary-row"><span>Personas</span><strong>${reservation.people}</strong></div>
              <div class="summary-row"><span>Estado</span><strong>${statusLabels[reservation.status]}</strong></div>
              <div class="summary-row"><span>Campaña</span><strong>${escapeHtml(reservation.promoCode || "Sin código")}</strong></div>
              <div class="summary-row"><span>Puntos estimados</span><strong>${reservation.pointsEstimated || 0} ☀</strong></div>
              <div class="summary-row total"><span>Total</span><strong>${money.format(reservation.total)}</strong></div>
            </div>
            <p class="form-help">Tarjeta demo: aprobación inmediata y acumulación automática de puntos. Yape y transferencia: revisión del administrador.</p>
          </aside>
          </div>
        </div>
      </section>`;

    const paymentFields = document.getElementById("paymentFields");
    const paymentForm = document.getElementById("paymentForm");

    function renderPaymentFields() {
      if (state.paymentMethod === "card") {
        paymentFields.innerHTML = `
          <div class="form-grid">
            <div class="form-group full"><label for="cardName">Nombre del titular</label><input class="form-control" id="cardName" name="cardName" autocomplete="cc-name" required></div>
            <div class="form-group full"><label for="cardNumber">Número de tarjeta demo</label><input class="form-control" id="cardNumber" name="cardNumber" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242" required></div>
            <div class="form-group"><label for="cardExpiry">Vencimiento</label><input class="form-control" id="cardExpiry" name="cardExpiry" maxlength="5" placeholder="12/30" required></div>
            <div class="form-group"><label for="cardCvv">CVV demo</label><input class="form-control" id="cardCvv" name="cardCvv" inputmode="numeric" maxlength="4" placeholder="123" required></div>
          </div>`;
        const cardNumber = document.getElementById("cardNumber");
        cardNumber.addEventListener("input", () => {
          cardNumber.value = cardNumber.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
        });
      } else if (state.paymentMethod === "yape") {
        paymentFields.innerHTML = `
          <div class="qr-box"><img src="/assets/images/qr-yape.png" alt="Código QR de demostración para Yape"></div>
          <div class="form-grid">
            <div class="form-group"><label for="paymentReference">Código de operación</label><input class="form-control" id="paymentReference" name="reference" maxlength="80" required></div>
            <div class="form-group"><label for="paymentProof">Captura del comprobante</label><input class="form-control" id="paymentProof" name="proof" type="file" accept="image/png,image/jpeg,image/webp"></div>
          </div>`;
      } else {
        paymentFields.innerHTML = `
          <div class="notice">Cuenta demo: Banco de la Nación · 000-123456789 · Rutas del Sol Perú S.A.C.</div>
          <div class="form-grid">
            <div class="form-group"><label for="paymentReference">Número de operación</label><input class="form-control" id="paymentReference" name="reference" maxlength="80" required></div>
            <div class="form-group"><label for="paymentProof">Comprobante</label><input class="form-control" id="paymentProof" name="proof" type="file" accept="image/png,image/jpeg,image/webp"></div>
          </div>`;
      }
    }

    document.querySelectorAll("[data-method]").forEach((button) => {
      button.addEventListener("click", () => {
        state.paymentMethod = button.dataset.method;
        document.querySelectorAll("[data-method]").forEach((item) => item.classList.toggle("active", item === button));
        renderPaymentFields();
      });
    });

    paymentForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(paymentForm);
      let payload = {
        reservationId,
        method: state.paymentMethod,
        reference: formData.get("reference") || "",
        cardLast4: "",
        proofName: "",
        proofData: "",
      };

      if (state.paymentMethod === "card") {
        const number = String(formData.get("cardNumber") || "").replace(/\D/g, "");
        if (!luhn(number) || number.length < 13) {
          toast("Tarjeta demo inválida", "Usa un número de prueba válido, por ejemplo 4242 4242 4242 4242.", "error");
          return;
        }
        payload.cardLast4 = number.slice(-4);
        payload.reference = `CARD-${payload.cardLast4}`;
      } else {
        const file = formData.get("proof");
        if (file && file.size) {
          if (file.size > 500_000) {
            toast("Archivo demasiado grande", "El comprobante debe pesar menos de 500 KB.", "error");
            return;
          }
          payload.proofName = file.name;
          payload.proofData = await readFileAsDataUrl(file);
        }
      }

      const button = paymentForm.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "Registrando pago…";
      try {
        const result = await api("/api/payments", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast(
          "Pago registrado",
          result.payment.status === "approved"
            ? `Reserva confirmada. Ganaste ${result.pointsEarned || reservation.pointsEstimated || 0} Puntos Sol.`
            : "El comprobante quedó pendiente de revisión.",
          "success"
        );
        navigate("/account");
      } catch (error) {
        toast("No se pudo registrar", error.message, "error");
      } finally {
        button.disabled = false;
        button.textContent = `Registrar pago de ${money.format(reservation.total)}`;
      }
    });

    renderPaymentFields();
  }

  function luhn(value) {
    let sum = 0;
    let doubleDigit = false;
    for (let index = value.length - 1; index >= 0; index -= 1) {
      let digit = Number(value[index]);
      if (doubleDigit) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
      doubleDigit = !doubleDigit;
    }
    return value.length > 0 && sum % 10 === 0;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
      reader.readAsDataURL(file);
    });
  }

  function renderContact() {
    app.innerHTML = `
      ${pageHero("Estamos para ayudarte", "Envíanos tu consulta y el equipo podrá gestionarla desde el panel administrativo.", "Contacto")}
      <section class="section">
        <div class="container contact-layout">
          <div>
            <span class="eyebrow">Canales de atención</span>
            <h2>Conversemos sobre tu próximo viaje.</h2>
            <p class="muted">Resolvemos dudas sobre destinos, fechas, grupos, pagos referenciales y condiciones de viaje.</p>
            <div class="contact-cards">
              <div class="contact-card"><strong>Teléfono y WhatsApp</strong><span class="muted">+51 999 888 777</span></div>
              <div class="contact-card"><strong>Correo</strong><span class="muted">contacto@rutasdelsol.pe</span></div>
              <div class="contact-card"><strong>Horario</strong><span class="muted">Lunes a sábado, 8:00–20:00</span></div>
            </div>
            <div class="map-placeholder"><div><strong>Oficina Lima</strong><br><span>Av. Javier Prado 2450</span></div></div>
          </div>

          <form class="form-card" id="contactForm">
            <span class="eyebrow">Formulario digital</span>
            <h2>Envía tu mensaje</h2>
            <div class="form-grid">
              <div class="form-group"><label for="contactName">Nombre</label><input class="form-control" id="contactName" name="name" value="${escapeHtml(state.user?.name || "")}" required></div>
              <div class="form-group"><label for="contactEmail">Correo</label><input class="form-control" id="contactEmail" name="email" type="email" value="${escapeHtml(state.user?.email || "")}" required></div>
              <div class="form-group"><label for="contactPhone">Teléfono</label><input class="form-control" id="contactPhone" name="phone" value="${escapeHtml(state.user?.phone || "")}"></div>
              <div class="form-group"><label for="contactSubject">Asunto</label><select class="form-select" id="contactSubject" name="subject"><option>Información de destinos</option><option>Estado de reserva</option><option>Pago y comprobante</option><option>Reclamo o incidencia</option><option>Otro</option></select></div>
              <div class="form-group full"><label for="contactMessage">Mensaje</label><textarea id="contactMessage" name="message" minlength="10" required></textarea></div>
            </div>
            <button class="btn btn-primary btn-block" type="submit">Enviar consulta</button>
          </form>
        </div>
      </section>`;

    document.getElementById("contactForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form).entries());
        await api("/api/contact", { method: "POST", body: JSON.stringify(data) });
        form.reset();
        toast("Mensaje enviado", "Tu consulta quedó registrada para atención.", "success");
      } catch (error) {
        toast("No se pudo enviar", error.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  function renderAbout() {
    app.innerHTML = `
      ${pageHero("Viajar con propósito", "Somos una agencia enfocada en experiencias seguras, accesibles y organizadas dentro del Perú.", "Nosotros")}
      <section class="section">
        <div class="container about-grid">
          <div>
            <span class="eyebrow">Nuestra historia</span>
            <h2>Conectamos personas con la diversidad del Perú.</h2>
            <p class="muted">Rutas del Sol Perú S.A.C. organiza excursiones y paquetes turísticos desde Lima hacia distintas regiones del país. La plataforma nace para centralizar información, reservas, pagos referenciales y atención al cliente.</p>
            <p class="muted">El proyecto combina la experiencia turística con buenas prácticas de desarrollo: control de versiones, trabajo colaborativo, trazabilidad, pruebas, contenedores y despliegue.</p>
            <a class="btn btn-primary" href="#/destinations">Conocer destinos</a>
          </div>
          <img src="/assets/images/equipo.jpg" alt="Equipo de Rutas del Sol Perú" loading="lazy">
        </div>
      </section>
      <section class="section-tight">
        <div class="container">
          <div class="section-header centered"><span class="eyebrow">Principios</span><h2>Lo que guía cada experiencia</h2></div>
          <div class="value-grid">
            <div class="value-card"><div class="value-icon">🛡️</div><h3>Seguridad</h3><p class="muted">Procesos claros, información verificable y seguimiento de cada reserva.</p></div>
            <div class="value-card"><div class="value-icon">🤝</div><h3>Confianza</h3><p class="muted">Comunicación directa y trazabilidad del servicio antes y después del viaje.</p></div>
            <div class="value-card"><div class="value-icon">🌿</div><h3>Responsabilidad</h3><p class="muted">Turismo consciente y valoración de comunidades, cultura y naturaleza.</p></div>
          </div>
        </div>
      </section>`;
  }

  async function renderAdmin() {
    if (!requireLogin("#/admin")) return;
    if (state.user.role !== "admin") {
      toast("Acceso restringido", "Solo el rol administrador puede ingresar.", "error");
      navigate("/account");
      return;
    }

    app.innerHTML = `
      ${pageHero("Centro de operaciones", "Gestiona destinos, reservas, pagos, usuarios y consultas desde una vista centralizada.", "Administración")}
      <section class="section">
        <div class="container">
          <div class="dashboard-header">
            <div><span class="eyebrow">Panel administrativo</span><h1>Operación Rutas del Sol</h1></div>
            <button class="btn btn-primary" id="newDestinationButton" type="button">Nuevo destino</button>
          </div>
          <div class="admin-tabs" id="adminTabs">
            <button data-admin-tab="overview" class="${state.adminTab === "overview" ? "active" : ""}">Resumen</button>
            <button data-admin-tab="reservations" class="${state.adminTab === "reservations" ? "active" : ""}">Reservas</button>
            <button data-admin-tab="payments" class="${state.adminTab === "payments" ? "active" : ""}">Pagos</button>
            <button data-admin-tab="checkins" class="${state.adminTab === "checkins" ? "active" : ""}">Check-ins</button>
            <button data-admin-tab="campaigns" class="${state.adminTab === "campaigns" ? "active" : ""}">Campañas</button>
            <button data-admin-tab="destinations" class="${state.adminTab === "destinations" ? "active" : ""}">Destinos</button>
            <button data-admin-tab="messages" class="${state.adminTab === "messages" ? "active" : ""}">Mensajes</button>
            <button data-admin-tab="users" class="${state.adminTab === "users" ? "active" : ""}">Usuarios</button>
          </div>
          <div id="adminContent"><div class="loading-page"><div class="spinner"></div><p>Cargando módulo…</p></div></div>
        </div>
      </section>`;

    document.querySelectorAll("[data-admin-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        state.adminTab = button.dataset.adminTab;
        document.querySelectorAll("[data-admin-tab]").forEach((item) => item.classList.toggle("active", item === button));
        loadAdminTab();
      });
    });

    document.getElementById("newDestinationButton").addEventListener("click", () => openDestinationEditor());
    await loadAdminTab();
  }

  async function loadAdminTab() {
    const container = document.getElementById("adminContent");
    if (!container) return;
    container.innerHTML = `<div class="loading-page"><div class="spinner"></div><p>Cargando módulo…</p></div>`;
    try {
      if (state.adminTab === "overview") await renderAdminOverview(container);
      else if (state.adminTab === "reservations") await renderAdminReservations(container);
      else if (state.adminTab === "payments") await renderAdminPayments(container);
      else if (state.adminTab === "checkins") await renderAdminCheckIns(container);
      else if (state.adminTab === "campaigns") await renderAdminCampaigns(container);
      else if (state.adminTab === "destinations") await renderAdminDestinations(container);
      else if (state.adminTab === "messages") await renderAdminMessages(container);
      else if (state.adminTab === "users") await renderAdminUsers(container);
    } catch (error) {
      container.innerHTML = emptyState("⚠️", "No se pudo cargar el módulo", error.message);
    }
  }

  async function renderAdminOverview(container) {
    const { summary } = await api("/api/admin/summary");
    const max = Math.max(1, ...summary.topDestinations.map((item) => item.count));
    container.innerHTML = `
      <div class="admin-kpis">
        <div class="kpi-card"><span>Ingresos aprobados</span><strong>${money.format(summary.revenue)}</strong></div>
        <div class="kpi-card"><span>Reservas</span><strong>${summary.reservations}</strong></div>
        <div class="kpi-card"><span>Pagos pendientes</span><strong>${summary.pendingPayments}</strong></div>
        <div class="kpi-card"><span>Check-ins</span><strong>${summary.checkedIn || 0}</strong></div>
        <div class="kpi-card"><span>Campañas activas</span><strong>${summary.activeCampaigns || 0}</strong></div>
        <div class="kpi-card"><span>Puntos emitidos</span><strong>${Number(summary.pointsIssued || 0).toLocaleString("es-PE")}</strong></div>
        <div class="kpi-card"><span>Mensajes nuevos</span><strong>${summary.unreadMessages}</strong></div>
      </div>
      <div class="admin-grid">
        <div class="chart-card">
          <h3>Destinos más reservados</h3>
          <p class="muted small">Datos generados a partir de las reservas registradas.</p>
          <div class="bar-chart">
            ${summary.topDestinations.length ? summary.topDestinations.map((item) => `
              <div class="bar-row"><span class="bar-label">${escapeHtml(item.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(8, (item.count / max) * 100)}%"></div></div><strong>${item.count}</strong></div>`).join("") : `<p class="muted">Aún no hay reservas.</p>`}
          </div>
        </div>
        <div class="chart-card">
          <h3>Estados de reserva</h3>
          <div class="bar-chart">
            ${Object.entries(summary.statusCounts).map(([status, count]) => `
              <div class="bar-row"><span class="bar-label">${escapeHtml(statusLabels[status] || status)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(8, (count / Math.max(1, summary.reservations)) * 100)}%"></div></div><strong>${count}</strong></div>`).join("")}
          </div>
        </div>
      </div>`;
  }

  async function renderAdminReservations(container) {
    const { reservations } = await api("/api/admin/reservations");
    container.innerHTML = `
      <div class="table-card">
        <div class="section-header"><div><h2>Reservas</h2><p>${reservations.length} registros encontrados.</p></div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Código</th><th>Cliente</th><th>Destino</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Acción</th></tr></thead>
            <tbody>${reservations.map((item) => `
              <tr>
                <td><strong>${escapeHtml(item.code)}</strong></td>
                <td>${escapeHtml(item.user.name || "—")}<br><span class="muted small">${escapeHtml(item.user.email || "")}</span></td>
                <td>${escapeHtml(item.destination?.name || "—")}</td>
                <td>${formatDate(item.travelDate)}</td>
                <td>${money.format(item.total)}</td>
                <td><span class="status status-${escapeHtml(item.status)}">${escapeHtml(statusLabels[item.status] || item.status)}</span></td>
                <td><select class="form-select" data-reservation-status="${escapeHtml(item.id)}">
                  ${["awaiting_payment", "payment_review", "confirmed", "checked_in", "completed", "cancelled"].map((status) => `<option value="${status}" ${status === item.status ? "selected" : ""}>${statusLabels[status]}</option>`).join("")}
                </select></td>
              </tr>`).join("")}</tbody>
          </table>
        </div>
      </div>`;

    document.querySelectorAll("[data-reservation-status]").forEach((select) => {
      select.addEventListener("change", async () => {
        try {
          await api(`/api/admin/reservations/${encodeURIComponent(select.dataset.reservationStatus)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: select.value }),
          });
          toast("Reserva actualizada", "El nuevo estado fue guardado.", "success");
        } catch (error) {
          toast("No se pudo actualizar", error.message, "error");
          loadAdminTab();
        }
      });
    });
  }

  async function renderAdminPayments(container) {
    const { payments } = await api("/api/admin/payments");
    container.innerHTML = `
      <div class="table-card">
        <div class="section-header"><div><h2>Pagos</h2><p>Validación de pagos referenciales y comprobantes.</p></div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Reserva</th><th>Cliente</th><th>Método</th><th>Monto</th><th>Estado</th><th>Comprobante</th><th>Acciones</th></tr></thead>
            <tbody>${payments.map((item) => `
              <tr>
                <td>${formatDate(item.createdAt)}</td>
                <td>${escapeHtml(item.reservation?.code || "—")}</td>
                <td>${escapeHtml(item.user.name || "—")}</td>
                <td>${escapeHtml(item.method.toUpperCase())}</td>
                <td>${money.format(item.amount)}</td>
                <td><span class="status status-${escapeHtml(item.status)}">${escapeHtml(statusLabels[item.status] || item.status)}</span></td>
                <td>${item.proofData ? `<button class="btn btn-outline btn-sm" data-proof="${escapeHtml(item.id)}">Ver imagen</button>` : escapeHtml(item.reference || "—")}</td>
                <td><div class="table-actions">
                  <button class="btn btn-success btn-sm" data-payment-action="approved" data-payment-id="${escapeHtml(item.id)}" ${item.status === "approved" ? "disabled" : ""}>Aprobar</button>
                  <button class="btn btn-danger btn-sm" data-payment-action="rejected" data-payment-id="${escapeHtml(item.id)}" ${item.status === "rejected" ? "disabled" : ""}>Rechazar</button>
                </div></td>
              </tr>`).join("")}</tbody>
          </table>
        </div>
      </div>`;

    const paymentMap = new Map(payments.map((item) => [item.id, item]));
    document.querySelectorAll("[data-proof]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = paymentMap.get(button.dataset.proof);
        openModal("Comprobante de pago", `<img src="${item.proofData}" alt="Comprobante enviado" style="width:100%;max-height:70vh;object-fit:contain"><p class="muted small">${escapeHtml(item.proofName)}</p>`);
      });
    });

    document.querySelectorAll("[data-payment-action]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await api(`/api/admin/payments/${encodeURIComponent(button.dataset.paymentId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: button.dataset.paymentAction }),
          });
          toast("Pago actualizado", "La reserva vinculada también fue actualizada.", "success");
          loadAdminTab();
        } catch (error) {
          toast("No se pudo actualizar", error.message, "error");
        }
      });
    });
  }

  async function renderAdminCheckIns(container) {
    const { checkIns } = await api("/api/admin/check-ins");
    container.innerHTML = `
      <div class="dashboard-header">
        <div><h2>Check-ins completados</h2><p class="muted">Pasajeros listos para embarcar y asientos asignados.</p></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Código</th><th>Cliente</th><th>Destino</th><th>Fecha</th><th>Pasajeros</th><th>Asientos</th><th>Estado</th></tr></thead>
          <tbody>
            ${checkIns.length ? checkIns.map((item) => `
              <tr>
                <td><strong>${escapeHtml(item.code)}</strong></td>
                <td>${escapeHtml(item.user.name || "—")}</td>
                <td>${escapeHtml(item.destination?.name || "—")}</td>
                <td>${formatDate(item.travelDate)} · ${escapeHtml(item.departureTime)}</td>
                <td>${item.passengers.length}</td>
                <td>${item.passengers.map((passenger) => escapeHtml(passenger.seat)).join(", ")}</td>
                <td><span class="status status-ready_to_board">${escapeHtml(statusLabels[item.status] || item.status)}</span></td>
              </tr>`).join("") : `<tr><td colspan="7">Aún no hay check-ins.</td></tr>`}
          </tbody>
        </table>
      </div>`;
  }

  async function renderAdminCampaigns(container) {
    const { campaigns } = await api("/api/admin/campaigns");
    container.innerHTML = `
      <div class="dashboard-header">
        <div><h2>Campañas y códigos</h2><p class="muted">Activa o pausa beneficios publicados en la web.</p></div>
      </div>
      <div class="campaign-grid">
        ${campaigns.map((campaign) => `
          <article class="campaign-card">
            <span class="campaign-badge">${campaign.active ? "Activa" : "Pausada"}</span>
            <h3>${escapeHtml(campaign.title)}</h3>
            <p>${escapeHtml(campaign.description)}</p>
            <div class="campaign-value">${campaign.discountPercent}%</div>
            <p class="small muted">Código ${escapeHtml(campaign.code)} · Puntos x${Number(campaign.pointsMultiplier || 1)}</p>
            <div class="campaign-destinations">${campaign.destinationNames.map((name) => `<span class="badge">${escapeHtml(name)}</span>`).join("")}</div>
            <button class="btn ${campaign.active ? "btn-danger" : "btn-primary"} btn-block" type="button" data-toggle-campaign="${escapeHtml(campaign.id)}" data-active="${campaign.active}">
              ${campaign.active ? "Pausar campaña" : "Activar campaña"}
            </button>
          </article>`).join("")}
      </div>`;

    container.querySelectorAll("[data-toggle-campaign]").forEach((button) => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await api(`/api/admin/campaigns/${encodeURIComponent(button.dataset.toggleCampaign)}`, {
            method: "PATCH",
            body: JSON.stringify({ active: button.dataset.active !== "true" })
          });
          toast("Campaña actualizada", "El cambio se publicó correctamente.", "success");
          renderAdminCampaigns(container);
        } catch (error) {
          toast("No se pudo actualizar", error.message, "error");
          button.disabled = false;
        }
      });
    });
  }

  async function renderAdminDestinations(container) {
    const { destinations } = await api("/api/destinations");
    state.destinations = destinations;
    container.innerHTML = `
      <div class="table-card">
        <div class="section-header"><div><h2>Destinos</h2><p>Catálogo activo publicado en el sitio.</p></div><button class="btn btn-primary btn-sm" id="addDestinationInline">Agregar destino</button></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Imagen</th><th>Destino</th><th>Región</th><th>Precio</th><th>Descuento</th><th>Valoración</th><th>Acciones</th></tr></thead>
            <tbody>${destinations.map((item) => `
              <tr>
                <td><img class="proof-thumbnail" src="${safeImage(item.image)}" alt=""></td>
                <td><strong>${escapeHtml(item.name)}</strong><br><span class="muted small">${escapeHtml(item.slug)}</span></td>
                <td>${escapeHtml(item.region)} / ${escapeHtml(item.category)}</td>
                <td>${money.format(item.price)}</td>
                <td>${item.discountPercent}%</td>
                <td>★ ${Number(item.rating).toFixed(1)}</td>
                <td><div class="table-actions">
                  <button class="btn btn-outline btn-sm" data-edit-destination="${escapeHtml(item.id)}">Editar</button>
                  <button class="btn btn-danger btn-sm" data-delete-destination="${escapeHtml(item.id)}">Archivar</button>
                </div></td>
              </tr>`).join("")}</tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("addDestinationInline").addEventListener("click", () => openDestinationEditor());
    document.querySelectorAll("[data-edit-destination]").forEach((button) => {
      button.addEventListener("click", () => openDestinationEditor(destinations.find((item) => item.id === button.dataset.editDestination)));
    });
    document.querySelectorAll("[data-delete-destination]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!window.confirm("¿Archivar este destino? Dejará de mostrarse en el catálogo.")) return;
        try {
          await api(`/api/admin/destinations/${encodeURIComponent(button.dataset.deleteDestination)}`, { method: "DELETE" });
          state.destinations = [];
          toast("Destino archivado", "Ya no aparece en el catálogo público.", "success");
          loadAdminTab();
        } catch (error) {
          toast("No se pudo archivar", error.message, "error");
        }
      });
    });
  }

  function openDestinationEditor(destination = null) {
    const value = destination || {
      name: "",
      slug: "",
      region: "Sur",
      category: "Cultura",
      image: "/assets/images/banner1.jpg",
      summary: "",
      description: "",
      price: 300,
      discountPercent: 0,
      durationDays: 3,
      durationNights: 2,
      rating: 4.5,
      capacity: 15,
      featured: false,
      highlights: [],
      itinerary: [],
    };

    openModal(destination ? "Editar destino" : "Nuevo destino", `
      <form id="destinationEditor">
        <div class="form-grid">
          <div class="form-group"><label>Nombre</label><input class="form-control" name="name" value="${escapeHtml(value.name)}" required></div>
          <div class="form-group"><label>Slug</label><input class="form-control" name="slug" value="${escapeHtml(value.slug)}" placeholder="se-genera-automaticamente"></div>
          <div class="form-group"><label>Región</label><input class="form-control" name="region" value="${escapeHtml(value.region)}" required></div>
          <div class="form-group"><label>Categoría</label><input class="form-control" name="category" value="${escapeHtml(value.category)}" required></div>
          <div class="form-group full"><label>Ruta de imagen</label><input class="form-control" name="image" value="${escapeHtml(value.image)}" required><span class="form-help">Ejemplo: /assets/images/cusco.jpg</span></div>
          <div class="form-group full"><label>Resumen</label><textarea name="summary" required>${escapeHtml(value.summary)}</textarea></div>
          <div class="form-group full"><label>Descripción</label><textarea name="description" required>${escapeHtml(value.description)}</textarea></div>
          <div class="form-group"><label>Precio base</label><input class="form-control" name="price" type="number" min="0" step="0.01" value="${value.price}" required></div>
          <div class="form-group"><label>Descuento (%)</label><input class="form-control" name="discountPercent" type="number" min="0" max="80" value="${value.discountPercent}" required></div>
          <div class="form-group"><label>Días</label><input class="form-control" name="durationDays" type="number" min="1" value="${value.durationDays}" required></div>
          <div class="form-group"><label>Noches</label><input class="form-control" name="durationNights" type="number" min="0" value="${value.durationNights}" required></div>
          <div class="form-group"><label>Valoración</label><input class="form-control" name="rating" type="number" min="0" max="5" step="0.1" value="${value.rating}" required></div>
          <div class="form-group"><label>Capacidad</label><input class="form-control" name="capacity" type="number" min="1" value="${value.capacity}" required></div>
          <div class="form-group full"><label>Destacados (uno por línea)</label><textarea name="highlights">${escapeHtml(value.highlights.join("\n"))}</textarea></div>
          <div class="form-group full"><label>Itinerario (un día por línea)</label><textarea name="itinerary">${escapeHtml(value.itinerary.join("\n"))}</textarea></div>
          <label class="checkbox-row full"><input name="featured" type="checkbox" ${value.featured ? "checked" : ""}> Mostrar como destino destacado</label>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${destination ? "Guardar cambios" : "Crear destino"}</button>
      </form>`);

    document.getElementById("destinationEditor").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form).entries());
      const payload = {
        ...data,
        price: Number(data.price),
        discountPercent: Number(data.discountPercent),
        durationDays: Number(data.durationDays),
        durationNights: Number(data.durationNights),
        rating: Number(data.rating),
        capacity: Number(data.capacity),
        featured: form.elements.featured.checked,
        highlights: data.highlights.split("\n").map((item) => item.trim()).filter(Boolean),
        itinerary: data.itinerary.split("\n").map((item) => item.trim()).filter(Boolean),
      };
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await api(destination ? `/api/admin/destinations/${encodeURIComponent(destination.id)}` : "/api/admin/destinations", {
          method: destination ? "PUT" : "POST",
          body: JSON.stringify(payload),
        });
        state.destinations = [];
        closeModal();
        toast("Destino guardado", "Los cambios ya están disponibles.", "success");
        if (document.getElementById("adminContent")) {
          state.adminTab = "destinations";
          document.querySelectorAll("[data-admin-tab]").forEach((item) => item.classList.toggle("active", item.dataset.adminTab === "destinations"));
          loadAdminTab();
        }
      } catch (error) {
        toast("No se pudo guardar", error.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  async function renderAdminMessages(container) {
    const { messages } = await api("/api/admin/messages");
    container.innerHTML = `
      <div class="table-card">
        <div class="section-header"><div><h2>Mensajes</h2><p>Consultas y solicitudes recibidas desde el sitio.</p></div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Remitente</th><th>Asunto</th><th>Mensaje</th><th>Estado</th><th>Acción</th></tr></thead>
            <tbody>${messages.map((item) => `
              <tr>
                <td>${formatDate(item.createdAt)}</td>
                <td><strong>${escapeHtml(item.name)}</strong><br><span class="muted small">${escapeHtml(item.email)}</span></td>
                <td>${escapeHtml(item.subject)}</td>
                <td><button class="btn btn-outline btn-sm" data-message-view="${escapeHtml(item.id)}">Leer</button></td>
                <td><span class="status status-${escapeHtml(item.status)}">${escapeHtml(statusLabels[item.status])}</span></td>
                <td><select class="form-select" data-message-status="${escapeHtml(item.id)}">
                  ${["new", "in_progress", "resolved"].map((status) => `<option value="${status}" ${status === item.status ? "selected" : ""}>${statusLabels[status]}</option>`).join("")}
                </select></td>
              </tr>`).join("")}</tbody>
          </table>
        </div>
      </div>`;

    const messageMap = new Map(messages.map((item) => [item.id, item]));
    document.querySelectorAll("[data-message-view]").forEach((button) => {
      button.addEventListener("click", () => {
        const message = messageMap.get(button.dataset.messageView);
        openModal(message.subject, `<p>${escapeHtml(message.message)}</p><hr><p class="muted small">${escapeHtml(message.name)} · ${escapeHtml(message.email)} · ${escapeHtml(message.phone || "Sin teléfono")}</p>`);
      });
    });

    document.querySelectorAll("[data-message-status]").forEach((select) => {
      select.addEventListener("change", async () => {
        try {
          await api(`/api/admin/messages/${encodeURIComponent(select.dataset.messageStatus)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: select.value }),
          });
          toast("Mensaje actualizado", "El estado fue guardado.", "success");
        } catch (error) {
          toast("No se pudo actualizar", error.message, "error");
        }
      });
    });
  }

  async function renderAdminUsers(container) {
    const { users } = await api("/api/admin/users");
    container.innerHTML = `
      <div class="table-card">
        <div class="section-header"><div><h2>Usuarios</h2><p>Cuentas activas de cliente y administración.</p></div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th>Registro</th><th>Estado</th></tr></thead>
            <tbody>${users.map((item) => `
              <tr><td><strong>${escapeHtml(item.name)}</strong></td><td>${escapeHtml(item.email)}</td><td>${escapeHtml(item.phone || "—")}</td><td>${escapeHtml(item.role)}</td><td>${formatDate(item.createdAt)}</td><td><span class="status status-${item.active ? "approved" : "rejected"}">${item.active ? "Activo" : "Inactivo"}</span></td></tr>`).join("")}</tbody>
          </table>
        </div>
      </div>`;
  }

  function renderNotFound() {
    app.innerHTML = `
      <section class="section">
        <div class="container">${emptyState("🗺️", "Página no encontrada", "La ruta solicitada no existe.", `<a class="btn btn-primary" href="#/">Volver al inicio</a>`)}</div>
      </section>`;
  }

  async function renderRoute() {
    mainNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "instant" });
    setLoading();
    updateActiveNav();

    const route = parseRoute();
    try {
      if (route.path === "/") await renderHome();
      else if (route.path === "/destinations") await renderDestinations(route);
      else if (route.path === "/promotions") await renderPromotions();
      else if (route.path === "/club-sol") await renderClubSol();
      else if (route.segments[0] === "destination" && route.segments[1]) await renderDestinationDetail(route.segments[1]);
      else if (route.segments[0] === "booking" && route.segments[1]) await renderBooking(route.segments[1]);
      else if (route.path === "/login") renderLogin();
      else if (route.path === "/register") renderRegister();
      else if (route.path === "/account") await renderAccount();
      else if (route.segments[0] === "trip" && route.segments[1]) await renderTripDetail(route.segments[1]);
      else if (route.segments[0] === "payment" && route.segments[1]) await renderPayment(route.segments[1]);
      else if (route.segments[0] === "check-in" && route.segments[1]) await renderCheckIn(route.segments[1]);
      else if (route.segments[0] === "boarding-pass" && route.segments[1]) await renderBoardingPass(route.segments[1]);
      else if (route.path === "/contact") renderContact();
      else if (route.path === "/about") renderAbout();
      else if (route.path === "/admin") await renderAdmin();
      else renderNotFound();
    } catch (error) {
      console.error("Route rendering failed:", error);
      app.innerHTML = `<section class="section"><div class="container">${emptyState("⚠️", "No se pudo cargar la página", error.message, `<a class="btn btn-primary" href="#/">Volver al inicio</a>`)}</div></section>`;
    }
    updateActiveNav();
    app.focus({ preventScroll: true });
  }

  async function restoreSession() {
    if (!state.token) return;
    try {
      const { user } = await api("/api/auth/me");
      state.user = user;
    } catch {
      state.token = "";
      localStorage.removeItem("rds_token");
    }
  }

  function initializeTheme() {
    const saved = localStorage.getItem("rds_theme");
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = saved || (preferredDark ? "dark" : "light");
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("rds_theme", next);
  }

  navToggle.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });

  mainNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      mainNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });

  themeToggle.addEventListener("click", toggleTheme);
  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (event) => {
    if (event.target === modalBackdrop) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modalBackdrop.classList.contains("hidden")) closeModal();
  });
  window.addEventListener("hashchange", renderRoute);

  async function init() {
    initializeTheme();
    document.getElementById("currentYear").textContent = String(new Date().getFullYear());
    await restoreSession();
    updateAuthNav();
    if (!window.location.hash) window.location.hash = "#/";
    else await renderRoute();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("Service worker registration failed:", error);
      });
    }
  }

  init();
})();

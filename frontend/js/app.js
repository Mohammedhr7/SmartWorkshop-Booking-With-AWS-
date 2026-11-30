/**
 * Contrôleur UI SmartWorkshop
 * Gère le menu mobile, l'affichage des ateliers, la validation et l'envoi du formulaire,
 * ainsi que l'écran de résultat sur les 4 pages.
 */
(function () {
  const RESULT_STORAGE_KEY = "smartworkshop_last_booking_result";

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(dateStr) {
    if (!dateStr) return "À confirmer";
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function initNavbar() {
    const toggle = document.querySelector(".nav-toggle");
    const navLinks = document.getElementById("main-nav");
    if (!toggle || !navLinks) return;

    toggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  function getSeatStatus(available) {
    if (available <= 0) return { label: "Sold Out", cls: "soldout" };
    if (available === 1) return { label: "Plus qu'1 place", cls: "low" };
    if (available <= 3) return { label: `Plus que ${available} places`, cls: "low" };
    return { label: `${available} places restantes`, cls: "available" };
  }

  function buildWorkshopCard(workshop, bookingHrefPrefix) {
    const status = getSeatStatus(workshop.availableSeats);
    const total = Math.max(workshop.totalSeats || 20, 1);
    const pct = Math.max(0, Math.min(100, Math.round((workshop.availableSeats / total) * 100)));
    const isSoldOut = workshop.availableSeats <= 0;
    const bookUrl = `${bookingHrefPrefix}booking.html?workshopId=${encodeURIComponent(workshop.id)}`;

    return `
      <article class="workshop-card">
        <div class="workshop-card-top">
          <span class="workshop-category">${escapeHtml(workshop.category)}</span>
          <span class="seats-badge ${status.cls}">${escapeHtml(status.label)}</span>
        </div>

        <div class="workshop-card-body">
          <h3 class="workshop-title">${escapeHtml(workshop.title)}</h3>
          <div class="workshop-meta">
            <span class="meta-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <path d="M16 2v4M8 2v4M3 10h18"/>
              </svg>
              ${escapeHtml(formatDate(workshop.date))}
            </span>
            <span class="meta-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              ${escapeHtml(workshop.time || "À confirmer")}
            </span>
          </div>

          <p class="workshop-desc">${escapeHtml(workshop.description)}</p>

          <div class="capacity-bar-wrap">
            <div class="capacity-text">
              <span>Places disponibles</span>
              <span>${workshop.availableSeats} / ${total}</span>
            </div>
            <div class="capacity-track">
              <div class="capacity-fill ${isSoldOut ? "soldout" : ""}" style="width: ${isSoldOut ? 100 : pct}%"></div>
            </div>
          </div>
        </div>

        <div class="workshop-card-footer">
          ${
            isSoldOut
              ? `<button type="button" class="btn btn-outline" disabled>Sold Out</button>`
              : `<a href="${bookUrl}" class="btn btn-primary">Réserver</a>`
          }
        </div>
      </article>
    `;
  }

  /* ------------------------------------------------------------------------
     Page 1 : Accueil
     ------------------------------------------------------------------------ */
  async function initHomePage() {
    const featuredContainer = document.getElementById("featured-workshops");
    if (!featuredContainer) return;

    const statWorkshops = document.getElementById("stat-workshops");
    const statSeats = document.getElementById("stat-seats");

    try {
      const workshops = await window.SmartWorkshopApi.getWorkshops();
      const totalSeatsAvailable = workshops.reduce((sum, w) => sum + Math.max(0, w.availableSeats), 0);

      if (statWorkshops) statWorkshops.textContent = String(workshops.length);
      if (statSeats) statSeats.textContent = String(totalSeatsAvailable);

      const preview = workshops.slice(0, 3);
      if (preview.length === 0) {
        featuredContainer.innerHTML = `<div class="empty-state">Aucun atelier programmé pour le moment. Revenez bientôt !</div>`;
        return;
      }

      featuredContainer.innerHTML = preview.map((w) => buildWorkshopCard(w, "pages/")).join("");
    } catch (err) {
      featuredContainer.innerHTML = `
        <div class="empty-state">
          Impossible de charger les ateliers pour le moment (${escapeHtml(err.message)}).
        </div>`;
    }
  }

  /* ------------------------------------------------------------------------
     Page 2 : Ateliers
     ------------------------------------------------------------------------ */
  async function initWorkshopsPage() {
    const listContainer = document.getElementById("workshops-list");
    if (!listContainer) return;

    const modeLabel = document.getElementById("api-mode-label");
    if (modeLabel) {
      modeLabel.textContent = window.SmartWorkshopApi.isLiveApi()
        ? "Connecté à AWS API Gateway"
        : "Mode démo (URL API non configurée)";
    }

    let allWorkshops = [];
    let currentFilter = "all";

    function renderFiltered() {
      const filtered = allWorkshops.filter((w) => {
        if (currentFilter === "available") return w.availableSeats > 0;
        if (currentFilter === "soldout") return w.availableSeats <= 0;
        return true;
      });

      if (filtered.length === 0) {
        listContainer.innerHTML = `<div class="empty-state">Aucun atelier ne correspond à ce filtre.</div>`;
        return;
      }

      listContainer.innerHTML = filtered.map((w) => buildWorkshopCard(w, "")).join("");
    }

    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        currentFilter = chip.getAttribute("data-filter") || "all";
        renderFiltered();
      });
    });

    try {
      allWorkshops = await window.SmartWorkshopApi.getWorkshops();
      renderFiltered();
    } catch (err) {
      listContainer.innerHTML = `
        <div class="empty-state">
          Erreur lors du chargement des ateliers : ${escapeHtml(err.message)}
        </div>`;
    }
  }

  /* ------------------------------------------------------------------------
     Page 3 : Réservation
     ------------------------------------------------------------------------ */
  async function initBookingPage() {
    const form = document.getElementById("booking-form");
    if (!form) return;

    const fullNameInput = document.getElementById("fullName");
    const emailInput = document.getElementById("email");
    const workshopSelect = document.getElementById("workshopId");
    const submitBtn = document.getElementById("submit-booking-btn");
    const apiErrorBox = document.getElementById("form-api-error");

    const summaryTitle = document.getElementById("summary-title");
    const summaryDatetime = document.getElementById("summary-datetime");
    const summarySeats = document.getElementById("summary-seats");
    const summaryDesc = document.getElementById("summary-desc");

    let workshops = [];

    function setFieldError(inputEl, errorId, show) {
      const errEl = document.getElementById(errorId);
      if (show) {
        inputEl.classList.add("is-invalid");
        if (errEl) errEl.classList.add("visible");
      } else {
        inputEl.classList.remove("is-invalid");
        if (errEl) errEl.classList.remove("visible");
      }
    }

    function updateSummary() {
      const selected = workshops.find((w) => w.id === workshopSelect.value);
      if (!selected) {
        summaryTitle.textContent = "Choisissez un atelier";
        summaryDatetime.textContent = "—";
        summarySeats.textContent = "—";
        summaryDesc.textContent =
          "Sélectionnez un atelier dans la liste pour consulter ses horaires et sa capacité en temps réel.";
        return;
      }

      summaryTitle.textContent = selected.title;
      summaryDatetime.textContent = `${formatDate(selected.date)} • ${selected.time}`;
      summarySeats.textContent =
        selected.availableSeats > 0
          ? `${selected.availableSeats} sur ${selected.totalSeats} places restantes`
          : "0 place restante (Sold Out)";
      summaryDesc.textContent = selected.description;
    }

    try {
      workshops = await window.SmartWorkshopApi.getWorkshops();
      const params = new URLSearchParams(window.location.search);
      const preselectedId = params.get("workshopId") || "";

      const optionsHtml = [
        `<option value="">-- Sélectionnez un atelier --</option>`,
        ...workshops.map((w) => {
          const seatInfo =
            w.availableSeats > 0
              ? `${w.availableSeats} ${w.availableSeats === 1 ? "place restante" : "places restantes"}`
              : "Sold Out";
          return `<option value="${escapeHtml(w.id)}">${escapeHtml(w.title)} (${seatInfo})</option>`;
        })
      ].join("");

      workshopSelect.innerHTML = optionsHtml;
      if (preselectedId && workshops.some((w) => w.id === preselectedId)) {
        workshopSelect.value = preselectedId;
      }
      updateSummary();
    } catch (err) {
      workshopSelect.innerHTML = `<option value="">Impossible de charger les ateliers</option>`;
      apiErrorBox.textContent = `Impossible de récupérer la liste des ateliers : ${err.message}`;
      apiErrorBox.classList.add("visible");
    }

    workshopSelect.addEventListener("change", () => {
      setFieldError(workshopSelect, "error-workshopId", false);
      updateSummary();
    });

    fullNameInput.addEventListener("input", () => {
      if (fullNameInput.value.trim().length >= 2) {
        setFieldError(fullNameInput, "error-fullName", false);
      }
    });

    emailInput.addEventListener("input", () => {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
        setFieldError(emailInput, "error-email", false);
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      apiErrorBox.classList.remove("visible");

      const fullName = fullNameInput.value.trim();
      const email = emailInput.value.trim();
      const workshopId = workshopSelect.value;

      const validName = fullName.length >= 2;
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const validWorkshop = workshopId !== "";

      setFieldError(fullNameInput, "error-fullName", !validName);
      setFieldError(emailInput, "error-email", !validEmail);
      setFieldError(workshopSelect, "error-workshopId", !validWorkshop);

      if (!validName || !validEmail || !validWorkshop) {
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Validation auprès d'AWS...";

      try {
        const result = await window.SmartWorkshopApi.createBooking({
          workshopId,
          fullName,
          email
        });

        const selected = workshops.find((w) => w.id === workshopId);
        const enrichedResult = {
          ...result,
          workshopTitle: result.workshopTitle || (selected ? selected.title : ""),
          workshopDate: result.workshopDate || (selected ? selected.date : ""),
          workshopTime: result.workshopTime || (selected ? selected.time : "")
        };

        try {
          sessionStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify(enrichedResult));
        } catch (_) {
          // Ignorer les erreurs de stockage
        }

        const qs = new URLSearchParams({
          status: enrichedResult.status,
          workshopId: enrichedResult.workshopId || ""
        });
        window.location.href = `result.html?${qs.toString()}`;
      } catch (err) {
        apiErrorBox.textContent = err.message || "Impossible de finaliser la réservation. Veuillez réessayer.";
        apiErrorBox.classList.add("visible");
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirmer la réservation";
      }
    });
  }

  /* ------------------------------------------------------------------------
     Page 4 : Résultat
     ------------------------------------------------------------------------ */
  function initResultPage() {
    const container = document.getElementById("result-container");
    if (!container) return;

    let result = null;
    try {
      const raw = sessionStorage.getItem(RESULT_STORAGE_KEY);
      if (raw) result = JSON.parse(raw);
    } catch (_) {
      result = null;
    }

    const params = new URLSearchParams(window.location.search);
    const statusParam = (params.get("status") || "").toUpperCase();

    if (!result && !statusParam) {
      container.innerHTML = `
        <h2 class="result-title" style="color: var(--navy);">Aucune réservation trouvée</h2>
        <p class="result-message">
          Vous avez accédé directement à cette page. Veuillez d'abord choisir un atelier et valider le formulaire de réservation.
        </p>
        <div class="result-actions">
          <a href="workshops.html" class="btn btn-primary">Explorer les ateliers</a>
          <a href="../index.html" class="btn btn-outline">Retour à l'accueil</a>
        </div>
      `;
      return;
    }

    const status = (result?.status || statusParam || "SOLD_OUT").toUpperCase();
    const isConfirmed = status === "CONFIRMED";

    container.classList.remove("confirmed", "soldout");
    container.classList.add(isConfirmed ? "confirmed" : "soldout");

    if (isConfirmed) {
      container.innerHTML = `
        <div class="result-icon" aria-hidden="true">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <h2 class="result-title">Réservation confirmée !</h2>
        <p class="result-message">
          Votre place a été réservée avec succès dans DynamoDB. Conservez votre référence ci-dessous pour le jour de l'atelier.
        </p>

        ${
          result
            ? `
          <div class="ticket-box">
            <div class="ticket-row">
              <span class="ticket-label">Référence</span>
              <span class="ticket-value">${escapeHtml(result.bookingId || "CONFIRMÉE")}</span>
            </div>
            <div class="ticket-row">
              <span class="ticket-label">Participant</span>
              <span class="ticket-value">${escapeHtml(result.fullName)}</span>
            </div>
            <div class="ticket-row">
              <span class="ticket-label">E-mail</span>
              <span class="ticket-value">${escapeHtml(result.email)}</span>
            </div>
            <div class="ticket-row">
              <span class="ticket-label">Atelier</span>
              <span class="ticket-value">${escapeHtml(result.workshopTitle || result.workshopId)}</span>
            </div>
            <div class="ticket-row">
              <span class="ticket-label">Date et heure</span>
              <span class="ticket-value">${escapeHtml(formatDate(result.workshopDate))} ${result.workshopTime ? "• " + escapeHtml(result.workshopTime) : ""}</span>
            </div>
          </div>
        `
            : ""
        }

        <div class="result-actions">
          <a href="workshops.html" class="btn btn-primary">Explorer d'autres ateliers</a>
          <a href="../index.html" class="btn btn-outline">Retour à l'accueil</a>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="result-icon" aria-hidden="true">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </div>
        <h2 class="result-title">Désolé, cet atelier est complet (Sold Out) !</h2>
        <p class="result-message">
          Il ne reste plus de place pour ${escapeHtml(result?.workshopTitle || "cet atelier")}. Un autre participant a peut-être réservé la dernière place juste avant votre demande dans DynamoDB.
        </p>

        <div class="result-actions">
          <a href="workshops.html" class="btn btn-primary">Choisir un autre atelier</a>
          <a href="../index.html" class="btn btn-outline">Retour à l'accueil</a>
        </div>
      `;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initNavbar();
    initHomePage();
    initWorkshopsPage();
    initBookingPage();
    initResultPage();
  });
})();

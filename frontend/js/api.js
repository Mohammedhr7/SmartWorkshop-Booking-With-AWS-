/**
 * Client API SmartWorkshop
 * Communique avec Amazon API Gateway -> AWS Lambda -> Amazon DynamoDB.
 * Utilise un mode de simulation locale UNIQUEMENT lorsque API_BASE_URL est vide.
 */
(function (global) {
  const DEMO_STORAGE_KEY = "smartworkshop_demo_workshops_fr_v1";

  const DEFAULT_DEMO_WORKSHOPS = [
    {
      id: "ws-aws-serverless",
      title: "API Serverless avec AWS Lambda & DynamoDB",
      category: "Architecture Cloud",
      date: "2026-12-08",
      time: "14:00 – 16:30",
      description:
        "Concevez des API REST évolutives avec Amazon API Gateway, AWS Lambda et des écritures conditionnelles DynamoDB pour gérer la concurrence.",
      totalSeats: 20,
      availableSeats: 6
    },
    {
      id: "ws-docker-ecs",
      title: "Conteneurisation d'applications sur Amazon ECS",
      category: "DevOps & Conteneurs",
      date: "2026-12-11",
      time: "10:00 – 12:30",
      description:
        "Empaquetez vos applications avec Docker, publiez vos images sur Amazon ECR et déployez-les sur AWS Fargate.",
      totalSeats: 20,
      availableSeats: 1
    },
    {
      id: "ws-s3-cloudfront",
      title: "Hébergement statique & CDN avec S3 + CloudFront",
      category: "Frontend & Edge",
      date: "2026-12-15",
      time: "15:00 – 17:00",
      description:
        "Déployez un frontend HTML/CSS/JS rapide et sécurisé dans le monde entier avec Amazon S3, CloudFront et HTTPS.",
      totalSeats: 20,
      availableSeats: 14
    },
    {
      id: "ws-iam-security",
      title: "Atelier Sécurité AWS IAM & Moindre Privilège",
      category: "Sécurité Cloud",
      date: "2026-12-18",
      time: "09:30 – 12:00",
      description:
        "Définissez des rôles et politiques IAM précis pour sécuriser vos architectures serverless en production.",
      totalSeats: 20,
      availableSeats: 0
    }
  ];

  function getConfig() {
    return global.SMARTWORKSHOP_CONFIG || {
      API_BASE_URL: "",
      ENDPOINTS: { WORKSHOPS: "/workshops", BOOKINGS: "/bookings" },
      REQUEST_TIMEOUT_MS: 10000
    };
  }

  function isLiveApi() {
    return Boolean(getConfig().API_BASE_URL && getConfig().API_BASE_URL.trim() !== "");
  }

  function loadDemoWorkshops() {
    try {
      const raw = global.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (_) {
      // Ignorer les erreurs de stockage et utiliser les valeurs par défaut
    }
    saveDemoWorkshops(DEFAULT_DEMO_WORKSHOPS);
    return DEFAULT_DEMO_WORKSHOPS.map((w) => ({ ...w }));
  }

  function saveDemoWorkshops(workshops) {
    try {
      global.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(workshops));
    } catch (_) {
      // Ignorer les erreurs de stockage
    }
  }

  async function fetchWithTimeout(url, options) {
    const { REQUEST_TIMEOUT_MS } = getConfig();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS || 10000);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function normalizeWorkshop(item) {
    return {
      id: item.id || item.workshopId,
      title: item.title || item.name || "Atelier sans titre",
      category: item.category || "Atelier AWS",
      date: item.date || "",
      time: item.time || "",
      description: item.description || "",
      totalSeats: Number(item.totalSeats ?? item.capacity ?? 20),
      availableSeats: Number(item.availableSeats ?? item.remainingSeats ?? item.seats ?? 0)
    };
  }

  async function getWorkshops() {
    if (!isLiveApi()) {
      await new Promise((r) => setTimeout(r, 180));
      return loadDemoWorkshops().map(normalizeWorkshop);
    }

    const cfg = getConfig();
    const base = cfg.API_BASE_URL.replace(/\/+$/, "");
    const res = await fetchWithTimeout(`${base}${cfg.ENDPOINTS.WORKSHOPS}`, {
      method: "GET",
      headers: { Accept: "application/json" }
    });

    if (!res.ok) {
      throw new Error(`Impossible de récupérer les ateliers (HTTP ${res.status})`);
    }

    const data = await res.json();
    const list = Array.isArray(data) ? data : data.workshops || data.items || [];
    return list.map(normalizeWorkshop);
  }

  async function createBooking({ workshopId, fullName, email }) {
    if (!isLiveApi()) {
      await new Promise((r) => setTimeout(r, 320));
      const workshops = loadDemoWorkshops();
      const target = workshops.find((w) => w.id === workshopId);

      if (!target || target.availableSeats <= 0) {
        return {
          status: "SOLD_OUT",
          workshopId,
          workshopTitle: target ? target.title : "Atelier sélectionné",
          workshopDate: target ? target.date : "",
          workshopTime: target ? target.time : "",
          fullName,
          email,
          message: "Désolé, cet atelier est complet (Sold Out) !"
        };
      }

      target.availableSeats -= 1;
      saveDemoWorkshops(workshops);

      return {
        status: "CONFIRMED",
        bookingId: `SW-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        workshopId: target.id,
        workshopTitle: target.title,
        workshopDate: target.date,
        workshopTime: target.time,
        fullName,
        email,
        remainingSeats: target.availableSeats,
        message: "Réservation confirmée !"
      };
    }

    const cfg = getConfig();
    const base = cfg.API_BASE_URL.replace(/\/+$/, "");
    const res = await fetchWithTimeout(`${base}${cfg.ENDPOINTS.BOOKINGS}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        workshopId,
        fullName,
        name: fullName,
        email
      })
    });

    const payload = await res.json().catch(() => ({}));
    const rawStatus = String(payload.status || "").toUpperCase();

    if (res.status === 409 || rawStatus === "SOLD_OUT" || payload.soldOut === true) {
      return {
        status: "SOLD_OUT",
        workshopId,
        workshopTitle: payload.workshopTitle || payload.workshopName || "",
        workshopDate: payload.workshopDate || "",
        workshopTime: payload.workshopTime || "",
        fullName,
        email,
        message: payload.message || "Désolé, cet atelier est complet (Sold Out) !"
      };
    }

    if (!res.ok) {
      throw new Error(payload.message || `Échec de la réservation (HTTP ${res.status})`);
    }

    return {
      status: "CONFIRMED",
      bookingId: payload.bookingId || payload.reservationId || payload.id || "CONFIRMÉE",
      workshopId,
      workshopTitle: payload.workshopTitle || payload.workshopName || "",
      workshopDate: payload.workshopDate || "",
      workshopTime: payload.workshopTime || "",
      fullName,
      email,
      remainingSeats: payload.remainingSeats ?? payload.availableSeats,
      message: payload.message || "Réservation confirmée !"
    };
  }

  global.SmartWorkshopApi = {
    isLiveApi,
    getWorkshops,
    createBooking
  };
})(window);


const STORAGE_KEY = "transit-watch-stations";

const DEFAULT_STATIONS = [
  {
    id: "combs",
    name: "Combs-la-Ville – Quincy",
    type: "rer",
    network: "RER D"
  },
  {
    id: "gare-lyon",
    name: "Paris Gare de Lyon",
    type: "train",
    network: "SNCF / RER"
  },
  {
    id: "chatelet",
    name: "Châtelet–Les Halles",
    type: "rer",
    network: "RER A / B / D"
  }
];

let stations = JSON.parse(
  localStorage.getItem(STORAGE_KEY) || "null"
) || DEFAULT_STATIONS;

let departureCache = {};

const $ = id => document.getElementById(id);

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stations));
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// Ajouter une station sans code UIC
function addStation(event) {
  event.preventDefault();

  const name = $("station-name").value.trim();
  const type = $("station-type").value;

  if (!name) return;

  if (stations.some(s =>
    s.name.toLowerCase() === name.toLowerCase()
  )) {
    alert("Cette station existe déjà.");
    return;
  }

  stations.push({
    id: crypto.randomUUID(),
    name,
    type,
    network: type.toUpperCase()
  });

  save();
  $("station-form").reset();
  render();
  refreshAll();
}

// Supprimer une station
function removeStation(id) {
  stations = stations.filter(s => s.id !== id);
  delete departureCache[id];
  save();
  render();
}

// Compte à rebours
function formatCountdown(seconds) {
  if (seconds <= 0) return "À l'instant";

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours} h ${minutes % 60} min`;
  }

  return `${minutes} min`;
}

// Affichage des départs
function renderDepartures(station) {
  const result = departureCache[station.id];

  if (!result) {
    return `<p class="status">Recherche des horaires...</p>`;
  }

  if (result.error) {
    return `<p class="status">
      Données indisponibles pour cette station.
    </p>`;
  }

  if (!result.departures || !result.departures.length) {
    return `<p class="status">
      Aucun départ disponible actuellement.
    </p>`;
  }

  return result.departures.map(item => {
    const seconds = Math.floor(
      (new Date(item.time).getTime() - Date.now()) / 1000
    );

    return `
      <div class="departure">
        <div>
          <div class="destination">
            ${escapeHTML(item.destination)}
          </div>
          <div class="detail">
            ${escapeHTML(item.line || station.network)}
            · ${escapeHTML(item.timeLabel || "")}
          </div>
        </div>
        <div class="countdown">
          ${formatCountdown(seconds)}
        </div>
      </div>
    `;
  }).join("");
}

// Cartes des stations
function render() {
  $("station-count").textContent =
    `${stations.length} station${stations.length > 1 ? "s" : ""}`;

  if (!stations.length) {
    $("stations").innerHTML = `
      <div class="empty">
        <span>📍</span>
        <h3>Aucune station</h3>
        <p>Ajoute une station pour commencer.</p>
      </div>
    `;
    return;
  }

  $("stations").innerHTML = stations.map(station => `
    <article class="station-card">
      <div class="station-top">
        <div>
          <div class="station-title">
            📍 ${escapeHTML(station.name)}
          </div>
          <div class="station-subtitle">
            ${escapeHTML(station.network)}
          </div>
        </div>

        <button class="remove"
          data-remove="${escapeHTML(station.id)}">
          ✕
        </button>
      </div>

      <div class="departure-list">
        ${renderDepartures(station)}
      </div>
    </article>
  `).join("");

  document.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () =>
      removeStation(button.dataset.remove)
    );
  });
}

// Connecteurs de données
async function refreshStation(station) {
  // Les connecteurs seront activés lorsqu'une source
  // compatible sera configurée.
  departureCache[station.id] = {
    error: true
  };

  render();
}

async function refreshAll() {
  for (const station of stations) {
    await refreshStation(station);
  }

  $("last-update").textContent =
    "Dernière vérification : " +
    new Date().toLocaleTimeString("fr-FR");
}

// Horloge
function updateClock() {
  $("clock").textContent =
    new Date().toLocaleString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
}

// Initialisation
$("station-form").addEventListener("submit", addStation);

save();
render();
updateClock();

setInterval(updateClock, 1000);
setInterval(refreshAll, 60000);

refreshAll();

// Actualiser les comptes à rebours
setInterval(render, 1000);

// Actualiser au retour sur l'application
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshAll();
});

// Mode hors connexion
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(console.error);
  });
}


const stations = [
  {
    id: "combs",
    name: "Combs-la-Ville – Quincy",
    lines: "RER D",
    icon: "🚆",
    uic: null,
    mode: "rer"
  },
  {
    id: "gare-lyon",
    name: "Paris Gare de Lyon",
    lines: "Trains SNCF",
    icon: "🚉",
    uic: "87686006",
    mode: "train"
  },
  {
    id: "chatelet",
    name: "Châtelet–Les Halles",
    lines: "RER A · RER B · RER D",
    icon: "🚇",
    uic: null,
    mode: "rer"
  }
];

let selectedStation = null;
let cachedDepartures = [];

const $ = id => document.getElementById(id);

function renderStations() {
  $("stations").innerHTML = stations.map(s => `
    <div class="station-choice"
         data-station="${s.id}"
         role="button"
         tabindex="0">
      <div class="station-icon">${s.icon}</div>
      <div class="station-info">
        <strong>${s.name}</strong>
        <small>${s.lines}</small>
      </div>
      <div class="station-arrow">›</div>
    </div>
  `).join("");

  document.querySelectorAll("[data-station]").forEach(card => {
    card.addEventListener("click", () =>
      selectStation(card.dataset.station)
    );
  });
}

function selectStation(id) {
  selectedStation = stations.find(s => s.id === id);

  $("stations").parentElement.hidden = true;
  $("departures-section").hidden = false;

  renderDetails();
  loadDepartures();
}

function renderDetails() {
  $("station-details").innerHTML = `
    <div class="station-card">
      <h2>${selectedStation.icon} ${selectedStation.name}</h2>
      <p class="station-subtitle">${selectedStation.lines}</p>
      <div id="departure-results">
        <p class="status">Chargement...</p>
      </div>
    </div>
  `;
}

function backToStations() {
  selectedStation = null;
  $("departures-section").hidden = true;
  $("stations").parentElement.hidden = false;
}

$("back-button").addEventListener("click", backToStations);

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600) % 24;
  const m = Math.floor(seconds / 60) % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function renderDepartures(data) {
  const container = $("departure-results");

  if (!container) return;

  if (data.error) {
    container.innerHTML = `
      <p class="status">
        Horaires en direct indisponibles pour cette station.
      </p>`;
    return;
  }

  if (new Date(data.perime_apres) < new Date()) {
    container.innerHTML = `
      <p class="status">
        Données temps réel périmées.
      </p>`;
    return;
  }

  const departures = data.passages
    .filter(p =>
      p.d !== undefined &&
      !p.p &&
      !p.an &&
      !p.x
    )
    .sort((a, b) => a.d + (a.rd || 0) - b.d - (b.rd || 0))
    .slice(0, 10);

  if (!departures.length) {
    container.innerHTML =
      `<p class="status">Aucun départ disponible.</p>`;
    return;
  }

  container.innerHTML = departures.map(p => {
    const seconds = p.d + (p.rd || 0);
    const date = new Date(data.jour + "T00:00:00");
    date.setSeconds(seconds);

    const remaining = Math.floor(
      (date.getTime() - Date.now()) / 60000
    );

    const destination = data.noms?.[p.de] || "Destination inconnue";

    return `
      <div class="departure">
        <div>
          <div class="destination">
            ${destination}
          </div>
          <div class="detail">
            Train ${p.n || "—"} · ${formatTime(seconds)}
            ${p.v ? " · Voie " + p.v : ""}
          </div>
          ${p.rd >= 60
            ? `<div class="detail cancelled">
                Retard : +${Math.round(p.rd / 60)} min
               </div>`
            : ""}
        </div>
        <div class="countdown">
          ${remaining <= 0 ? "À l'instant" : remaining + " min"}
        </div>
      </div>
    `;
  }).join("");
}

async function loadDepartures() {
  const container = $("departure-results");

  if (!container) return;

  if (!selectedStation.uic) {
    renderDepartures({error: true});
    return;
  }

  container.innerHTML =
    `<p class="status">Récupération des horaires SNCF...</p>`;

  try {
    const url =
      "https://api.trainnomade.fr/gare/" +
      selectedStation.uic + ".json";

    const response = await fetch(url, {
      cache: "no-cache"
    });

    if (!response.ok) throw new Error("API indisponible");

    const data = await response.json();

    renderDepartures(data);

    $("last-update").textContent =
      "Actualisation : " +
      new Date().toLocaleTimeString("fr-FR");

  } catch (error) {
    console.error(error);
    renderDepartures({error: true});
  }
}

function updateClock() {
  $("clock").textContent =
    new Date().toLocaleString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit"
    });
}

renderStations();
updateClock();

setInterval(updateClock, 1000);

setInterval(() => {
  if (selectedStation) loadDepartures();
}, 60000);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js")
    .catch(console.error);
}

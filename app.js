
const stations = [
  {
    id: "combs",
    name: "Combs-la-Ville – Quincy",
    lines: "RER D",
    icon: "🚆",
    network: "IDFM",
    stopId: "IDFM:monomodalStopPlace:473854"
  },
  {
    id: "gare-lyon",
    name: "Paris Gare de Lyon",
    lines: "RER A · RER D · Trains",
    icon: "🚉",
    network: "IDFM",
    stopId: "IDFM:monomodalStopPlace:473872"
  },
  {
    id: "chatelet",
    name: "Châtelet–Les Halles",
    lines: "RER A · RER B · RER D",
    icon: "🚇",
    network: "IDFM",
    stopId: "IDFM:monomodalStopPlace:473841"
  }
];

let selectedStation = null;

const $ = id => document.getElementById(id);

function renderStations() {
  $("stations").innerHTML = stations.map(station => `
    <div class="station-choice"
         data-station="${station.id}"
         role="button"
         tabindex="0">
      <div class="station-icon">${station.icon}</div>
      <div class="station-info">
        <strong>${station.name}</strong>
        <small>${station.lines}</small>
      </div>
      <div class="station-arrow">›</div>
    </div>
  `).join("");

  document.querySelectorAll("[data-station]").forEach(card => {
    const open = () => selectStation(card.dataset.station);

    card.addEventListener("click", open);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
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
        <p class="status">Recherche des horaires...</p>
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

async function loadDepartures() {
  const results = document.getElementById("departure-results");

  if (!results) return;

  // Connecteur à activer avec les identifiants officiels
  // des arrêts et une clé API PRIM.
  results.innerHTML = `
    <p class="status">
      Les horaires de cette station ne sont pas encore connectés.
      Configure le connecteur PRIM pour afficher les vrais départs.
    </p>
  `;
}

function updateClock() {
  $("clock").textContent = new Date().toLocaleString("fr-FR", {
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

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(console.error);
}

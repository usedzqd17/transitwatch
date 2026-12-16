
const STORAGE_KEY = "transit-watch-stations";

let stations = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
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

function addStation(event) {
  event.preventDefault();

  const name = $("station-name").value.trim();
  const uic = $("station-uic").value.trim();
  const type = $("station-type").value;

  if (!name) return;

  if (type === "train" && !/^\d{8}$/.test(uic)) {
    alert("Pour une gare SNCF, indique un code UIC de 8 chiffres.");
    return;
  }

  if (type !== "train") {
    alert("Ce connecteur n'est pas encore activé. La station ne sera pas ajoutée pour éviter d'afficher de faux horaires.");
    return;
  }

  if (stations.some(s => s.uic === uic)) {
    alert("Cette gare est déjà dans tes favoris.");
    return;
  }

  stations.push({
    id: crypto.randomUUID(),
    name,
    uic,
    type
  });

  save();
  $("station-form").reset();
  render();
  refreshAll();
}

function removeStation(id) {
  stations = stations.filter(s => s.id !== id);
  delete departureCache[id];
  save();
  render();
}

function formatCountdown(seconds) {
  if (seconds <= 0) return "À l'instant";

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours} h ${minutes % 60} min`;
  }

  if (minutes > 0) return `${minutes} min`;

  return `${seconds} sec`;
}

function getDepartureTime(departure, jour) {
  const delay = departure.rd || 0;
  const seconds = departure.d + delay;
  const [year, month, day] = jour.split("-").map(Number);

  // Construction de l'heure locale du jour de service
  const date = new Date(year, month - 1, day);
  date.setSeconds(seconds);

  return date;
}

function renderDepartures(station) {
  const result = departureCache[station.id];

  if (!result) {
    return `<p class="status">Chargement des départs...</p>`;
  }

  if (result.error) {
    return `<p class="status">Impossible de récupérer les horaires. Nouvelle tentative automatique.</p>`;
  }

  if (new Date(result.data.perime_apres) < new Date()) {
    return `<p class="status">Données en temps réel périmées. En attente d'une nouvelle mise à jour.</p>`;
  }

  const departures = (result.data.passages || [])
    .filter(item => item.d !== undefined && !item.p && !item.x && !item.an)
    .map(item => ({
      ...item,
      time: getDepartureTime(item, result.data.jour)
    }))
    .filter(item => item.time > new Date(Date.now() - 30000))
    .sort((a, b) => a.time - b.time)
    .slice(0, 8);

  if (!departures.length) {
    return `<p class="status">Aucun départ disponible dans les prochaines heures.</p>`;
  }

  return departures.map(item => {
    const seconds = Math.floor((item.time - Date.now()) / 1000);
    const destination = result.data.noms?.[item.de] || "Destination inconnue";
    const delay = item.rd || 0;
    const time = item.time.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit"
    });

    return `
      <div class="departure">
        <div>
          <div class="destination">
            ${escapeHTML(destination)}
          </div>
          <div class="detail">
            Train ${escapeHTML(item.n || "—")}
            · ${time}
            ${item.v ? " · Voie " + escapeHTML(item.v) : ""}
          </div>
          ${delay >= 60
            ? `<div class="detail cancelled">Retard : +${Math.round(delay / 60)} min</div>`
            : ""}
        </div>
        <div class="countdown">${formatCountdown(seconds)}</div>
      </div>
    `;
  }).join("");
}

function render() {
  $("station-count").textContent =
    `${stations.length} station${stations.length > 1 ? "s" : ""}`;

  if (!stations.length) {
    $("stations").innerHTML = `
      <div class="empty">
        <span>📍</span>
        <h3>Aucune station pour le moment</h3>
        <p>Ajoute ta première gare pour commencer.</p>
      </div>`;
    return;
  }

  $("stations").innerHTML = stations.map(station => `
    <article class="station-card">
      <div class="station-top">
        <div>
          <div class="station-title">📍 ${escapeHTML(station.name)}</div>
          <div class="station-subtitle">
            Train SNCF · UIC ${escapeHTML(station.uic)}
          </div>
        </div>
        <button class="remove"
          data-remove="${escapeHTML(station.id)}"
          aria-label="Supprimer ${escapeHTML(station.name)}">
          ✕
        </button>
      </div>
      <div class="departure-list">
        ${renderDepartures(station)}
      </div>
    </article>
  `).join("");

  document.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => removeStation(button.dataset.remove));
  });
}

async function refreshStation(station) {
  if (station.type !== "train") return;

  try {
    const url = CONFIG.sources.train.baseUrl +
      encodeURIComponent(station.uic) + ".json";

    const response = await fetch(url, { cache: "no-store" });

    if (!response.ok) throw new Error("API indisponible");

    const data = await response.json();

    if (!data.passages || !data.jour || !data.perime_apres) {
      throw new Error("Format de données inattendu");
    }

    departureCache[station.id] = { data };

  } catch (error) {
    console.error("Erreur transport :", error);
    departureCache[station.id] = { error: true };
  }

  render();
}

async function refreshAll() {
  // Appels espacés pour respecter les quotas de l'API.
  for (const station of stations) {
    await refreshStation(station);
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  $("last-update").textContent =
    "Dernière actualisation : " +
    new Date().toLocaleTimeString("fr-FR");
}

function updateClock() {
  $("clock").textContent = new Date().toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

$("station-form").addEventListener("submit", addStation);

updateClock();
setInterval(updateClock, 1000);

render();
refreshAll();

setInterval(refreshAll, CONFIG.refreshInterval);

// Met à jour les comptes à rebours sans rappeler l'API.
setInterval(render, 1000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshAll();
});

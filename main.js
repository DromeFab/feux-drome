// 1. Initialiser la carte centrée sur la Drôme
const map = L.map('map').setView([44.7, 5.1], 8); // coordonnées approximatives du centre de la Drôme

// Fond de carte OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

// 2. Créer un layer "zone Drôme" (simplifié : un cercle pour commencer)
const dromeCenter = [44.7, 5.1];
const dromeRadiusKm = 40; // rayon approximatif
const dromeRadiusMeters = dromeRadiusKm * 1000;

let dromeLayer = L.circle(dromeCenter, {
  radius: dromeRadiusMeters,
  color: '#555',
  weight: 1,
  fillColor: '#5cb85c', // danger faible par défaut
  fillOpacity: 0.4
}).addTo(map);

dromeLayer.bindPopup('Drôme – danger feu : calcul en cours…');

// 3. Boutons "Aujourd\'hui / Demain"
const btnToday = document.getElementById('btn-today');
const btnTomorrow = document.getElementById('btn-tomorrow');
const infoApi = document.getElementById('info-api');

btnToday.addEventListener('click', () => {
  fetchFireDanger('today');
});

btnTomorrow.addEventListener('click', () => {
  fetchFireDanger('tomorrow');
});

// 4. Fonction pour récupérer les données météo via Open-Meteo
async function fetchFireDanger(day) {
  infoApi.textContent = 'Chargement des données météo…';

  // Coordonnées de la Drôme (approx.)
  const latitude = 44.7;
  const longitude = 5.1;

  // Construction de l'URL
  // Doc Open-Meteo : https://open-meteo.com/
  let startDateParam = '';
  let endDateParam = '';

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10); // AAAA-MM-JJ

  if (day === 'today') {
    startDateParam = todayStr;
    endDateParam = todayStr;
  } else {
    // Demain
    const tomorrow = new Date(now.getTime() + 24*60*60*1000);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);
    startDateParam = tomorrowStr;
    endDateParam = tomorrowStr;
  }

  const url = `https://api.open-meteo.com/v1/forecast` +
              `?latitude=${latitude}` +
              `&longitude=${longitude}` +
              `&hourly=temperature_2m,relativehumidity_2m,windspeed_10m` +
              `&start_date=${startDateParam}` +
              `&end_date=${endDateParam}` +
              `&timezone=auto`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Réponse API non valide');
    }
    const data = await response.json();

    // 5. Calcul d'un indice simplifié de danger feu à partir des données horaires
    const hourly = data.hourly;
    const temps = hourly.temperature_2m;
    const humidities = hourly.relativehumidity_2m;
    const winds = hourly.windspeed_10m;

    if (!temps || !humidities || !winds) {
      throw new Error('Données météo manquantes');
    }

    // On prend la valeur maximale de la journée pour un indice "pire cas"
    const maxTemp = Math.max(...temps);
    const minHumidity = Math.min(...humidities);
    const maxWind = Math.max(...winds);

    const index = computeFireDangerIndex(maxTemp, minHumidity, maxWind);
    const category = categorizeFireDanger(index);

    applyFireDangerToMap(category);

    infoApi.textContent =
      `Source : Open-Meteo – T° max: ${maxTemp.toFixed(1)}°C, ` +
      `HR min: ${minHumidity.toFixed(0)}%, vent max: ${maxWind.toFixed(1)} km/h.`;

    dromeLayer.setPopupContent(
      `Drôme – Danger feu (${day === 'today' ? "aujourd'hui" : "demain"}) : ` +
      `<strong>${category.label}</strong> (indice ${index.toFixed(1)}).`
    );

  } catch (err) {
    console.error(err);
    infoApi.textContent = 'Erreur lors de la récupération des données météo.';
    dromeLayer.setPopupContent('Drôme – danger feu : erreur API.');
  }
}

// 6. Calcul de l'indice de danger feu (simplifié)
function computeFireDangerIndex(temp, humidity, wind) {
  // Ce n'est PAS un indice officiel, juste un exemple simplifié.
  // temp: °C, humidity: %, wind: km/h
  const tempScore = Math.max(0, temp - 20);   // plus de 20°C => risque
  const humidityScore = Math.max(0, 60 - humidity); // moins de 60% => risque
  const windScore = Math.max(0, wind - 10);  // plus de 10 km/h => risque

  // pondération arbitraire
  const index = tempScore * 0.5 + humidityScore * 0.3 + windScore * 0.2;
  return index;
}

// 7. Catégoriser l'indice
function categorizeFireDanger(index) {
  // seuils arbitraires pour illustrer
  if (index < 10) {
    return { level: 'low', label: 'faible', color: '#5cb85c' };
  } else if (index < 20) {
    return { level: 'medium', label: 'modéré', color: '#f0ad4e' };
  } else if (index < 30) {
    return { level: 'high', label: 'élevé', color: '#d9534f' };
  } else {
    return { level: 'extreme', label: 'extrême', color: '#8b0000' };
  }
}

// 8. Appliquer la catégorie sur la carte
function applyFireDangerToMap(category) {
  dromeLayer.setStyle({
    fillColor: category.color,
    fillOpacity: 0.5
  });
}

// 9. Charger par défaut "Aujourd'hui" au démarrage
fetchFireDanger('today');

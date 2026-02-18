// script.js

// ¡¡ CAMBIA ESTOS VALORES POR LOS TUYOS !!
// Obtenidos de https://astrologyapi.com después de registrarte
const USER_ID = 'TU_USER_ID_AQUI';     // ejemplo: '123456'
const API_KEY  = 'TU_API_KEY_AQUI';    // ejemplo: 'abcdef1234567890abcdef1234567890'

const AUTH = btoa(`${USER_ID}:${API_KEY}`);

const form = document.getElementById('natalForm');
const paper = document.getElementById('paper');
const infoDiv = document.getElementById('info');

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    paper.innerHTML = '';
    infoDiv.innerHTML = '<p class="loading">Consultando API y generando carta...</p>';

    const birthDate = document.getElementById('birthDate').value;
    const hh = parseInt(document.getElementById('hh').value, 10);
    const mm = parseInt(document.getElementById('mm').value, 10);
    const ss = parseInt(document.getElementById('ss').value || 0, 10);
    const place = document.getElementById('place').value.trim();

    if (!birthDate || isNaN(hh) || isNaN(mm)) {
        infoDiv.innerHTML = '<p class="error">Completa fecha, hora y lugar.</p>';
        return;
    }

    const [year, month, day] = birthDate.split('-').map(Number);

    // 1. Geocodificación con Nominatim (gratuito)
    let lat = 0, lon = 0, tzone = 0;
    try {
        const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`
        );
        const geoData = await geoRes.json();

        if (!geoData?.length) throw new Error('Lugar no encontrado');

        lat = parseFloat(geoData[0].lat);
        lon = parseFloat(geoData[0].lon);

        // Zona horaria aproximada (timeapi.io)
        const tzRes = await fetch(`https://timeapi.io/api/TimeZone/coordinate?latitude=${lat}&longitude=${lon}`);
        const tzData = await tzRes.json();
        tzone = tzData?.rawOffset / 3600 || 0;  // offset en horas
    } catch (err) {
        infoDiv.innerHTML = '<p class="error">Error al obtener coordenadas o zona horaria.</p>';
        console.error(err);
        return;
    }

    // 2. Preparar datos para AstrologyAPI (formato exacto)
    const payload = {
        day: day,
        month: month,
        year: year,
        hour: hh,
        min: mm,
        lat: lat,
        lon: lon,
        tzone: tzone,
        house_type: 'placidus'   // o 'koch', 'equal_house', etc.
    };

    // 3. Llamada a la API – usamos western_chart_data (devuelve planetas + cusps)
    try {
        const response = await fetch('https://json.astrologyapi.com/v1/western_chart_data', {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${AUTH}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`API error: ${response.status} - ${errText}`);
        }

        const apiData = await response.json();

        // 4. Transformar datos al formato que espera astrology-js
        const planets = {};
        const planetMap = {
            'Sun': 'sun', 'Moon': 'moon', 'Mercury': 'mercury', 'Venus': 'venus',
            'Mars': 'mars', 'Jupiter': 'jupiter', 'Saturn': 'saturn',
            'Uranus': 'uranus', 'Neptune': 'neptune', 'Pluto': 'pluto'
        };

        Object.keys(planetMap).forEach(name => {
            const key = planetMap[name];
            if (apiData[key]) {
                planets[name] = [parseFloat(apiData[key].norm)];  // grados normalizados 0-360
            }
        });

        // Cusps (casas) – asumimos array de 12 valores en grados
        let cusps = [];
        if (apiData.house) {
            cusps = Object.values(apiData.house).map(h => parseFloat(h.start));
        } else {
            cusps = [0,30,60,90,120,150,180,210,240,270,300,330]; // fallback
        }

        const chartData = { planets, cusps };

        // 5. Configuración visual
        const settings = {
            SYMBOL_SCALE: 1.1,
            COLOR_ARIES:       "#FF4500",
            COLOR_TAURO:       "#8B4513",
            COLOR_GEMINI:      "#FFD700",
            COLOR_CANCER:      "#C0C0C0",
            COLOR_LEO:         "#FF8C00",
            COLOR_VIRGO:       "#228B22",
            COLOR_LIBRA:       "#87CEEB",
            COLOR_SCORPIO:     "#4B0082",
            COLOR_SAGITTARIUS: "#FF1493",
            COLOR_CAPRICORN:   "#808080",
            COLOR_AQUARIUS:    "#00CED1",
            COLOR_PISCES:      "#4169E1",

            COLOR_CONJUNCTION:    "#000000",
            COLOR_OPPOSITION:     "#FF0000",
            COLOR_TRINE:          "#006400",
            COLOR_SEXTILE:        "#0000FF",
            COLOR_SEMISEXTILE:    "#FFA500",
            COLOR_SQUARE:         "#FF00FF",
            COLOR_SEMISQUARE:     "#A52A2A",
            COLOR_SESQUIQUADRATE: "#696969",
            COLOR_QUINCUNX:       "#4B0082"
        };

        // 6. Dibujar
        const chart = new astrology.Chart('paper', 640, 640, settings);
        const radix = chart.radix(chartData);
        radix.aspects();

        infoDiv.innerHTML = `<p class="success">Carta generada vía AstrologyAPI para ${place}</p>`;
    } catch (err) {
        infoDiv.innerHTML = `<p class="error">Error: ${err.message}</p>`;
        console.error(err);
    }
});
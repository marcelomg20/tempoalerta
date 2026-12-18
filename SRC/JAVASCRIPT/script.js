let cityMarker = null;

document.addEventListener("DOMContentLoaded", async () => {
    // depois - sempre localização / Porto Alegre ao atualizar
    localStorage.removeItem('selectedCity'); // limpa a cidade antiga salva
    usarLocalizacao();
});

document.querySelector('#search').addEventListener('submit', async (event) => {
    event.preventDefault();
    const cityName = document.querySelector('#city_name').value;
    if (!cityName) {
        Swal.fire({ text: "Você precisa digitar uma cidade!", icon: "warning" });
        return;
    }
    await loadWeatherData(cityName);
});

// ===== LOCALIZAÇÃO DO APARELHO =====
function usarLocalizacao() {
    if (!navigator.geolocation) {
        loadWeatherData("Porto Alegre");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            await loadWeatherDataByCoords(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
            // Negou / erro / sem GPS -> padrão
            loadWeatherData("Porto Alegre");
        },
        {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 600000 // reusa a posição por 10min
        }
    );
}

// Busca por lat/lon - mesma lógica do loadWeatherData, só muda a URL
async function loadWeatherDataByCoords(lat, lon) {
    const api = '3afeb284954c8955c926203ff7f0cc99';
    const apiUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${api}&units=metric&lang=pt_br`;
    const apiUrlForecast = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${api}&units=metric&lang=pt_br`;

    const results = await fetch(apiUrl);
    const json = await results.json();

    if (json.cod === 200) {
        showInfo({
            city: json.name,
            country: json.sys.country,
            temp: json.main.temp,
            description: json.weather[0].description,
            tempIcon: json.weather[0].icon,
            windSpeed: json.wind.speed,
            humidity: json.main.humidity,
            lat: json.coord.lat,
            lon: json.coord.lon,
        });

        updateMapPosition(json.coord.lat, json.coord.lon);

        const forecastResults = await fetch(apiUrlForecast);
        const forecastJson = await forecastResults.json();
        showCurrentDayForecast(forecastJson);
    } else {
        loadWeatherData("Porto Alegre");
    }
}

async function loadWeatherData(cityName) {
    const api = '3afeb284954c8955c926203ff7f0cc99';
    const apiUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURI(cityName)}&appid=${api}&units=metric&lang=pt_br`;
    const apiUrlForecast = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURI(cityName)}&appid=${api}&units=metric&lang=pt_br`;

    const results = await fetch(apiUrl);
    const json = await results.json();

    if (json.cod === 200) {
        showInfo({
            city: json.name,
            country: json.sys.country,
            temp: json.main.temp,
            description: json.weather[0].description,
            tempIcon: json.weather[0].icon,
            windSpeed: json.wind.speed,
            humidity: json.main.humidity,
            lat: json.coord.lat,
            lon: json.coord.lon,
        });

        updateMapPosition(json.coord.lat, json.coord.lon);

        const forecastResults = await fetch(apiUrlForecast);
        const forecastJson = await forecastResults.json();
        showCurrentDayForecast(forecastJson);
    } else {
        Swal.fire({ text: "Cidade não encontrada! Tente novamente.", icon: "warning" });
    }
}

function updateMapPosition(lat, lon) {
    const mapa = window.map;
    if (!mapa) return;

    // Zoom 6 - visão perfeita das nuvens
    mapa.flyTo([lat, lon], 6, { duration: 1.5 });

    if (cityMarker) {
        mapa.removeLayer(cityMarker);
    }
    // Pino azul sem balão branco
    cityMarker = L.marker([lat, lon]).addTo(mapa);
}

function showInfo(json) {
    document.querySelector("#weather").classList.add('show');
    document.querySelector('#title').innerHTML = `${json.city}, ${json.country}`;
    document.querySelector('#temp_value').innerHTML = `${json.temp.toFixed(1).toString().replace('.', ',')} <sup>°C</sup>`;
    document.querySelector('#temp_description').innerHTML = `${json.description}`;
    document.querySelector('#temp_img').setAttribute('src', `https://openweathermap.org/img/wn/${json.tempIcon}@2x.png`);
    document.querySelector('#humidity').innerHTML = `${json.humidity}%`;
    document.querySelector('#wind').innerHTML = `${(json.windSpeed * 3.6).toFixed(1)} km/h`;
    mostrarLua();

    // Próximos dias abre na mesma cidade que está na tela
    const link = document.querySelector('.forecast-link');
    if (link && json.lat != null && json.lon != null) {
        link.href = `forecast.html?lat=${json.lat}&lon=${json.lon}&city=${encodeURIComponent(json.city)}`;
    }
}

function showCurrentDayForecast(forecastJson) {
    const forecastContainer = document.querySelector("#forecast");
    if (!forecastContainer) return;
    forecastContainer.innerHTML = "";
    const times = ["06:00:00", "12:00:00", "18:00:00"];
    const today = new Date().getDate();
    forecastJson.list.forEach((item) => {
        const forecastDate = new Date(item.dt * 1000);
        if (forecastDate.getDate() === today && times.includes(forecastDate.toTimeString().split(" ")[0])) {
            const forecastItem = document.createElement("div");
            forecastItem.className = "forecast-item";
            forecastItem.innerHTML = `
                <p>${forecastDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                <p>${item.main.temp.toFixed(1)}°C</p>
                <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" alt="${item.weather[0].description}">
            `;
            forecastContainer.appendChild(forecastItem);
        }
    });
}

// ===== FASE DA LUA - calculada pela data, sem API =====
function faseDaLua(data = new Date()) {
    // Lua Nova de referência: 16/12/2026 21:52 BRT = 17/12/2026 00:52 UTC
    const ref = Date.UTC(2026, 11, 17, 0, 52);
    const dias = (data.getTime() - ref) / 86400000;
    const ciclo = 29.53058867;
    const idade = ((dias % ciclo) + ciclo) % ciclo;

    if (idade < 1.5 || idade >= 28.0) return { nome: "Lua Nova", icone: "🌑" };
    if (idade < 7.4) return { nome: "Lua Crescente", icone: "🌒" };
    if (idade < 8.9) return { nome: "Lua Crescente", icone: "🌓" };
    if (idade < 13.5) return { nome: "Lua Crescente", icone: "🌔" };
    if (idade < 16.0) return { nome: "Lua Cheia", icone: "🌕" };
    if (idade < 22.1) return { nome: "Lua Minguante", icone: "🌖" };
    if (idade < 23.6) return { nome: "Lua Minguante", icone: "🌗" };
    return { nome: "Lua Minguante", icone: "🌘" };
}

function mostrarLua() {
    const lua = faseDaLua(new Date());
    const icon = document.querySelector('#moon_icon');
    const nome = document.querySelector('#moon_name');
    if (!icon || !nome) return;
    icon.innerHTML = lua.icone;
    nome.innerHTML = lua.nome;
}
// ===== ALERTAS DE TEMPESTADE - WeatherAPI =====
async function buscarAlertas(lat, lon, city) {
    const key = 'COLOCA_TUA_CHAVE_WEATHERAPI_AQUI';
    if (!lat || !lon || key.includes('COLOCA_TUA')) return;

    try {
        const r = await fetch(`https://api.weatherapi.com/v1/alerts.json?key=${key}&q=${lat},${lon}`);
        const json = await r.json();
        const alertas = json.alerts?.alert || [];
        if (alertas.length === 0) return;

        const a = alertas[0];

        // não repete o mesmo popup na mesma sessão
        const idAlerta = `${city}|${a.headline}|${a.expires}`;
        if (sessionStorage.getItem('alertaMostrado') === idAlerta) return;
        sessionStorage.setItem('alertaMostrado', idAlerta);

        const validade = a.expires
            ? new Date(a.expires).toLocaleString('pt-BR', {
                day: '2-digit', month: '2-digit',
                hour: '2-digit', minute: '2-digit'
              })
            : '';

        Swal.fire({
            icon: 'warning',
            title: '⚠️ Alerta meteorológico',
            html: `
                <div style="text-align:left; font-size:14px; line-height:1.5;">
                    <b>${a.headline || a.event || 'Alerta para ' + city}</b><br><br>
                    ${a.desc ? a.desc.slice(0, 500) + (a.desc.length > 500 ? '...' : '') : ''}
                    ${validade ? `<br><br><b>Válido até:</b> ${validade}` : ''}
                    ${a.areas ? `<br><b>Área:</b> ${a.areas}` : ''}
                </div>
            `,
            confirmButtonText: 'Entendi',
            confirmButtonColor: '#051c5c'
        });
    } catch (e) {
        // sem internet / API fora: fica quieto, não trava o app
    }
}

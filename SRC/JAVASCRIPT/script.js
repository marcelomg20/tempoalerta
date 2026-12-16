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
    const ref = new Date(2000, 0, 6, 18, 14).getTime();
    const dias = (data.getTime() - ref) / 86400000;
    const ciclo = 29.53058867;
    const idade = ((dias % ciclo) + ciclo) % ciclo;
    const ilum = idade < 14.76
        ? Math.round(idade / 14.76 * 100)
        : Math.round((29.53 - idade) / 14.76 * 100);

    if (idade < 1.5) return { nome: "Lua Nova", icone: "🌑", ilum: 0 };
    if (idade < 7.4) return { nome: "Lua Crescente", icone: "🌒", ilum };
    if (idade < 8.9) return { nome: "Quarto Crescente", icone: "🌓", ilum: 50 };
    if (idade < 14.8) return { nome: "Lua Gibosa Crescente", icone: "🌔", ilum };
    if (idade < 16.3) return { nome: "Lua Cheia", icone: "🌕", ilum: 100 };
    if (idade < 22.1) return { nome: "Lua Gibosa Minguante", icone: "🌖", ilum };
    if (idade < 23.6) return { nome: "Quarto Minguante", icone: "🌗", ilum: 50 };
    return { nome: "Lua Minguante", icone: "🌘", ilum };
}

function mostrarLua() {
    const lua = faseDaLua(new Date());
    const icon = document.querySelector('#moon_icon');
    const nome = document.querySelector('#moon_name');
    const ilum = document.querySelector('#moon_illum');
    if (!icon || !nome || !ilum) return;
    icon.innerHTML = lua.icone;
    nome.innerHTML = lua.nome;
    ilum.innerHTML = `${lua.ilum}% iluminada`;
}

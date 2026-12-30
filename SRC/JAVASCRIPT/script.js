let cityMarker = null;

document.addEventListener("DOMContentLoaded", async () => {
    // depois - sempre localização / Porto Alegre ao atualizar
    localStorage.removeItem('selectedCity'); // limpa a cidade antiga salva
    usarLocalizacao();
});

document.querySelector('#search').addEventListener('submit', async (event) => {
    event.preventDefault();
    document.querySelector('#sugestoes')?.classList.remove('show');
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
    buscarAlertas(json.lat, json.lon, json.city);
        buscarUV(json.lat, json.lon);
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

// ===== TRADUÇÃO DO ALERTA =====
async function traduzirTexto(texto) {
    if (!texto) return '';
    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(texto)}`;
        const r = await fetch(url);
        const json = await r.json();
        return json[0].map(parte => parte[0]).join('');
    } catch (e) {
        return texto;
    }
}

function formatarPeriodo(alerta) {
    const formatar = (valor) => {
        if (!valor) return '';
        const data = new Date(valor.replace(' ', 'T'));
        if (isNaN(data)) return valor;
        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit'
        }) + ' às ' + data.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const inicio = formatar(alerta.effective);
    const fim = formatar(alerta.expires);
    if (!inicio && !fim) return '';
    return `Válido de ${inicio} até ${fim}`;
}

// ===== ALERTAS INMET - só Brasil =====
function pontoNoPoligono(lat, lon, anel) {
    let dentro = false;
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
        const xi = anel[i][0], yi = anel[i][1];
        const xj = anel[j][0], yj = anel[j][1];
        const cruza = ((yi > lat) !== (yj > lat)) &&
            (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi);
        if (cruza) dentro = !dentro;
    }
    return dentro;
}

async function buscarAlertasInmet(lat, lon) {
    if (lat < -34 || lat > 6 || lon < -74 || lon > -34) return [];
    try {
        const r = await fetch('https://apiprevmet3.inmet.gov.br/avisos/ativos');
        const json = await r.json();
        const todos = [...(json.hoje || []), ...(json.futuro || [])];

        return todos.filter((a) => {
            try {
                const geo = JSON.parse(a.poligono);
                const aneis = geo.type === 'MultiPolygon'
                    ? geo.coordinates.map(p => p[0])
                    : [geo.coordinates[0]];
                return aneis.some(anel => pontoNoPoligono(lat, lon, anel));
            } catch (e) {
                return false;
            }
        }).map((a) => ({
            headline: `${a.descricao} - ${a.severidade} (INMET)`,
            desc: [
                ...(a.riscos || []),
                '',
                ...(a.instrucoes || [])
            ].join('\n'),
            effective: a.inicio,
            expires: a.fim
        }));
    } catch (e) {
        return [];
    }
}

// ===== ALERTAS - WeatherAPI + INMET =====
async function buscarAlertas(lat, lon, city) {
    const key = '45451c4d14b742629b9135444261812';
    try {
        const [weatherApi, inmet] = await Promise.all([
            fetch(`https://api.weatherapi.com/v1/alerts.json?key=${key}&q=${lat},${lon}&lang=pt`)
                .then(r => r.json())
                .then(json => json.alerts?.alert || [])
                .catch(() => []),
            buscarAlertasInmet(lat, lon)
        ]);

        const alertas = [...inmet, ...weatherApi];
        if (alertas.length === 0) return;

        // só o símbolo do lado da cidade, sem popup automático
        const titulo = document.querySelector('#title');
        if (!titulo || titulo.querySelector('.alerta-simbolo')) return;

        const simbolo = document.createElement('span');
        simbolo.className = 'alerta-simbolo';
        simbolo.textContent = '⚠';
        simbolo.title = alertas[0].headline;
        simbolo.addEventListener('click', () => abrirAlerta(alertas));
        titulo.appendChild(simbolo);
    } catch (e) {
        // sem alerta, segue normal
    }
}

async function abrirAlerta(alertas) {
    const a = alertas[0];
    const titulo = await traduzirTexto(a.headline);
    const descricao = await traduzirTexto(a.desc || '');
    const periodo = formatarPeriodo(a);

    Swal.fire({
        icon: 'warning',
        title: '⚠ Alerta meteorológico',
        html: `<div id="alerta-texto" style="text-align:left; font-size:14px; max-height:320px; overflow-y:auto; padding-right:6px;">
            <b>${titulo}</b><br>
            ${periodo ? `<small>${periodo}</small><br>` : ''}<br>
            ${descricao.replace(/\n/g, '<br>')}
            ${alertas.length > 1 ? `<br><br><i>+ ${alertas.length - 1} outro(s) alerta(s) para esta região.</i>` : ''}
        </div>`,
        confirmButtonText: 'Entendi',
        confirmButtonColor: '#051c5c',
        didOpen: () => {
            const el = document.querySelector('#alerta-texto');
            if (el) el.scrollTop = 0;
        }
    });
}

// ===== SUGESTÕES DE CIDADE =====
const inputCidade = document.querySelector('#city_name');
const caixaSugestoes = document.querySelector('#sugestoes');
let timerSugestao = null;

inputCidade.addEventListener('input', () => {
    clearTimeout(timerSugestao);
    const texto = inputCidade.value.trim();

    if (texto.length < 3) {
        caixaSugestoes.classList.remove('show');
        caixaSugestoes.innerHTML = '';
        return;
    }

    // espera parar de digitar pra não chamar a API a cada letra
    timerSugestao = setTimeout(async () => {
        try {
            const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(texto)}&limit=20&lat=-30.0&lon=-52.5&layer=city`;
            const r = await fetch(url);
            const json = await r.json();

                        // só cidades/localidades, sem repetir a mesma
            const vistas = new Set();
            const semRepetir = (lista) => lista.filter(f => {
                if (!f.properties.name) return false;
                const chave = `${f.properties.name}|${f.properties.state || ''}|${f.properties.countrycode || ''}`.toLowerCase();
                if (vistas.has(chave)) return false;
                vistas.add(chave);
                return true;
            });

            let cidades = semRepetir((json.features || [])
                .filter(f => f.properties.osm_key === 'place' &&
                    ['city', 'town', 'village', 'municipality'].includes(f.properties.osm_value)));

            // se o filtro jogou tudo fora, mostra o que veio
            if (!cidades.length) {
                vistas.clear();
                cidades = semRepetir(json.features || []);
            }

            // Brasil primeiro
            cidades.sort((a, b) =>
                (b.properties.countrycode === 'BR') - (a.properties.countrycode === 'BR'));
            cidades = cidades.slice(0, 5);

            if (!cidades.length) {
                caixaSugestoes.classList.remove('show');
                return;
            }

            caixaSugestoes.innerHTML = '';
            cidades.forEach((f) => {
                const p = f.properties;
                const [lon, lat] = f.geometry.coordinates;
                const item = document.createElement('div');
                item.className = 'sugestao-item';
                item.innerHTML = `📍 ${p.name} <small>${p.state ? p.state + ', ' : ''}${p.countrycode || ''}</small>`;
                item.addEventListener('click', async () => {
                    inputCidade.value = p.name;
                    caixaSugestoes.classList.remove('show');
                    await loadWeatherDataByCoords(lat, lon);
                });
                caixaSugestoes.appendChild(item);
            });
            caixaSugestoes.classList.add('show');
        } catch (e) {
            caixaSugestoes.classList.remove('show');
        }
    }, 350);
});

// fecha clicando fora
document.addEventListener('click', (e) => {
    if (!e.target.closest('#search')) {
        caixaSugestoes.classList.remove('show');
    }
});

// ===== ÍNDICE UV - WeatherAPI =====
function classificarUV(uv) {
    if (uv < 3) return { texto: 'baixo', cor: '#2e7d32' };
    if (uv < 6) return { texto: 'médio', cor: '#b8860b' };
    if (uv < 8) return { texto: 'alto', cor: '#e65100' };
    if (uv < 11) return { texto: 'alto', cor: '#c62828' };
    return { texto: 'extremo', cor: '#6a1b9a' };
}

async function buscarUV(lat, lon) {
    const el = document.querySelector('#uv');
    if (!el || lat == null || lon == null) return;

    const key = '45451c4d14b742629b9135444261812';
    try {
        const r = await fetch(`https://api.weatherapi.com/v1/current.json?key=${key}&q=${lat},${lon}`);
        const json = await r.json();

        const uv = json.current?.uv ?? 0;
        const nivel = classificarUV(uv);

        el.textContent = `${String(uv).replace('.', ',')} (${nivel.texto})`;
        el.style.color = nivel.cor;
    } catch (e) {
        el.textContent = '--';
    }
}
// ===== BOTÃO INSTALAR APP (PWA) =====
let promptInstalar = null;
const btnInstalar = document.querySelector('#btn-instalar');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptInstalar = e;
    if (btnInstalar) btnInstalar.style.display = 'block';
});

btnInstalar?.addEventListener('click', async () => {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    const escolha = await promptInstalar.userChoice;
    if (escolha.outcome === 'accepted') {
        btnInstalar.style.display = 'none';
    }
    promptInstalar = null;
});

window.addEventListener('appinstalled', () => {
    if (btnInstalar) btnInstalar.style.display = 'none';
});

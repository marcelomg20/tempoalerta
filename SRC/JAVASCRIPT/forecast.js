document.addEventListener('DOMContentLoaded', async () => {
    const apiKey = '3afeb284954c8955c926203ff7f0cc99';

    const params = new URLSearchParams(window.location.search);
    const lat = params.get('lat');
    const lon = params.get('lon');
    const cityParam = params.get('city');

    let apiUrl;
    let cityName = cityParam || 'Porto Alegre';

    if (lat && lon) {
        apiUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric&lang=pt_br`;
    } else {
        apiUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURI(cityName)}&appid=${apiKey}&units=metric&lang=pt_br`;
    }

    const results = await fetch(apiUrl);
    const json = await results.json();

    if (json.cod === '200') {
        const titulo = document.querySelector('#title, h1');
        if (titulo && json.city && json.city.name) {
            titulo.textContent = json.city.name;
        }

        const alertLat = lat || json.city.coord.lat;
        const alertLon = lon || json.city.coord.lon;
        const alertas = await buscarAlertasForecast(alertLat, alertLon);

        displayForecast(json.list, alertas);
    } else {
        document.querySelector('#forecast').innerHTML = `<p>Não foi possível carregar os dados para ${cityName}.</p>`;
    }
});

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
async function buscarAlertasForecast(lat, lon) {
    const key = '45451c4d14b742629b9135444261812';
    const [weatherApi, inmet] = await Promise.all([
        fetch(`https://api.weatherapi.com/v1/alerts.json?key=${key}&q=${lat},${lon}&lang=pt`)
            .then(r => r.json())
            .then(json => json.alerts?.alert || [])
            .catch(() => []),
        buscarAlertasInmet(lat, lon)
    ]);
    return [...inmet, ...weatherApi];
}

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

async function abrirAlerta(alerta) {
    const titulo = await traduzirTexto(alerta.headline);
    const descricao = await traduzirTexto(alerta.desc || '');
    const periodo = formatarPeriodo(alerta);

    Swal.fire({
        icon: 'warning',
        title: '⚠️ Alerta meteorológico',
        html: `<div style="text-align:left; font-size:14px; max-height:320px; overflow-y:auto; padding-right:6px;">
            <b>${titulo}</b><br>
            ${periodo ? `<small>${periodo}</small><br>` : ''}<br>
            ${descricao.replace(/\n/g, '<br>')}
        </div>`,
        confirmButtonText: 'Entendi',
        confirmButtonColor: '#051c5c'
    });
}

function dataChave(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

function alertasDoDia(alertas, chave) {
    return alertas.filter((a) => {
        const inicio = (a.effective || '').slice(0, 10);
        const fim = (a.expires || a.effective || '').slice(0, 10);
        return inicio && chave >= inicio && chave <= fim;
    });
}

function displayForecast(forecastList, alertas = []) {
    const forecastContainer = document.querySelector('#forecast');
    forecastContainer.innerHTML = '';

    const daysForecast = {};
    
    forecastList.forEach((item) => {
        const date = new Date(item.dt * 1000);
        const day = date.toLocaleDateString('pt-BR', { weekday: 'long' });
        const hour = date.getHours();

        if ([6, 9, 12, 15, 18, 21].includes(hour)) {
            if (!daysForecast[day]) {
                daysForecast[day] = [];
            }
            daysForecast[day].push(item);
        }
    });

    Object.keys(daysForecast).forEach((day) => {
        const firstItemDate = new Date(daysForecast[day][0].dt * 1000);
        const formattedDate = firstItemDate.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit'
        });

        const dayContainer = document.createElement('div');
        dayContainer.classList.add('dia-bloco');

        const dayTitle = document.createElement('div');
        dayTitle.classList.add('dia-titulo');
        dayTitle.textContent = `${day.toUpperCase()} - ${formattedDate}`;

        // ⚠️ se tiver alerta nesse dia
        const alertasDia = alertasDoDia(alertas, dataChave(firstItemDate));
        if (alertasDia.length > 0) {
            dayTitle.classList.add('dia-com-alerta');
            const simbolo = document.createElement('span');
            simbolo.textContent = ' ⚠️';
            simbolo.title = alertasDia[0].headline;
            simbolo.style.cursor = 'pointer';
            dayTitle.addEventListener('click', () => abrirAlerta(alertasDia[0]));
            dayTitle.appendChild(simbolo);
        }

        dayContainer.appendChild(dayTitle);

        const itemsContainer = document.createElement('div');
        itemsContainer.classList.add('horarios-linha');

        daysForecast[day].forEach((item) => {
            const time = new Date(item.dt * 1000).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit'
            });

            const forecastItem = document.createElement('div');
            forecastItem.classList.add('horario-item');
            forecastItem.innerHTML = `
                <div style="font-weight:bold">${time}</div>
                <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}.png" alt="${item.weather[0].description}">
                <div style="font-weight:bold">${item.main.temp.toFixed(1)}°C</div>
                <div style="font-size:11px">${item.weather[0].description}</div>
            `;
            itemsContainer.appendChild(forecastItem);
        });

        dayContainer.appendChild(itemsContainer);
        forecastContainer.appendChild(dayContainer);
    });
}

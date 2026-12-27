const $ = id => document.getElementById(id);

// KONFIGURACJA SUPABASE
const SUPABASE_URL = 'https://viavjlbwlmmxbznqxrzr.supabase.co';

// WSTAW TUTAJ SWÓJ PUBLICZNY KLUCZ PUBLISHABLE Z SUPABASE
const SUPABASE_KEY = 'sb_publishable_yBv_2ACkhfIufOcwdaD7TQ_wiwEPIqK';

const FUNCTION_URL =
  SUPABASE_URL + '/functions/v1/clever-processor';

let db = null;
let currentAnalysis = null;
let selectedPhoto = null;

const today = new Date();

$('today').textContent = today.toLocaleDateString('pl-PL', {
  day: 'numeric',
  month: 'short'
});

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const save = (key, value) =>
  localStorage.setItem(key, JSON.stringify(value));

let meals = load('ccai_meals', []);
let weights = load('ccai_weights', [
  { date: today.toISOString().slice(0, 10), kg: 93 }
]);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function render() {
  const totals = meals.reduce((sum, meal) => ({
    k: sum.k + meal.k,
    p: sum.p + meal.p,
    c: sum.c + meal.c,
    f: sum.f + meal.f
  }), { k: 0, p: 0, c: 0, f: 0 });

  $('kcal').textContent = totals.k;
  $('protein').textContent = `${totals.p} / 180 g`;
  $('carbs').textContent = `${totals.c} / 290 g`;
  $('fat').textContent = `${totals.f} / 80 g`;

  $('calBar').style.width =
    Math.min(100, totals.k / 2600 * 100) + '%';

  $('foodList').innerHTML = meals.map(meal =>
    `<div class="food-item">
      <span>${escapeHtml(meal.name)}</span>
      <span>${meal.k} kcal</span>
    </div>`
  ).join('');

  const latest = weights[weights.length - 1]?.kg ?? 93;

  $('weightMetric').innerHTML =
    `${latest.toFixed(1).replace('.', ',')} <i>kg</i>`;

  $('remaining').innerHTML =
    `${Math.max(0, latest - 88).toFixed(1).replace('.', ',')} <i>kg</i>`;

  $('weightInput').value = latest;

  $('weightHistory').innerHTML =
    weights.slice().reverse().slice(0, 7).map(weight =>
      `<div class="history-item">
        <span>${new Date(weight.date + 'T12:00:00').toLocaleDateString('pl-PL')}</span>
        <span>${weight.kg.toFixed(1)} kg</span>
      </div>`
    ).join('');
}

window.showFoodForm = () => {
  $('foodForm').classList.toggle('hidden');
};

// LOGOWANIE SUPABASE
function showAuthMessage(message) {
  $('authMessage').textContent = message;
}

function updateAuthScreen(session) {
  const loggedIn = !!session;

  $('appContent').classList.toggle('hidden', !loggedIn);
  $('loginForm').classList.toggle('hidden', loggedIn);
  $('logoutButton').classList.toggle('hidden', !loggedIn);

  if (loggedIn) {
    showAuthMessage('Zalogowano pomyślnie.');
    render();
  } else {
    showAuthMessage('Zaloguj się, aby korzystać z aplikacji.');
  }
}

async function startApp() {
  if (!window.supabase) {
    showAuthMessage('Nie udało się załadować biblioteki logowania.');
    return;
  }

  if (SUPABASE_KEY.includes('WKLEJ_TUTAJ')) {
    showAuthMessage('Najpierw trzeba uzupełnić klucz Supabase w konfiguracji.');
    return;
  }

  db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const { data, error } = await db.auth.getSession();

  if (error) {
    showAuthMessage('Błąd logowania: ' + error.message);
    return;
  }

  updateAuthScreen(data.session);

  db.auth.onAuthStateChange((_event, session) => {
    updateAuthScreen(session);
  });
}

$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  if (!db) {
    showAuthMessage('Brak połączenia z Supabase.');
    return;
  }

  showAuthMessage('Logowanie...');

  const { data, error } = await db.auth.signInWithPassword({
    email: $('loginEmail').value.trim(),
    password: $('loginPassword').value
  });

  if (error) {
    showAuthMessage('Nie udało się zalogować. Sprawdź e-mail i hasło.');
    return;
  }

  updateAuthScreen(data.session);
});

$('logoutButton').addEventListener('click', async () => {
  if (!db) return;

  const { error } = await db.auth.signOut();

  if (error) {
    showAuthMessage('Nie udało się wylogować.');
  }
});

// RĘCZNE DODAWANIE POSIŁKÓW
$('foodForm').addEventListener('submit', event => {
  event.preventDefault();

  meals.push({
    name: $('foodName').value,
    k: +$('foodKcal').value,
    p: +$('foodP').value,
    c: +$('foodC').value,
    f: +$('foodF').value
  });

  save('ccai_meals', meals);

  event.target.reset();
  event.target.classList.add('hidden');

  render();
});

// ZAPIS MASY CIAŁA
$('weightForm').addEventListener('submit', event => {
  event.preventDefault();

  const kg = +$('weightInput').value;
  const date = today.toISOString().slice(0, 10);

  const index = weights.findIndex(item => item.date === date);

  if (index >= 0) {
    weights[index].kg = kg;
  } else {
    weights.push({ date, kg });
  }

  save('ccai_weights', weights);
  render();
});

// ZDJĘCIE POSIŁKU
$('mealPhoto').addEventListener('change', event => {
  selectedPhoto = event.target.files[0] || null;

  currentAnalysis = null;
  $('analysisResult').classList.add('hidden');
  $('photoPreview').innerHTML = '';

  if (!selectedPhoto) return;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedPhoto.type)) {
    $('analysisMessage').textContent =
      'Wybierz zdjęcie JPG, PNG lub WEBP.';
    selectedPhoto = null;
    return;
  }

  const preview = document.createElement('img');
  preview.src = URL.createObjectURL(selectedPhoto);
  preview.alt = 'Wybrane zdjęcie posiłku';
  preview.style.width = '100%';
  preview.style.borderRadius = '12px';

  $('photoPreview').appendChild(preview);
  $('analysisMessage').textContent = 'Zdjęcie gotowe do analizy.';
});

// ZMNIEJSZANIE ZDJĘCIA PRZED WYSŁANIEM
async function compressPhoto(file) {
  const image = await createImageBitmap(file);

  const maxSize = 1400;
  const ratio = Math.min(
    1,
    maxSize / Math.max(image.width, image.height)
  );

  const canvas = document.createElement('canvas');

  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);

  const context = canvas.getContext('2d');

  context.drawImage(
    image,
    0,
    0,
    canvas.width,
    canvas.height
  );

  image.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Nie udało się przygotować zdjęcia.'));
        return;
      }

      resolve(blob);
    }, 'image/jpeg', 0.82);
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(String(reader.result).split(',')[1]);
    };

    reader.onerror = reject;

    reader.readAsDataURL(blob);
  });
}

// ANALIZA AI
$('analyzeButton').addEventListener('click', async () => {
  if (!selectedPhoto) {
    $('analysisMessage').textContent =
      'Najpierw wybierz zdjęcie posiłku.';
    return;
  }

  if (!db) {
    $('analysisMessage').textContent =
      'Brak połączenia z Supabase.';
    return;
  }

  const { data: sessionData, error: sessionError } =
    await db.auth.getSession();

  const session = sessionData?.session;

  if (sessionError || !session) {
    $('analysisMessage').textContent =
      'Zaloguj się ponownie.';
    return;
  }

  $('analyzeButton').disabled = true;
  $('analysisMessage').textContent =
    'AI analizuje zdjęcie. Poczekaj chwilę...';

  $('analysisResult').classList.add('hidden');

  try {
    const compressed = await compressPhoto(selectedPhoto);
    const base64 = await blobToBase64(compressed);

    const response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + session.access_token
      },
      body: JSON.stringify({
        image: base64,
        mimeType: 'image/jpeg'
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success || !result.analysis) {
      throw new Error(
        result.error || 'Serwer nie zwrócił prawidłowej analizy.'
      );
    }

    currentAnalysis = result.analysis;

    showAnalysis(currentAnalysis);

    $('analysisMessage').textContent =
      'Analiza gotowa. Sprawdź wynik przed zapisaniem.';

  } catch (error) {
    console.error(error);

    $('analysisMessage').textContent =
      'Nie udało się przeanalizować zdjęcia. Spróbuj ponownie.';
  } finally {
    $('analyzeButton').disabled = false;
  }
});

// WYŚWIETLENIE WYNIKU ANALIZY
function showAnalysis(analysis) {
  const total = analysis.total || {};

  const kcal = Number(total.kcal ?? total.calories ?? total.k ?? 0);
  const protein = Number(total.protein ?? total.p ?? 0);
  const carbs = Number(total.carbs ?? total.carbohydrates ?? total.c ?? 0);
  const fat = Number(total.fat ?? total.f ?? 0);

  currentAnalysis = {
    name: analysis.mealName || 'Przeanalizowany posiłek',
    kcal,
    protein,
    carbs,
    fat
  };

  $('analysisName').textContent = currentAnalysis.name;

  $('analysisItems').textContent =
    Array.isArray(analysis.items)
      ? analysis.items.map(item =>
          typeof item === 'string'
            ? item
            : item.name || item.food || 'Składnik'
        ).join(', ')
      : '';

  $('analysisTotals').textContent =
    `${kcal} kcal | Białko: ${protein} g | Węgle: ${carbs} g | Tłuszcze: ${fat} g`;

  $('analysisNotes').textContent =
    analysis.notes || 'Wartości są szacunkowe.';

  $('analysisResult').classList.remove('hidden');
}

// ZAPIS WYNIKU AI DO DZIENNIKA
$('saveAnalysisButton').addEventListener('click', () => {
  if (!currentAnalysis) return;

  meals.push({
    name: currentAnalysis.name,
    k: currentAnalysis.kcal,
    p: currentAnalysis.protein,
    c: currentAnalysis.carbs,
    f: currentAnalysis.fat
  });

  save('ccai_meals', meals);

  currentAnalysis = null;
  selectedPhoto = null;

  $('mealPhoto').value = '';
  $('photoPreview').innerHTML = '';
  $('analysisResult').classList.add('hidden');

  $('analysisMessage').textContent =
    'Posiłek dodany do dziennika.';

  render();
});

// START
startApp();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();

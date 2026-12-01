const MANAGER_URL = "https://t.me/SALUTECARSDP_dp";
const STORAGE_KEY = "salutecars.manualCars";
const SOLD_KEY = "salutecars.soldCars";
let feedCars = [];
let manualCars = readStorage(STORAGE_KEY, []);
let soldCars = readStorage(SOLD_KEY, []);
let activePriceFilter = "all";
let toastTimer;

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(value) ? value : fallback;
  } catch (error) {
    console.warn(`Could not read ${key} from localStorage.`, error);
    return fallback;
  }
}

function allCars() {
  return [...manualCars, ...feedCars].filter(car => !soldCars.includes(String(car.id)));
}

function formatPrice(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `$${amount.toLocaleString("en-US")}` : "Ціна уточнюється";
}

function safeText(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function cardMarkup(car) {
  const id = String(car.id);
  const photos = Array.isArray(car.photos) ? car.photos : [];
  const image = safeText(car.image) || photos[0] || "";
  const status = safeText(car.status, "На ходу");
  const specs = [car.engine ? `${car.engine} л` : "", safeText(car.fuel), safeText(car.transmission)].filter(Boolean);
  const imageStyle = image ? `style="background-image:url('${escapeAttribute(image)}')"` : "";
  return `<article class="car-card">
    <div class="car-image" ${imageStyle}><span class="car-status">${escapeHtml(status)}</span><strong class="car-price">${formatPrice(car.price)}</strong></div>
    <div class="car-content"><h3 class="car-title">${escapeHtml(safeText(car.title, "Авто з майданчика"))}</h3>
    <div class="car-specs">${(specs.length ? specs : ["Деталі в менеджера"]).map(item => `<span>${escapeHtml(item)}</span>`).join("")}</div>
    <div class="car-actions"><button class="button button-primary details-button" data-car-id="${escapeAttribute(id)}">Детальніше / Бронь</button><a class="button button-outline" href="${MANAGER_URL}" target="_blank" rel="noopener">Написати менеджеру</a></div></div>
  </article>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function matchesPrice(car) {
  const price = Number(car.price) || 0;
  if (activePriceFilter === "under3000") return price < 3000;
  if (activePriceFilter === "3000-10000") return price >= 3000 && price <= 10000;
  if (activePriceFilter === "10000-20000") return price > 10000 && price <= 20000;
  return true;
}

function renderCars() {
  const status = document.getElementById("status-filter").value;
  const filtered = allCars().filter(car => matchesPrice(car) && (status === "all" || car.status === status));
  const grid = document.getElementById("cars-grid");
  grid.innerHTML = filtered.map(cardMarkup).join("");
  document.getElementById("empty-state").hidden = filtered.length !== 0;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 4200);
}

function openDetails(id) {
  const car = allCars().find(item => String(item.id) === id);
  if (!car) return;
  const image = safeText(car.image) || (Array.isArray(car.photos) ? car.photos[0] : "");
  const specs = [car.engine ? `${car.engine} л` : "", safeText(car.fuel), safeText(car.transmission), safeText(car.status)].filter(Boolean);
  document.getElementById("detail-content").innerHTML = `${image ? `<img class="detail-image" src="${escapeAttribute(image)}" alt="${escapeAttribute(safeText(car.title))}">` : ""}
    <p class="eyebrow">SALUTE CARS • DP</p><h2>${escapeHtml(safeText(car.title, "Автомобіль"))} — ${formatPrice(car.price)}</h2>
    <div class="car-specs">${specs.map(item => `<span>${escapeHtml(item)}</span>`).join("")}</div>
    <p class="detail-description">${escapeHtml(safeText(car.description, "Деталі та умови уточнюйте у менеджера."))}</p>
    <a class="button button-primary button-wide" href="${MANAGER_URL}" target="_blank" rel="noopener">Забронювати в Telegram ↗</a>`;
  document.getElementById("detail-modal").showModal();
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key} to localStorage.`, error);
    showToast("Не вдалося зберегти зміни. Перевірте доступне місце у браузері.");
    return false;
  }
}

function renderAdminList() {
  const list = document.getElementById("admin-list");
  list.innerHTML = manualCars.length ? manualCars.map(car => `<div class="admin-item"><span>${escapeHtml(car.title)} · ${formatPrice(car.price)}</span><span class="admin-item-actions"><button class="small-action" data-sold="${escapeAttribute(car.id)}">ПРОДАНО</button><button class="small-action danger" data-delete="${escapeAttribute(car.id)}">Видалити</button></span></div>`).join("") : "<p class='detail-description'>Доданих вручну авто поки немає.</p>";
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не вдалося прочитати файл фото."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Не вдалося відкрити фото."));
      image.onload = () => {
        const maxDimension = 1280;
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("Браузер не підтримує обробку фото."));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function telegramForm(form, message) {
  const data = new FormData(form);
  const details = message(data);
  const url = `${MANAGER_URL}?text=${encodeURIComponent(details)}`;
  window.open(url, "_blank", "noopener");
  showToast("Відкриваємо Telegram — надішліть підготовлене повідомлення менеджеру.");
  form.reset();
}

async function loadCars() {
  try {
    const response = await fetch("cars.json", {cache: "no-store"});
    if (!response.ok) throw new Error(`cars.json returned ${response.status}`);
    const cars = await response.json();
    if (!Array.isArray(cars)) throw new Error("cars.json must contain an array.");
    feedCars = cars;
  } catch (error) {
    console.error("Could not load the Telegram car feed.", error);
    feedCars = [];
    showToast("Не вдалося завантажити каталог. Відкрийте сайт через локальний вебсервер або перевірте cars.json.");
  }
  renderCars();
}

document.querySelectorAll(".filter-chip").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".filter-chip").forEach(item => item.classList.toggle("active", item === button));
  activePriceFilter = button.dataset.price;
  renderCars();
}));
document.getElementById("status-filter").addEventListener("change", renderCars);
document.getElementById("cars-grid").addEventListener("click", event => {
  const button = event.target.closest(".details-button");
  if (button) openDetails(button.dataset.carId);
});
document.querySelectorAll(".modal-close").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
}));
document.querySelector(".owner-open").addEventListener("click", () => document.getElementById("owner-modal").showModal());
document.getElementById("login-form").addEventListener("submit", event => {
  event.preventDefault();
  const password = new FormData(event.currentTarget).get("password");
  const error = document.getElementById("login-error");
  if (password !== "1234") {
    error.hidden = false;
    return;
  }
  error.hidden = true;
  document.getElementById("login-view").hidden = true;
  document.getElementById("admin-view").hidden = false;
  renderAdminList();
});
document.getElementById("logout-button").addEventListener("click", () => {
  document.getElementById("admin-view").hidden = true;
  document.getElementById("login-view").hidden = false;
  document.getElementById("login-form").reset();
  document.getElementById("owner-modal").close();
});
document.getElementById("car-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.getElementById("admin-error");
  const data = new FormData(form);
  try {
    const image = await compressImage(data.get("photo"));
    const car = {id: `manual-${Date.now()}`, title: data.get("title").trim(), price: Number(data.get("price")), engine: Number(data.get("engine")) || "", fuel: data.get("fuel"), status: data.get("status"), image, photos: image ? [image] : [], description: "Додано власником майданчика."};
    manualCars.unshift(car);
    if (!saveStorage(STORAGE_KEY, manualCars)) {
      manualCars.shift();
      return;
    }
    form.reset();
    error.hidden = true;
    renderCars();
    renderAdminList();
    showToast("Авто додано до каталогу.");
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  }
});
document.getElementById("admin-list").addEventListener("click", event => {
  const soldButton = event.target.closest("[data-sold]");
  const deleteButton = event.target.closest("[data-delete]");
  if (soldButton) {
    soldCars.push(soldButton.dataset.sold);
    if (!saveStorage(SOLD_KEY, soldCars)) {
      soldCars.pop();
      return;
    }
  } else if (deleteButton) {
    const id = deleteButton.dataset.delete;
    const previous = manualCars;
    manualCars = manualCars.filter(car => String(car.id) !== id);
    if (!saveStorage(STORAGE_KEY, manualCars)) {
      manualCars = previous;
      return;
    }
  } else return;
  renderCars();
  renderAdminList();
});
document.getElementById("buyout-form").addEventListener("submit", event => {
  event.preventDefault();
  telegramForm(event.currentTarget, data => `Вітаю! Хочу оцінити авто: ${data.get("car")}. Стан: ${data.get("condition")}. Телефон: ${data.get("phone")}.`);
});
document.getElementById("tow-form").addEventListener("submit", event => {
  event.preventDefault();
  telegramForm(event.currentTarget, data => `Потрібен евакуатор. Адреса: ${data.get("location")}. Телефон: ${data.get("phone")}.`);
});
document.querySelector(".menu-toggle").addEventListener("click", event => {
  const nav = document.querySelector(".main-nav");
  const open = nav.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelectorAll(".main-nav a").forEach(link => link.addEventListener("click", () => {
  document.querySelector(".main-nav").classList.remove("open");
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
}));
document.getElementById("year").textContent = new Date().getFullYear();
loadCars();

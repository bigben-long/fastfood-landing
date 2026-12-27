const BURGER_MODEL_URL = "assets/models/burger.glb";

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const model = $("#model");
const visual = $(".visual");
const mode = $("#mode");
const dish = $("#dish");
let featured = 0;
let wantModel = false;
let modelError = false;
let timeout3D;

// EDITABLE: Представление блюда, режимы просмотра и резервная подпись.
function setView(enabled) {
  wantModel = enabled;
  clearTimeout(timeout3D);
  const ready = enabled && model.loaded && !modelError;
  visual.classList.toggle("show-model", !!ready);
  mode.setAttribute("aria-pressed", String(!!ready));
  $("#mode-text").textContent = ready ? "Показать фото" : "Смотреть в 3D";
  $("#loading").hidden = featured !== 0 || (!modelError && (!enabled || ready));
  model.toggleAttribute("auto-rotate", Boolean(ready) && !reduced.matches);
  if (ready) {
    model.dismissPoster();
  } else if (enabled && !modelError) {
    timeout3D = setTimeout(failModel, 15000);
  }
}
function failModel() {
  modelError = true;
  setView(false);
}
model.addEventListener("load", () => {
  modelError = false;
  setView(wantModel);
});
model.addEventListener("error", failModel);
model.setAttribute("src", BURGER_MODEL_URL);
model.setAttribute("loading", "eager");
if (!customElements.get("model-viewer")) {
  const wait = setTimeout(failModel, 15000);
  customElements.whenDefined("model-viewer").then(() => clearTimeout(wait));
}
mode.onclick = () => {
  if (modelError) {
    modelError = false;
    model.removeAttribute("src");
    requestAnimationFrame(() => model.setAttribute("src", BURGER_MODEL_URL));
  }
  setView(!wantModel);
};
const thumbs = all(".picker button");
thumbs.forEach((button, index) => {
  button.onclick = () => {
    featured = index;
    mode.hidden = index !== 0;
    setView(false);
    thumbs.forEach((b) => b.setAttribute("aria-pressed", b === button));
    const img = button.querySelector("img");
    dish.src = img.src;
    dish.alt = img.alt;
    $("#description").textContent = button.dataset.description;
    if (!reduced.matches)
      dish.animate(
        [
          { opacity: 0, scale: 0.91 },
          { opacity: 1, scale: 1 },
        ],
        { duration: 350 },
      );
  };
});

// Кунжут и искры. Учитываем изменения настроек движения без перезагрузки.
const crumbs = $(".crumbs");
function motion() {
  crumbs.replaceChildren();
  model.toggleAttribute("auto-rotate", wantModel && !reduced.matches);
  $(".product").removeAttribute("style");
  if (reduced.matches) return;
  for (let i = 0; i < 128; i++) {
    const seed = document.createElement("i");
    const a = i * 2.4,
      radius = 0.43 + Math.random() ** 2 * 0.3;
    const spark = i % 3 !== 0;
    seed.classList.toggle("spark", spark);
    const size = spark ? 1 + Math.random() * 3 : 2 + Math.random() * 5;
    seed.style.cssText = `left:${50 + Math.cos(a) * radius * 105}%;top:${50 + Math.sin(a) * radius * 92}%;
      --size:${size}px;--angle:${Math.random() * 360}deg;--speed:${3 + Math.random() * 7}s;
      --blur:${i % 7 === 0 ? 2 : 0.3}px;--opacity:${0.35 + Math.random() * 0.65};animation-delay:-${Math.random() * 7}s`;
    crumbs.append(seed);
  }
}
motion();
reduced.addEventListener("change", motion);
$(".hero").addEventListener("pointermove", (e) => {
  if (reduced.matches || e.pointerType !== "mouse" || e.buttons) return;
  $(".product").style.setProperty("--x", (e.clientX / innerWidth - 0.5) * 24 + "px");
  $(".product").style.setProperty("--y", (e.clientY / innerHeight - 0.5) * 18 + "px");
});

// Навигация и появление разделов.
const nav = $("#navigation");
$("#open-nav").onclick = () => nav.showModal();
$("#close-nav").onclick = () => nav.close();
nav.querySelector("nav").onclick = (e) => {
  if (e.target.closest("a")) nav.close();
};
const links = all("header nav a");
function markSection() {
  const nearEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const active = nearEnd
    ? links.at(-1)
    : links.filter((a) => $(a.hash).getBoundingClientRect().top <= innerHeight * 0.4).at(-1);
  links.forEach((a) =>
    a === active ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"),
  );
}
addEventListener("scroll", markSection, { passive: true });
addEventListener("resize", markSection);
markSection();
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      target.classList.remove("pending");
      observer.unobserve(target);
      if (target.matches(".stats") && !reduced.matches) {
        const numbers = all(".stats b").map((el) => [el, Number(el.textContent)]);
        const start = performance.now();
        function tick(now) {
          const progress = Math.min(1, Math.max(0, (now - start) / 1200));
          numbers.forEach(([el, end]) => (el.textContent = Math.round(end * (1 - (1 - progress) ** 3))));
          if (progress < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
    });
  },
  { threshold: 0.02 },
);
all(".reveal,.stats").forEach((el) => {
  if (el.classList.contains("reveal") && el.getBoundingClientRect().top > innerHeight)
    el.classList.add("pending");
  observer.observe(el);
});

// EDITABLE: Меню. Берём текст и цены из разметки карточек.
const cards = all(".card");
const items = cards.map((card) => ({
  name: card.querySelector("h3").textContent,
  desc: card.querySelector("p").textContent,
  keywords: card.dataset.keywords || "",
  price: Number(card.querySelector("strong").textContent.replace(/\D/g, "")),
  src: card.querySelector("img").getAttribute("src"),
}));
$("#more").onclick = function () {
  const expand = this.getAttribute("aria-expanded") !== "true";
  this.setAttribute("aria-expanded", expand);
  this.firstChild.textContent = expand ? "Свернуть меню " : "Полное меню ";
  cards.slice(4).forEach((card) => (card.hidden = !expand));
  if (expand) cards[4].scrollIntoView({ block: "center" });
  else $("#menu").scrollIntoView();
};

// Корзина, поиск и профиль. Данные не отправляются на сервер.
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
const cart = items.map((_, i) => Math.min(99, Math.max(0, parseInt(read("dish-" + i), 10) || 0)));
const panel = $("#panel"),
  content = $("#content");
function openPanel(title) {
  $("#panel-title").textContent = title;
  content.replaceChildren();
  if (!panel.open) panel.showModal();
}
$("#close-panel").onclick = () => panel.close();
panel.onclick = (e) => {
  if (e.target === panel) {
    const rect = panel.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      panel.close();
  }
};
let noticeTimer;
function notify(text) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  noticeTimer = setTimeout(() => ($("#notice").textContent = ""), 1900);
}
function updateCount(bounce = false) {
  const counter = $("#counter");
  counter.textContent = cart.reduce((total, x) => total + x, 0);
  $("#cart").setAttribute("aria-label", "Корзина, товаров " + counter.textContent);
  if (bounce && !reduced.matches)
    counter.animate([{ scale: 1 }, { scale: 1.55 }, { scale: 1 }], { duration: 380 });
}
updateCount();
function change(i, delta) {
  cart[i] = Math.max(0, Math.min(99, cart[i] + delta));
  save("dish-" + i, cart[i]);
  updateCount(true);
}
function row(item, i, search = false) {
  return `<div class="line-item"><img src="${item.src}" alt="${item.name}">
    <span>${item.name}<small>${item.price * (search ? 1 : cart[i])} ₽</small></span>
    <div class="quantity">
      ${search ? "" : `<button data-minus="${i}" aria-label="Убрать одну порцию, ${item.name}">−</button>${cart[i]}`}
      <button data-add="${i}" aria-label="Добавить, ${item.name}">+</button>
    </div></div>`;
}
// EDITABLE: Тексты корзины и оформления.
function showCart() {
  openPanel("Корзина");
  const total = items.reduce((sum, item, i) => sum + item.price * cart[i], 0);
  if (!total) {
    content.innerHTML =
      '<p>Здесь пока пусто. Выберите блюдо в меню.</p><a class="btn" href="#menu">Перейти в меню</a>';
    content.querySelector("a").onclick = () => panel.close();
    return;
  }
  content.innerHTML =
    items.map((item, i) => (cart[i] ? row(item, i) : "")).join("") +
    `<div class="price">Итого <strong>${total} ₽</strong></div><button class="btn" id="checkout">Оформить заказ</button>`;
  $("#checkout").onclick = function () {
    this.remove();
    content.insertAdjacentHTML(
      "beforeend",
      '<p role="status">Демонстрационная корзина. Приём заказов ещё не подключён.</p><button class="btn" id="copy">Скопировать заказ</button>',
    );
    $("#copy").onclick = async function () {
      const summary =
        items
          .map((it, i) => (cart[i] ? it.name + " × " + cart[i] : ""))
          .filter(Boolean)
          .join(", ") +
        ". Итого " +
        total +
        " ₽";
      try {
        await navigator.clipboard.writeText(summary);
        this.textContent = "Заказ скопирован";
      } catch {
        this.replaceWith(summary);
      }
    };
    $("#copy").focus();
  };
}
$("#cart").onclick = showCart;
$("#order").onclick = () => {
  change(featured, 1);
  showCart();
};
document.addEventListener("click", (e) => {
  const control = e.target.closest("[data-add],[data-minus]");
  if (!control) return;
  const id = Number(control.dataset.add ?? control.dataset.minus);
  change(id, control.hasAttribute("data-add") ? 1 : -1);
  if (panel.open) {
    const action = control.hasAttribute("data-add") ? "add" : "minus";
    showCart();
    (content.querySelector(`[data-${action}="${id}"]`) || content.querySelector("button,a")).focus({
      preventScroll: true,
    });
  } else notify(items[id].name + " в корзине");
});
// EDITABLE: Поиск, профиль, подписка.
$("#search").onclick = () => {
  openPanel("Поиск по меню");
  content.innerHTML =
    '<input type="search" aria-label="Поиск по названию и составу" placeholder="Например, чеддер"><div id="results"></div>';
  const input = content.querySelector("input");
  input.oninput = () => {
    const normalize = (value) => value.toLowerCase().replaceAll("ё", "е").trim();
    const words = normalize(input.value).split(/\s+/);
    $("#results").innerHTML =
      items
        .map((it, i) => {
          const haystack = normalize([it.name, it.desc, it.keywords].join(" "));
          return words.every((word) => haystack.includes(word)) ? row(it, i, true) : "";
        })
        .join("") || "<p>Ничего не найдено</p>";
  };
  input.oninput();
  input.focus();
};
$("#account").onclick = () => {
  openPanel("Профиль");
  content.innerHTML =
    '<form><label>Ваше имя<input autocomplete="given-name" maxlength="50" required></label><p>Имя сохранится только в этом браузере.</p><button class="btn">Сохранить</button></form>';
  const input = content.querySelector("input");
  input.value = read("guest") || "";
  input.focus();
  content.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    const ok = save("guest", input.value.trim());
    panel.close();
    notify(ok ? "Имя сохранено" : "Сохранение недоступно");
  };
};
$("#newsletter").onsubmit = function (e) {
  e.preventDefault();
  this.querySelector("small").textContent = "Рассылка пока не подключена. Адрес не отправлен.";
};
all("[data-info]").forEach(
  (b) =>
    (b.onclick = () => {
      openPanel(b.textContent);
      content.append($("#" + b.dataset.info).content.cloneNode(true));
    }),
);
all(".social a").forEach((a) => (a.search = new URLSearchParams({ url: location.href.split("#")[0] })));
$("time").textContent = new Date().getFullYear();

// Карусель с паузой, клавиатурой и жестами.
const carousel = $(".carousel"),
  reviews = all(".review"),
  dots = all("#dots button:not(#pause)");
const pause = $("#pause");
let current = 1,
  paused = reduced.matches,
  pointerX = null;
function slide(index) {
  current = (index + reviews.length) % reviews.length;
  reviews.forEach((el, i) => {
    el.style.order = (i - current + reviews.length + 1) % reviews.length;
    el.classList.toggle("current", current === i);
    dots[i].setAttribute("aria-pressed", i === current);
  });
}
function pauseLabel() {
  pause.textContent = paused ? "▶" : "Ⅱ";
  pause.setAttribute("aria-label", paused ? "Запустить прокрутку" : "Приостановить прокрутку");
}
pause.onclick = () => {
  paused = !paused;
  pauseLabel();
};
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  pauseLabel();
});
pauseLabel();
slide(current);
$("#prev").onclick = () => slide(current - 1);
$("#next").onclick = () => slide(current + 1);
dots.forEach((dot, i) => (dot.onclick = () => slide(i)));
carousel.onkeydown = (e) => {
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    slide(current + (e.key === "ArrowRight" ? 1 : -1));
  }
};
carousel.onpointerdown = (e) => (pointerX = e.clientX);
carousel.onpointercancel = () => (pointerX = null);
carousel.onpointerup = (e) => {
  if (pointerX !== null && Math.abs(e.clientX - pointerX) > 45)
    slide(current + (e.clientX < pointerX ? 1 : -1));
  pointerX = null;
};
setInterval(() => {
  if (!paused && !document.hidden && !carousel.matches(":hover,:focus-within") && !panel.open && !nav.open)
    slide(current + 1);
}, 5000);

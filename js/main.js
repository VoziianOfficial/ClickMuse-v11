const c = window.agency,
  $ = (s, p = document) => p.querySelector(s),
  all = (s, p = document) => [...p.querySelectorAll(s)];
const escapeHTML = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const configuredLink = (entries, label, file, index) =>
  entries[label] ??
  Object.entries(entries).find(([, url]) => url.split(/[?#]/)[0] === file)?.[1] ??
  Object.values(entries)[index] ??
  file;
const navigation = Object.fromEntries(
  ["About", "Services", "Team", "Reviews", "Pricing", "Contact"].map((label, index) => [
    label.toLowerCase(),
    c.links[label] ??
      Object.values(c.links).find((url) => url.endsWith("#" + label.toLowerCase())) ??
      Object.values(c.links)[index] ??
      "index.html#" + label.toLowerCase(),
  ]),
);
const serviceIds = ["google", "meta", "creative"];
const serviceNames = ["Google Ads", "Meta Ads", "Creative Studio"];
const serviceRoutes = Object.fromEntries(
  serviceIds.map((id, i) => [id, configuredLink(c.services, serviceNames[i], id + ".html", i)]),
);
const serviceLabels = serviceNames.map((label, i) =>
  Object.entries(c.services).find(([name, url]) => name === label || url === serviceRoutes[serviceIds[i]])?.[0] ?? label,
);
const service = $("main").dataset.service;
const home = !!$("#about"),
  motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
const page =
  location.pathname
    .split("/")
    .pop()
    .replace(/\.html$/, "") || "index";
const pageTitle = c.pageTitles[page] || document.title;
document.title = c.tabTitle.replace(/\{page\}|\{name\}/g, (token) => token === "{page}" ? pageTitle : c.name);
$("link[rel=icon]").href = c.favicon;
const brand =
  '<a class="brand" href="index.html"><img alt="" src="' + escapeHTML(c.logo) + '"><span data-name></span></a>';
const links = (obj) =>
  Object.entries(obj)
    .map(([label, url]) => `<a href="${escapeHTML(url)}">${escapeHTML(label)}</a>`)
    .join("");
const dots = '<div class="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
$("header").innerHTML =
  `<div class="bar">${brand}<nav id="nav">${links(c.links)}${dots}</nav><a class="btn" href="${escapeHTML(navigation.contact)}">Let’s Talk</a><button class="menu" aria-label="Menu" aria-controls="mobileMenu" aria-haspopup="dialog" aria-expanded="false"></button></div>`;
$("footer").innerHTML =
  `<div class="foot"><div>${brand}<p></p><a class="mail"></a><p></p></div><div>${links(c.links)}</div><div>${links(c.legal)}</div></div><div class="fine"><span>© ${new Date().getFullYear()} <span data-company></span></span><p></p></div>`;
$(".foot p").textContent = c.footer;
$(".foot p:last-child").textContent = c.address;
$(".fine p").textContent = c.disclaimer;
all("[data-name]").forEach((n) => (n.textContent = c.name));
all(".mail").forEach((n) => {
  n.href = "mailto:" + c.email.trim();
  n.textContent = c.email.trim();
});
document.body.insertAdjacentHTML(
  "beforeend",
  `<aside hidden><span>We use <a href="${escapeHTML(configuredLink(c.legal, "Cookie Policy", "cookies.html", 2))}">local storage</a>.</span><button>OK</button></aside><div class="loader">${dots}</div>`,
);
const notice = $("aside"),
  key = "studio-policy-v1";
try {
  notice.hidden = !!localStorage.getItem(key);
} catch {
  notice.hidden = false;
}
$("aside button").onclick = () => {
  notice.hidden = true;
  try {
    localStorage.setItem(key, "1");
  } catch {}
};
$(".reset")?.addEventListener("click", () => {
  try {
    localStorage.removeItem(key);
  } catch {}
  notice.hidden = false;
});
const imageObserver = new IntersectionObserver(
  (records) => {
    for (const { target, isIntersecting } of records) {
      if (!isIntersecting) continue;
      imageObserver.unobserve(target);
      target.loading = "eager";
      target.decode?.().catch(() => {});
    }
  },
  { rootMargin: "1400px 0px" },
);
all("main img[loading=lazy]").forEach((img) => imageObserver.observe(img));
const compact = matchMedia("(max-width:1100px), (pointer:coarse) and (max-width:1366px)");
const trigger = $(".menu"),
  drawer = document.createElement("dialog");
drawer.id = "mobileMenu";
drawer.setAttribute("aria-label", "Main menu");
document.body.append(drawer);
let menuClosing = null,
  menuScroll = null;
function restoreMenuScroll() {
  if (!menuScroll) return;
  const root = document.documentElement,
    behavior = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  window.scrollTo(menuScroll.x, menuScroll.y);
  root.style.scrollBehavior = behavior;
}
function menu(open) {
  if (open) {
    menuClosing?.cancel();
    if (!drawer.open) {
      menuScroll = { x: window.scrollX, y: window.scrollY };
      document.documentElement.classList.add("menuActive");
      drawer.showModal();
      drawer.scrollTop = 0;
      restoreMenuScroll();
      void drawer.offsetWidth;
    }
    drawer.classList.add("is-visible");
    trigger.setAttribute("aria-expanded", "true");
    return Promise.resolve(false);
  }
  if (menuClosing) return menuClosing.promise;
  if (!drawer.open) return Promise.resolve(true);
  const close = () => {
    drawer.close();
    document.documentElement.classList.remove("menuActive");
    trigger.setAttribute("aria-expanded", "false");
    trigger.focus({ preventScroll: true });
    restoreMenuScroll();
    menuScroll = null;
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawer.classList.remove("is-visible");
    close();
    return Promise.resolve(true);
  }
  let resolve;
  const promise = new Promise((done) => (resolve = done));
  const cleanup = () => {
    clearTimeout(timeout);
    drawer.removeEventListener("transitionend", onEnd);
    drawer.classList.remove("is-closing");
    menuClosing = null;
  };
  const finish = () => {
    cleanup();
    close();
    resolve(true);
  };
  const onEnd = (event) => {
    if (event.target === drawer && !event.pseudoElement && event.propertyName === "opacity") finish();
  };
  const timeout = setTimeout(finish, 400);
  menuClosing = {
    promise,
    cancel() {
      cleanup();
      resolve(false);
    },
  };
  drawer.addEventListener("transitionend", onEnd);
  drawer.classList.add("is-closing");
  drawer.classList.remove("is-visible");
  return promise;
}
trigger.onclick = () => menu(true);
drawer.oncancel = (e) => {
  e.preventDefault();
  menu(false);
};
compact.onchange = () => {
  menu(false);
  dropdown(false);
};
const drawings = [
  '<path d="M12 51 32 14" stroke="#fbbc04" stroke-width="17"/><path d="M32 14 53 51" stroke="#4285f4" stroke-width="17"/><circle cx="12" cy="51" r="9" fill="#34a853"/>',
  '<path d="M32 32C11 -2 -1 51 12 51S36 14 46 14 64 51 52 51 39 40 32 32Z" stroke="#117aff" stroke-width="8"/>',
  '<rect x="3" y="12" width="58" height="41" rx="13" fill="#ff4139"/><path fill="white" d="M26 21 45 32 26 43Z"/>',
  '<circle cx="26" cy="26" r="19" stroke="#4285f4" stroke-width="9"/><path d="m41 41 15 15" stroke="#34a853" stroke-width="10"/><path d="M11 14Q23 0 39 12" stroke="#ef4335" stroke-width="9"/>',
  '<path fill="#4285f4" d="M5 9H59V47H32L14 60V47H5Z"/><path stroke="white" stroke-width="5" d="M17 22H47M17 33H36"/><circle fill="#ffbe14" cx="52" cy="13" r="10"/>',
  '<path fill="#ffcd27" d="M6 57 10 39 43 6 59 22 26 55Z"/><path fill="#2879ff" d="M6 57 10 39 26 55Z"/><path stroke="#f24b40" stroke-width="12" d="m41 11 13 13"/>',
  '<path fill="#53be80" d="M6 18H58L61 59H3Z"/><path stroke="#4285f4" stroke-width="6" d="M20 24V16A12 12 0 0 1 44 16V24"/><path fill="#ffdf32" d="M25 29 44 39 25 50Z"/>',
  '<rect x="6" y="6" width="52" height="52" rx="14" fill="#ff5d70"/><circle cx="32" cy="32" r="14" stroke="white" stroke-width="5"/><circle cx="48" cy="16" r="4" fill="#ffe448"/>',
  '<path fill="#4285f4" d="M31 31H3A14 14 0 0 1 31 31"/><path fill="#ea4335" d="M33 31V3A14 14 0 0 1 33 31"/><path fill="#fbbc04" d="M33 33H61A14 14 0 0 1 33 33"/><path fill="#34a853" d="M31 33V61A14 14 0 0 1 31 33"/>',
  '<path fill="#437ff8" d="M32 2 58 11Q60 47 32 62 4 47 6 11Z"/><path stroke="white" stroke-width="7" d="m19 30 9 9 17-17"/>',
  '<path fill="#4285f4" d="M10 3H40L55 18V61H10Z"/><path fill="#90beff" d="M40 3V19H55"/><path stroke="white" stroke-width="4" d="M21 29H44M21 39H44M21 49H34"/>',
  '<path fill="#ffba21" d="M36 3Q36 25 60 25C69 66 8 77 3 35Q3 3 36 3"/><g fill="#522e27"><circle cx="21" cy="23" r="5"/><circle cx="38" cy="42" r="6"/><circle cx="18" cy="42" r="4"/></g>',
  '<path d="M50 14A24 24 0 0 0 12 20" stroke="#ea4335" stroke-width="12"/><path d="M12 20Q5 32 12 44" stroke="#fbbc04" stroke-width="12"/><path d="M12 44Q25 65 48 50" stroke="#34a853" stroke-width="12"/><path d="M48 50Q57 44 56 32H34" stroke="#4285f4" stroke-width="12" stroke-linecap="butt"/>',
  '<rect x="3" y="6" width="57" height="42" rx="6" fill="#4785ff"/><path stroke="#eff422" stroke-width="5" d="m13 34 12-11 9 5 15-13"/><path d="M22 56h20" stroke="#121321" stroke-width="6"/>',
  '<path d="M4 13h56v42H4z" fill="#ffb31c"/><path d="M5 10 54 3" stroke="#27243c" stroke-width="9"/><path fill="#fff" d="M26 23 43 34 26 45Z"/>',
  '<g stroke-width="9" transform="rotate(-45 32 32)"><rect x="-2" y="19" width="32" height="26" rx="13" stroke="#ee4944"/><rect x="34" y="19" width="32" height="26" rx="13" stroke="#4478fe"/><path stroke="#ffbb00" d="M21 32H43"/></g>',
  '<g fill="#35ae70"><circle cx="20" cy="21" r="13"/><path d="M0 56Q2 34 20 36T40 56Z"/></g><g fill="#467dfa"><circle cx="45" cy="25" r="10"/><path d="M30 56Q29 36 45 38T62 56Z"/></g>',
  '<path fill="#5069f5" d="M2 28 62 3 42 60 28 40 14 49 15 34Z"/><path fill="#fff" d="M15 34 56 9 28 40 14 49Z"/>',
  '<path stroke="#ffb626" stroke-width="11" d="M10 52V43M30 52V28M50 52V10"/>',
  '<circle cx="29" cy="35" r="24" stroke="#5069f5" stroke-width="6"/><circle cx="29" cy="35" r="13" stroke="#ff6152" stroke-width="5"/><path d="M29 35 55 9M46 18V7M46 18H58" stroke="#151525" stroke-width="5"/>',
  '<rect x="3" y="12" width="56" height="42" rx="9" fill="#39ad73"/><rect x="34" y="25" width="29" height="18" rx="6" fill="#ffce30"/><circle cx="44" cy="34" r="4" fill="white"/>',
];
const models = [16, 19, 18, 20, 13, 3, 4, 5, 6, 9, 10, 11, 14, 15, 17, 2];
const art = (i) =>
  models.includes(i)
    ? `<svg class="art model" viewBox="0 0 180 180" aria-hidden="true"><image href="icons/art-${i}.webp" width="180" height="180"/></svg>`
    : `<svg class="art" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke-linecap="round">${drawings[i]}</svg>`;
const serviceLinks = Object.entries(c.services);
drawer.innerHTML = `<div class="drawerBody">
<div class="drawerTop">${brand}<button type="button" class="dismiss" aria-label="Close menu" autofocus></button></div>
<div class="drawerContent">
<div class="drawerLinks">${links(c.links)}</div>
<div class="drawerServices">${serviceLinks.map(([label, url], i) => '<a href="' + escapeHTML(url) + '">' + art([0, 1, 5][i] ?? 5) + escapeHTML(label) + "</a>").join("")}</div></div>
<div class="drawerBottom"><a class="mail"></a>${dots}</div>
<div class="menuSearch" aria-hidden="true"><img class="art" src="icons/menu-search.webp" alt="">${art(3)}</div>
<div class="menuAds" aria-hidden="true"><img class="art" src="icons/menu-ads.webp" alt=""><i></i><i></i></div></div>`;
$(".dismiss").onclick = () => menu(false);
$(".drawerTop [data-name]").textContent = c.name;
$(".drawerBottom .mail").textContent = c.email.trim();
$(".drawerBottom .mail").href = "mailto:" + c.email.trim();
$("[data-company]").textContent = c.company.replaceAll("{name}", () => c.name);
const routes = {
  "google.html": serviceRoutes.google,
  "meta.html": serviceRoutes.meta,
  "creative.html": serviceRoutes.creative,
  "privacy.html": configuredLink(c.legal, "Privacy Policy", "privacy.html", 0),
  "terms.html": configuredLink(c.legal, "Terms of Use", "terms.html", 1),
  "cookies.html": configuredLink(c.legal, "Cookie Policy", "cookies.html", 2),
};
function route(url) {
  const [, file, query, hash] = url.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);
  const section = hash?.slice(1);
  const navTarget = (!file || file === "index.html") && !(service && !file && section === "pricing")
    ? navigation[section]
    : null;
  const target = navTarget || routes[file];
  if (!target) return url;
  const result = new URL(target, location.href);
  if (query)
    for (const [key, value] of new URLSearchParams(query)) result.searchParams.set(key, value);
  if (hash && !navTarget) result.hash = hash;
  return result.href;
}
all("main a[href]").forEach((a) => {
  const original = a.getAttribute("href");
  const serviceIndex = serviceIds.findIndex((id) => original.split(/[?#]/)[0] === id + ".html");
  if (serviceIndex >= 0 && a.matches(".service")) $("h3", a).textContent = serviceLabels[serviceIndex];
  a.href = route(original);
});
all("[data-art]").forEach((n) => (n.innerHTML = art(+n.dataset.art)));
all(".cube").forEach((cube) => {
  const face = $(".face", cube),
    side = $(".side", cube),
    rotation = document.createElement("div"),
    back = face.cloneNode(true),
    left = side.cloneNode(true);
  rotation.className = "cube-rotation";
  back.classList.add("cube-back");
  left.classList.add("cube-left");
  back.setAttribute("aria-hidden", "true");
  left.setAttribute("aria-hidden", "true");
  rotation.append(face, side, back, left);
  cube.append(rotation);
});
const group = document.createElement("div");
group.className = "group";
const serviceLink = all("nav a").find((a) => a.getAttribute("href") === navigation.services);
serviceLink?.before(group);
if (serviceLink) group.append(serviceLink);
group.insertAdjacentHTML(
  "beforeend",
  `<div class="dropdown">${serviceLinks.map(([label, url], i) => '<a href="' + escapeHTML(url) + '">' + art([0, 1, 5][i] ?? 5) + escapeHTML(label) + "</a>").join("")}</div>`,
);
function dropdown(show) {
  group.classList.toggle("expanded", show);
  serviceLink?.setAttribute("aria-expanded", show);
}
group.onmouseenter = () => {
  if (!compact.matches) dropdown(true);
};
group.onmouseleave = () => {
  if (!compact.matches) dropdown(false);
};
serviceLink?.setAttribute("aria-expanded", "false");
if (serviceLink) serviceLink.onfocus = () => {
  if (!compact.matches) dropdown(true);
};
group.onfocusout = (e) => {
  if (!group.contains(e.relatedTarget)) dropdown(false);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") dropdown(false);
});
document.addEventListener("click", (e) => {
  if (!group.contains(e.target) || e.target.closest("a")) dropdown(false);
});
$(".bar .brand").insertAdjacentHTML(
  "afterend",
  '<div class="motif" aria-hidden="true"><i></i><i></i><i></i><i></i></div>',
);
$(".foot").insertAdjacentHTML("afterend", '<div class="stripe"></div>');
if (home) {
  all(".service").forEach((a, i) => $("h3", a).insertAdjacentHTML("afterbegin", art([3, 4, 8][i])));
  all("#team article").forEach((a, i) => {
    a.className = "member m" + i;
    a.dataset.label = ["Creative", "Search", "Social", "Insights"][i];
  });
  all("#pricing article").forEach((a, i) => $("h3", a).insertAdjacentHTML("beforeend", art([5, 0, 8][i])));
  $("#contact>div").insertAdjacentHTML(
    "afterbegin",
    '<div class="mailart">' + art(4) + art(3) + art(2) + "</div>",
  );
  const contours = [
    '<path d="M21 127 83 21Q99 -1 116 24L178 129Q183 146 166 157Q145 166 134 147L98 85 60 150Q50 164 30 157Q12 148 21 127Z M84 21 131 143"/><circle cx="41" cy="138" r="21"/>',
    '<rect x="5" y="29" width="186" height="119" rx="32"/><path d="M81 61 133 89 81 116Z"/>',
    '<circle cx="80" cy="76" r="60"/><circle cx="80" cy="76" r="45"/><path d="M129 111 183 161Q193 177 170 178L113 126 M48 78Q50 50 76 48"/>',
    '<path d="M4 123C22 23 48 18 98 88S174 166 178 122C177 68 147 16 103 83S7 186 4 123Z"/>',
  ];
  $(".band").insertAdjacentHTML(
    "afterbegin",
    '<div class="outlines" aria-hidden="true">' +
      contours.map((d) => '<svg viewBox="0 0 200 190">' + d + "</svg>").join("") +
      "</div>",
  );
  const motifs = [
    '<circle cx="87" cy="96" r="71"/><circle cx="87" cy="96" r="47"/><circle cx="87" cy="96" r="21"/><path d="M87 96 167 16M144 39V19L163 2 165 21 186 24 164 41Z"/>',
    '<path d="M13 92 87 66 153 18 Q173 78 164 147L98 117 30 134Q9 131 13 92ZM49 130 72 169 99 161 79 122M87 66 98 117M35 85 46 130M174 51 193 32M179 83 198 80M177 111 195 121"/>',
    '<path d="M23 154H179M32 137V98H61V137ZM83 137V72H112V137ZM134 137V44H163V137ZM16 79Q111 60 146 9M113 12 146 9 147 36"/>',
    '<path d="M31 20 57 155 85 120 118 174 145 157 111 104 154 94ZM89 36 109 10M117 57 151 45M11 68 3 90"/>',
  ];
  $("#benefits").insertAdjacentHTML(
    "afterbegin",
    '<div class="outlines" aria-hidden="true">' +
      motifs.map((d) => '<svg viewBox="0 0 200 190">' + d + "</svg>").join("") +
      "</div>",
  );
  all(".outlines svg>*").forEach((el) => el.setAttribute("pathLength", "1"));
  $("#process .faq").closest("section").classList.add("process");
}

$(".loader").innerHTML =
  '<div class="loadingMark">' + art(12) + "<div>" + "<i></i>".repeat(4) + "</div></div><b></b>";
function transitionTo(a) {
  const loader = $(".loader");
  $("b", loader).textContent = a.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
  loader.classList.add("on");
  setTimeout(() => location.assign(a.href), 320);
}
all("a").forEach((a) => {
  if (home && a.origin === location.origin && a.pathname === new URL("index.html", location.href).pathname && !a.search && a.hash)
    a.href = a.hash;
  a.addEventListener("click", (e) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      a.target ||
      a.hasAttribute("download")
    ) {
      menu(false);
      return;
    }
    const changePage =
      motion &&
      a.pathname.endsWith(".html") &&
      a.pathname !== location.pathname &&
      a.origin === location.origin;
    if (drawer.open && drawer.contains(a)) {
      e.preventDefault();
      menu(false).then((closed) => {
        if (!closed) return;
        if (changePage) transitionTo(a);
        else location.assign(a.href);
      });
      return;
    }
    menu(false);
    if (!changePage) return;
    e.preventDefault();
    transitionTo(a);
  });
});
addEventListener("pageshow", () => $(".loader").classList.remove("on"));
if (home) {
  const ticker = [
    ...serviceLabels,
    "Google Shopping",
    "Instagram Reels",
    "YouTube Ads",
  ];
  $(".ticker div").innerHTML = (
    "<span>" +
    ticker.map((t, i) => "<b>" + art([0, 1, 5, 6, 7, 2][i]) + escapeHTML(t) + "</b>").join("") +
    "</span>"
  ).repeat(3);
  const form = $("form"),
    status = $("[role=status]"),
    send = $("form button");
  $("#contact h2").textContent = c.collaboration.title;
  $("#contact p").textContent = c.collaboration.text;
  c.form.topics.forEach((t) => form.elements.topic.add(new Option(t, t)));
  form.action = c.form.endpoint;
  form.elements.message.placeholder = c.form.placeholder;
  send.textContent = c.form.button;
  const params = new URLSearchParams(location.search),
    requested = params.get("service"),
    idx = params.get("plan");
  const chosen = {
    google: ["Search Start", "Shopping", "Full Funnel"],
    meta: ["Social Start", "Reels Growth", "Social Scale"],
    creative: ["Still Set", "Motion Kit", "Studio Plus"],
  }[requested];
  if (Array.isArray(chosen) && /^[012]$/.test(idx)) {
    form.elements.topic.value = c.form.topics[["google", "meta", "creative"].indexOf(requested)];
    if (!form.elements.message.value)
      form.elements.message.value = "I’m interested in the " + chosen[idx] + " plan. ";
  }
  all(".plan").forEach(
    (a, i) =>
      (a.onclick = (e) => {
        if (e.defaultPrevented) return;
        const field = form.elements.message;
        if (!field.value || /^I’m interested in the (Starter|Growth|Studio) plan\. $/.test(field.value))
          field.value = "I’m interested in the " + $("h3", a.parentElement).textContent + " plan. ";
      }),
  );
  form.oninput = () => (status.textContent = "");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    if (!form.reportValidity()) return;
    if (!form.elements.name.value.trim() || !form.elements.message.value.trim()) {
      status.textContent = c.form.validation;
      return;
    }
    send.disabled = true;
    send.textContent = c.form.sending;
    status.textContent = "";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const r = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        signal: controller.signal,
      });
      if (!r.ok || (await r.json()).ok !== true) throw Error();
      form.reset();
      status.textContent = c.form.success;
    } catch {
      status.textContent = c.form.error;
    } finally {
      clearTimeout(timeout);
      send.disabled = false;
      send.textContent = c.form.button;
    }
  };
}
if (home || service) {
  if (service)
    all("#pricing article").forEach((a, i) =>
      $("h3", a).insertAdjacentHTML(
        "beforeend",
        art({ google: [3, 6, 0], meta: [1, 2, 16], creative: [5, 14, 8] }[service][i]),
      ),
    );
  all("[data-price]").forEach(
    (el) =>
      (el.textContent = "$" + Number((service ? c.servicePrices[service] : c.prices)[Number(el.dataset.price)]).toLocaleString("en-US")),
  );
  const example = {
    google: [
      ["Broad keywords", "Coffee makers for sale", "Browse all brewing equipment"],
      ["Product search", "Ceramic pour-over set", "See the dripper and glass server"],
      "$3,600 spent",
      ["$7,200 revenue", "$12,960 revenue"],
      [
        ["Orders", "90", "162", "+80%"],
        ["Cost per order", "$40", "$22.22", "\u221244%"],
        ["Return on ad spend", "2\u00d7", "3.6\u00d7", "+80%"],
      ],
    ],
    meta: [
      ["Studio gear", "Visit our Pilates studio", "View the timetable"],
      ["Local offer", "Your first Pilates class", "Book a Saturday trial session"],
      "$2,400 spent",
      ["40 trial bookings", "90 trial bookings"],
      [
        ["Leads", "120", "200", "+67%"],
        ["Cost per booking", "$60", "$26.67", "\u221256%"],
        ["Booking rate", "33.3%", "45%", "+35%"],
      ],
    ],
    creative: [
      ["Pack shot", "Daily face cream", "Explore skincare"],
      ["Texture detail", "A touch of citrus", "See the whipped texture up close"],
      "100K views each",
      ["1,200 clicks", "2,100 clicks"],
      [
        ["Click rate", "1.2%", "2.1%", "+75%"],
        ["Cost per click", "$1.40", "$0.80", "\u221243%"],
        ["Cart additions", "96", "189", "+97%"],
      ],
    ],
  }[service];
  const buttons = all(".switch button");

  const chart = $(".comparison");
  const amount = (v) => parseFloat(v.replace("$", ""));
  chart.innerHTML =
    '<div class="summary"><b></b><em>' +
    (example?.[2] || "$6,000 spent") +
    "</em></div>" +
    (
      example?.[4] || [
        ["Orders", "100", "240", "+140%"],
        ["Cost per order", "$60", "$25", "−58%"],
        ["Return on ad spend", "2.1×", "5.04×", "+140%"],
      ]
    )
      .map(
        ([label, a, b, delta], j) =>
          `<div class="pair"><b>${label}</b><small>${delta}</small><div class="lanes">${[a, b].map((val, i) => `<div class="lane"><span>${i ? "After" : "Before"}</span><i style="--level:${Math.round((amount(val) / Math.max(amount(a), amount(b))) * 100)}%"></i><strong>${val}</strong></div>`).join("")}</div></div>`,
      )
      .join("");
  function compare(i) {
    if (chart.dataset.period === String(i)) return;
    chart.dataset.period = i;
    $(".compare").dataset.phase = i;
    $(".sampleAd small").textContent = example ? example[i][0] : i ? "Targeted search" : "Broad search";
    $(".sampleAd strong").textContent = example
      ? example[i][1]
      : i
        ? "Trail shoes with extra grip"
        : "Shoes for sale";
    $(".sampleAd span").textContent = example
      ? example[i][2]
      : i
        ? "Explore trail shoes in your size"
        : "Browse all products";
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    $(".summary b").textContent = example ? example[3][i] : i ? "$30,240 revenue" : "$12,600 revenue";
    if (motion)
      $(".summary b").animate(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 280 },
      );
  }
  buttons.forEach((b, i) => {
    b.onmouseenter = b.onfocus = b.onclick = () => compare(i);
  });
  compare(1);
  const mobile = matchMedia("(max-width:740px)");
  all("#services,#pricing").forEach((s) => {
    const rail = $(".three", s),
      title = $("h2", s),
      heading = document.createElement("div");
    heading.className = "heading";
    title.before(heading);
    heading.append(title);
    heading.insertAdjacentHTML(
      "beforeend",
      '<div class="controls"><button aria-label="Previous slide"></button><button aria-label="Next slide"></button></div>',
    );
    s.classList.add("slider", "responsive");
    rail.classList.add("track");
  });
  all(".slider").forEach((s) => {
    const rail = $(".track", s);
    const viewport = document.createElement("div");
    viewport.className = "viewport";
    rail.before(viewport);
    viewport.append(rail);
    let x,
      y,
      busy = false,
      drag = false;
    let timer;
    function restart() {
      if (s.id !== "reviews" || !motion) return;
      clearInterval(timer);
      timer = setInterval(() => {
        if (!document.hidden && !drawer.open && !s.classList.contains("paused") && !rail.matches(":active"))
          slide(1);
      }, 4000);
    }
    restart();
    function slide(dir) {
      if (s.id === "team" && innerWidth > 960) return;
      restart();
      if (busy || (s.classList.contains("responsive") && !mobile.matches)) return;
      busy = true;
      const d = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
      if (dir < 0) rail.prepend(rail.lastElementChild);
      const animation = rail.animate(
        [
          { transform: "translateX(" + (dir > 0 ? 0 : -d) + "px)" },
          { transform: "translateX(" + (dir > 0 ? -d : 0) + "px)" },
        ],
        { duration: motion ? 480 : 1, easing: "cubic-bezier(.22,.72,.19,1)" },
      );
      animation.onfinish = () => {
        if (dir > 0) rail.append(rail.firstElementChild);
        busy = false;
      };
    }
    all("button", s).forEach((b, i) => (b.onclick = () => slide(i ? 1 : -1)));
    rail.onpointerdown = (e) => {
      drag = false;
      x = e.clientX;
      y = e.clientY;
      e.target.setPointerCapture(e.pointerId);
    };
    rail.addEventListener(
      "click",
      (e) => {
        if (drag && e.detail) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true,
    );
    rail.onpointercancel = () => {
      drag = false;
    };
    rail.onpointerup = (e) => {
      if (Math.abs(x - e.clientX) > Math.max(32, Math.abs(y - e.clientY))) {
        drag = true;
        slide(x > e.clientX ? 1 : -1);
      }
    };
    rail.ondragstart = () => false;
  });
}
if (home) {
  const canvas = $("canvas"),
    ctx = canvas.getContext("2d");
  let active = false,
    last = 0;
  function wave(t) {
    const phase = t / 900;
    for (let i = 0; i < 560; i += 4) {
      const k = (i / 560) * Math.PI * 4 + phase;
      const y = 135 + 70 * Math.sin(k);
      ctx.fillStyle =
        "rgb(" + Math.round(222 + 33 * Math.cos(k)) + "," + Math.round(221 + 31 * Math.cos(k)) + ",5)";
      ctx.beginPath();
      ctx.ellipse(i, y, 48, 57, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function frame(t) {
    if (!active) return;
    if (!drawer.open && t - last >= 32) {
      ctx.clearRect(0, 0, 560, 270);
      wave(t);
      last = t;
    }
    requestAnimationFrame(frame);
  }
  wave(0);
  if (motion)
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !active) {
        active = true;
        requestAnimationFrame(frame);
      } else if (!entry.isIntersecting) active = false;
    }).observe(canvas);
}
const end = $(".end article");
if (end) {
  end.insertAdjacentHTML(
    "beforeend",
    '<div class="orbit" aria-hidden="true">' +
      art({ google: 0, meta: 1, creative: 8 }[service] ?? 12) +
      "<i></i><i></i><i></i></div>",
  );
}
const spotlights = {
  google: [
    [
      "google-shot-0",
      "Search",
      "From query to order",
      "Group search terms by intent and send each group to its own landing page.",
    ],
    [
      "google-shot-1",
      "Local",
      "Directions to the store",
      "Show the nearest location on Google Maps when shoppers search nearby.",
    ],
    [
      "google-shot-2",
      "Search",
      "A closer look at queries",
      "Review the words people actually use and exclude searches that never lead to sales.",
    ],
    [
      "google-shot-3",
      "Local",
      "Open for business",
      "Match local ads to the opening hours in your Google Business Profile.",
    ],
    [
      "google-shot-4",
      "Video",
      "A six-second intro",
      "Test whether a sound cue or a product close-up gets more viewers to stay.",
    ],
    [
      "google-shot-5",
      "Shopping",
      "A price that matches",
      "Sync sale prices in Merchant Center with the price at checkout.",
    ],
    [
      "google-shot-6",
      "Search",
      "Brand or discovery?",
      "Separate searches for your name from searches for the products you sell.",
    ],
    [
      "google-shot-7",
      "Shopping",
      "Beyond the first click",
      "Compare product views and purchases in Google Analytics to find checkout friction.",
    ],
    [
      "google-shot-8",
      "Shopping",
      "Ready to ship",
      "Promote available sizes and pause items as soon as they sell out.",
    ],
  ],
  meta: [
    [
      "meta-shot-0",
      "Reels",
      "A vertical cut",
      "Reframe a YouTube demo for Instagram Reels and keep captions clear of the controls.",
    ],
    [
      "meta-shot-1",
      "Stories",
      "A three-frame story",
      "Select three photos from a shared album to show a product in use.",
    ],
    [
      "meta-shot-2",
      "Feed",
      "A carousel from one shoot",
      "Organize product angles in Drive and test which image earns the first swipe.",
    ],
    [
      "meta-shot-3",
      "Leads",
      "A faster reply",
      "Route new Meta lead alerts to Gmail so the team can follow up while interest is fresh.",
    ],
    [
      "meta-shot-4",
      "Reels",
      "One clip, two openings",
      "Adapt a short video for Reels and compare a question with a product reveal.",
    ],
    [
      "meta-shot-5",
      "Feed",
      "A familiar voice",
      "Record a founder introduction and add captions for people watching on mute.",
    ],
    [
      "meta-shot-6",
      "Leads",
      "From form to calendar",
      "Offer a booking slot after signup and compare appointments with form submissions.",
    ],
    [
      "meta-shot-7",
      "Stories",
      "The detail shot",
      "Use a close-up to answer a common question before showing the product link.",
    ],
    [
      "meta-shot-8",
      "Feed",
      "After the tap",
      "Tag each Meta ad link so Google Analytics can separate visits by creative.",
    ],
  ],
  creative: [
    [
      "creative-shot-0",
      "Stills",
      "A clean studio setup",
      "Use one soft light and a quiet backdrop to keep the brand mark in focus.",
    ],
    [
      "creative-shot-1",
      "Motion",
      "The opening frame",
      "Start a YouTube ad with the product in motion and cut straight to the benefit.",
    ],
    [
      "creative-shot-2",
      "Detail",
      "Through the lens",
      "Use a tight crop to show how the camera sits against the phone body.",
    ],
    [
      "creative-shot-3",
      "Detail",
      "Color cues",
      "Carry the same four colors through the shoot so every crop feels connected.",
    ],
    [
      "creative-shot-4",
      "Stills",
      "Choosing the hero shot",
      "Compare a wide shot with a close-up at the size viewers will actually see.",
    ],
    [
      "creative-shot-5",
      "Motion",
      "A cut for every screen",
      "Edit the same footage for YouTube pre-roll and vertical Shorts.",
    ],
    [
      "creative-shot-6",
      "Layouts",
      "A shared asset library",
      "Group approved crops by placement in Drive so the right file is easy to find.",
    ],
    [
      "creative-shot-7",
      "Detail",
      "Shape and shadow",
      "Use soft side lighting to bring out the raised edge of a circular mark.",
    ],
    [
      "creative-shot-8",
      "Layouts",
      "Preview before launch",
      "Check the headline and product crop together in each Google Ads placement.",
    ],
  ],
};
if ($(".portfolio")) {
  const entries = spotlights[service] || [
    ["sprint", "Retail", "Running shoes", "Match trail shoe searches to a page filtered by terrain and fit."],
    [
      "call",
      "Social",
      "The first frame",
      "Open with an unexpected prop and test two different calls to action.",
    ],
    ["citrus", "Video", "Summer launch", "Cut a six-second product demo around the first splash."],
    ["drive", "Search", "Weekend escapes", "Group local searches by destination and trip length."],
    ["scent", "Retail", "Fragrance edits", "Build product sets for discovery kits and full-size bottles."],
    [
      "record",
      "Video",
      "A record in motion",
      "Sync the opening shot to the needle drop and test silent captions.",
    ],
    ["shop", "Search", "Shopping feeds", "Add color, size and availability to the product listing."],
    ["insta", "Social", "Story sequence", "Lead with the product in use, then show a customer question."],
    ["camera", "Video", "Studio sessions", "Compare a close-up and a wide shot with the same headline."],
  ];
  let current = 0;
  const reel = $(".circles"),
    topics = $(".topics"),
    portfolio = reel.closest(".portfolio"),
    caption = $(".caption", portfolio),
    reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let autoplayTimer,
    visible = false,
    hovered = false,
    pointerDown = false;
  const slides = entries.map(([id, , name], index) => {
    const button = document.createElement("button");
    button.setAttribute("aria-label", name);
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    if (service) {
      button.style.setProperty("--tile", index * 12.5 + "%");
      const thumb = new Image();
      thumb.className = "thumbnail";
      thumb.alt = "";
      thumb.src = "images/" + service + "-preview.webp";
      button.append(thumb);
    } else {
      img.loading = "lazy";
      img.src = "images/" + id + ".webp";
      button.append(img);
      imageObserver.observe(img);
    }
    reel.append(button);
    return { img, url: "images/" + id + ".webp", button };
  });
  const loadShot = (index, priority) => {
    const { img, url, button } = slides[(index + slides.length) % slides.length];
    if (img.hasAttribute("src")) return;
    img.fetchPriority = priority;
    img.onload = async () => {
      try {
        await img.decode();
      } catch {}
      if (img.naturalWidth) button.replaceChildren(img);
    };
    img.onerror = () => img.removeAttribute("src");
    img.src = url;
  };
  let near = false;
  function warm() {
    loadShot(current, "auto");
    for (const n of [1, -1, 2, -2]) loadShot(current + n, "low");
  }
  const galleryObserver = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      near = true;
      warm();
      galleryObserver.disconnect();
    },
    { rootMargin: "1100px 0px" },
  );
  if (service) galleryObserver.observe(reel);
  slides.forEach(({ button }, j) => button.addEventListener("pointerenter", () => loadShot(j, "auto")));
  topics.innerHTML = (
    service ? [...new Set(entries.map((row) => row[1]))] : ["Retail", "Search", "Social", "Video"]
  )
    .map((t) => "<button>" + t + '<i class="arr"></i></button>')
    .join("");
  const captions = entries.map(([, , title, desc]) => {
    const panel = document.createElement("div");
    panel.innerHTML = "<strong>" + title + "</strong><p>" + desc + "</p>";
    caption.append(panel);
    return panel;
  });
  function canAutoplay() {
    return (
      !reducedMotion.matches &&
      visible &&
      !hovered &&
      !pointerDown &&
      !document.hidden &&
      !drawer.open &&
      !portfolio.querySelector(":focus-visible")
    );
  }
  function restartAutoplay() {
    clearTimeout(autoplayTimer);
    if (!canAutoplay()) return;
    autoplayTimer = setTimeout(() => {
      if (canAutoplay()) focusCase(current + 1, true);
    }, 5000);
  }
  function focusCase(i, automatic = false) {
    current = (i + entries.length) % entries.length;
    caption.setAttribute("aria-live", automatic ? "off" : "polite");
    if (near) warm();
    const [, cat] = entries[current];
    all("button", reel).forEach((el, j) => {
      const d = ((j - current + 13) % 9) - 4,
        n = Math.abs(d);
      el.style.setProperty("--pos", (Math.sign(d) * [0, 21, 34, 42, 47][n]) / 0.3 + "%");
      el.style.setProperty("--size", [30, 22, 15, 10, 6][n] / 30);
      el.style.zIndex = 5 - n;
      el.setAttribute("aria-pressed", n === 0);
    });
    all("button", topics).forEach((b) => b.setAttribute("aria-pressed", b.textContent === cat));
    captions.forEach((panel, j) => panel.setAttribute("aria-hidden", j !== current));
    restartAutoplay();
  }
  all("button", reel).forEach((el, i) => (el.onclick = () => focusCase(i)));
  all("button", topics).forEach(
    (el) =>
      (el.onclick = () => {
        for (let i = 1; i <= 9; i++)
          if (entries[(current + i) % 9][1] === el.textContent) {
            focusCase(current + i);
            break;
          }
      }),
  );
  all(".portfolio .controls button").forEach((b, i) => (b.onclick = () => focusCase(current + (i ? 1 : -1))));
  let start,
    startY,
    moved = false;
  reel.onpointerdown = (e) => {
    pointerDown = true;
    restartAutoplay();
    start = e.clientX;
    startY = e.clientY;
    moved = false;
    e.target.setPointerCapture(e.pointerId);
  };
  reel.onpointerup = (e) => {
    pointerDown = false;
    moved = Math.abs(e.clientX - start) > Math.max(25, Math.abs(e.clientY - startY));
    if (moved) focusCase(current + (e.clientX < start ? 1 : -1));
    else restartAutoplay();
  };
  reel.onpointercancel = () => {
    pointerDown = moved = false;
    restartAutoplay();
  };
  reel.addEventListener(
    "click",
    (e) => {
      if (e.detail && moved) e.stopPropagation();
    },
    true,
  );
  reel.ondragstart = () => false;
  portfolio.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = true;
    restartAutoplay();
  });
  portfolio.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = false;
    restartAutoplay();
  });
  portfolio.addEventListener("focusin", restartAutoplay);
  portfolio.addEventListener("focusout", () => requestAnimationFrame(restartAutoplay));
  document.addEventListener("visibilitychange", restartAutoplay);
  reducedMotion.addEventListener("change", restartAutoplay);
  drawer.addEventListener("close", restartAutoplay);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.3;
      restartAutoplay();
    },
    { threshold: 0.3 },
  ).observe(reel);
  focusCase(0);
}
if (home) {
  const toy = $(".paper"),
    flaps = all("[data-fold]"),
    svg = $(".folds");
  const tips = [
    [
      "Search Ads",
      "Bid on the exact product name and send each search to a matching page.",
      "Separate new searches from brand traffic to see what brings new buyers.",
    ],
    [
      "Shopping",
      "Show price and size in the feed so the right shopper clicks.",
      "Exclude sold-out variants before scaling your daily budget.",
    ],
    [
      "Paid Social",
      "Test two opening images with the same offer and audience.",
      "Show the product in use before introducing a limited offer.",
    ],
    [
      "Video Ads",
      "Show the result first, then demonstrate the key step.",
      "Make a silent version with captions and compare watch time.",
    ],
  ];
  svg.innerHTML = flaps.map(() => "<g>" + "<polygon/>".repeat(9) + "</g>").join("");
  const panels = all("g", svg),
    palms = all(".hands img");
  panels.forEach((g, i) =>
    g.setAttribute("transform", "scale(" + (i % 2 ? 1 : -1) + " " + (i < 2 ? -1 : 1) + ")"),
  );
  svg.insertAdjacentHTML(
    "beforeend",
    '<defs><clipPath id="insideFold"><polygon/></clipPath></defs><g clip-path="url(#insideFold)" style="mix-blend-mode:multiply"><g id="paperPrint" fill="none" stroke-linecap="round">' +
      drawings[12] +
      "</g></g>",
  );
  const aperture = $("#insideFold polygon", svg),
    print = $("#paperPrint", svg);
  function pose(v) {
    const angle = Math.min(1, Math.abs(v)) * 1.1;
    const spread = Math.sin(angle),
      pinch = 1 - Math.cos(angle);
    const x = v > 0 ? spread : 0,
      y = v < 0 ? spread : 0;
    const w = 175 + 21 * x - 57 * (v < 0 ? pinch : 0),
      h = 175 + 21 * y - 57 * (v > 0 ? pinch : 0);
    const dx = 1 + 72 * x,
      dy = 1 + 72 * y;
    palms.forEach((el, i) => {
      const side = i ? 1 : -1;
      el.style.transform =
        "translate(" +
        side * (w - 175) * 0.32 +
        "%," +
        (pinch * 3 + side * v) +
        "%) rotate(" +
        side * v * 5 +
        "deg)";
    });
    toy.style.transform =
      "perspective(950px) rotateX(" +
      (7 + pinch * 8) +
      "deg) rotateY(" +
      v * 3 +
      "deg) rotateZ(" +
      v * 1.6 +
      "deg)";
    const origin = [0, 0],
      a = [dx, dy],
      b = [w - 13 - 27 * y, 0],
      c = [w, h],
      d = [0, h - 18 - 27 * x],
      m = [(w + dx) * 0.55, (h + dy) * 0.55];
    const rim = [dx * 0.96, dy * 0.96];
    const rx = (x > 0 ? dx : b[0]) * 0.94,
      ry = (y > 0 ? dy : d[1]) * 0.94;
    aperture.setAttribute(
      "points",
      [
        [0, -ry],
        [rx, 0],
        [0, ry],
        [-rx, 0],
      ].join(" "),
    );
    print.setAttribute(
      "transform",
      "scale(" + (1 - 0.19 * x) + " " + (1 - 0.19 * y) + ") translate(-32 -32)",
    );
    print.setAttribute("opacity", Math.min(1, spread * 1.6));
    const facets = [
      [origin, b, c, d],
      [origin, b, rim],
      [origin, rim, d],
      [rim, a, d],
      [rim, b, a],
      [a, b, m],
      [m, b, c],
      [a, m, d],
      [d, m, c],
    ];
    panels.forEach((g, i) => {
      const sx = i % 2 ? 1 : -1,
        sy = i < 2 ? -1 : 1;
      const light = [0, 5, -4, 3][i];
      const tones = [
        171,
        214 + 11 * sy,
        215 + 12 * sx,
        216,
        226,
        239 - 24 * x - 6 * sx,
        249 - 4 * sx - 4 * y,
        236 - 24 * y - 6 * sy,
        247 - 4 * sy - 5 * x,
      ];
      tones.forEach((level, j) => {
        const poly = g.children[j],
          t = Math.round(level + light);
        poly.setAttribute("points", facets[j].join(" "));
        poly.setAttribute(
          "fill",
          j < 3
            ? "rgb(" + (t + 4) + "," + (t + 1) + "," + (t - 7) + ")"
            : "rgb(" + t + "," + (t - 1) + "," + (t - 4) + ")",
        );
      });
      const el = flaps[i];
      el.style.left = 50 + (sx * (w + dx)) / 8 + "%";
      el.style.top = 50 + (sy * (h + dy)) / 8 + "%";
      el.style.transform =
        "translate(-50%,-50%) scale(" +
        (1 - 0.27 * x - 0.13 * y) +
        "," +
        (1 - 0.27 * y - 0.13 * x) +
        ") rotate(" +
        sx * sy * v * 4 +
        "deg)";
    });
  }
  let frame,
    now = 0,
    pinned = false,
    direction = 1,
    speed = 0,
    goal = 0,
    last = 0;
  function movePaper(t) {
    const dt = Math.max(0.001, Math.min(0.035, (t - last) / 1000));
    last = t;
    for (let i = 0; i < 4; i++) {
      speed += (((goal - now) * 146 - 20 * speed) * dt) / 4;
      now += (speed * dt) / 4;
    }
    if (Math.abs(speed) < 0.012 && Math.abs(goal - now) < 0.002) {
      now = goal;
      speed = 0;
      frame = null;
    } else frame = requestAnimationFrame(movePaper);
    pose(now);
  }
  function fold(target) {
    goal = target;
    if (!motion) {
      pose((now = target));
      return;
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(movePaper);
    }
  }
  function selectFold(i) {
    const b = flaps[i];
    b.dataset.pick = b.dataset.pick === "1" ? "2" : "1";
    flaps.forEach((el) => el.setAttribute("aria-pressed", el === b));
    $(".tip").innerHTML = "<strong>" + tips[i][0] + "</strong><p>" + tips[i][+b.dataset.pick] + "</p>";
  }
  pose(0);
  selectFold(0);
  const hands = $(".hands");
  hands.onpointerenter = (e) => {
    if (e.pointerType === "mouse" && !pinned) fold(direction);
  };
  hands.onpointerleave = (e) => {
    if (e.pointerType !== "mouse") return;
    pinned = false;
    fold(0);
  };
  function openPaper(i) {
    if (i !== undefined) selectFold(i);
    if (pinned || Math.abs(now) > 0.2) direction *= -1;
    pinned = true;
    fold(direction);
  }
  flaps.forEach((el, i) => {
    el.onclick = () => openPaper(i);
    el.onfocus = () => {
      if (el.matches(":focus-visible")) fold(direction);
    };
  });
  hands.onclick = (e) => {
    if (!e.target.closest("button")) openPaper();
  };
  hands.onfocusout = (e) => {
    if (!hands.contains(e.relatedTarget) && !hands.matches(":hover")) {
      pinned = false;
      fold(0);
    }
  };
  hands.onkeydown = (e) => {
    if (e.key === "Escape") {
      pinned = false;
      fold(0);
    }
  };
}

if (motion) {
  const activity = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.target.classList.toggle("paused", !e.isIntersecting);
    },
    { rootMargin: "160px 0px" },
  );
  all("main>section,main>.ticker,main>.band").forEach((s) => activity.observe(s));
}
if (motion) {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          observer.unobserve(e.target);
        }
      }),
    { rootMargin: "140px 0px 140px" },
  );
  all("section:not(:first-child),.band section,.tiles article,.three>*").forEach((n) => {
    n.classList.add("reveal");
    observer.observe(n);
  });
  const photos = all(".collage img,figure img");
  let waiting = false;
  function parallax() {
    waiting = false;
    const boxes = photos.map((im) => im.parentElement.getBoundingClientRect());
    photos.forEach((im, i) => {
      const box = boxes[i];
      if (box.bottom > 0 && box.top < innerHeight)
        im.style.setProperty(
          "--shift",
          ((box.top + box.height / 2) / innerHeight - 0.5) * (i === 1 ? -20 : 20) + "px",
        );
    });
  }
  if (photos.length)
    addEventListener(
      "scroll",
      () => {
        if (!waiting) {
          waiting = true;
          requestAnimationFrame(parallax);
        }
      },
      { passive: true },
    );
  parallax();
}

if (service) {
  const directory = [
    [
      "Agency FAQ",
      "index.html#questions",
      "questions answers Should we start with Google or Meta? Google Search works well when people already look for your product by name. If they need to see it in action first, we usually test a short video on Meta. What does the monthly fee cover? Your plan covers the work listed on its card. You set a separate media budget and pay Google or Meta directly. Can we keep our current ad accounts? Yes. You keep ownership and invite our team through your account settings. We review past campaigns before making changes. How do we know the ads are working? We agree on one outcome, such as a paid order or a booked appointment. Each review connects spend to that outcome and explains what we will test next. What should I include in my brief? Share your website, the product or service you want to promote, your market and a rough monthly budget. An example of a good customer helps too.",
    ],
    [
      "Google Ads FAQ",
      "google.html#questions",
      "questions answers Which keywords will you target? We start with terms that describe what you sell. For a coffee shop, “ceramic pour-over set” signals a different need from “how to brew coffee”. We separate the two before setting bids. Can you use our existing Shopping feed? Yes. We check product titles, prices, stock and landing pages in Merchant Center, then flag errors that could keep items out of ads. How do you cut wasted clicks? We review the searches behind paid clicks, exclude irrelevant terms and compare spending by product and location against actual orders. How do you measure return on ad spend? We divide attributed revenue by media spend. In the example above, $12,960 in sales divided by $3,600 in spend gives a 3.6× return before costs. Will my ads appear on YouTube? Only if video fits the plan we agree on. For a Search campaign, we focus the budget on relevant queries. The Full Funnel plan also includes YouTube.",
    ],
    [
      "Google Ads · Searches That Drive Sales",
      "google.html#results",
      "In this example, 162 orders at $80 each bring in $12,960 from the same search budget. results Orders +80% ROAS 3.6× Order cost −44% Spend $3,600",
    ],
    [
      "Meta Ads FAQ",
      "meta.html#questions",
      "questions answers Can you run ads on Instagram alone? Yes. We can focus on Reels, Stories or the feed and compare results across the placements you choose. Do I need to supply video footage? Existing clips are a useful start. If you have only photos, we can test still ads and give you a short shot list for your next recording. How do you compare audiences? We keep the offer and creative the same while testing two audience groups. This makes it easier to see which group books or buys at a lower cost. How do you track trial bookings? We follow each lead through to a confirmed booking in your scheduling system. In the example, 90 of 200 leads booked a trial, giving a 45% booking rate. When should we refresh an ad? If people see the same ad more often while bookings slow down, we test a new opening or offer against the current version.",
    ],
    [
      "Meta Ads · From Reels to Bookings",
      "meta.html#results",
      "In this example, 90 of 200 Instagram leads booked a trial class at the Pilates studio. results Leads +67% 90 bookings Trial cost −56% Spend $2,400",
    ],
    [
      "Creative Studio FAQ",
      "creative.html#questions",
      "questions answers What do you need to start a concept? Send your brand guide, product images and the main reason customers choose you. We turn that into a short list of concepts for approval. Can you adapt one idea for several formats? Yes. We reframe the subject and adjust the type for each placement, keeping important details clear of interface controls in Stories and Reels. How do revisions work? We share a first cut or layout and ask for one consolidated set of notes per round. Your plan lists how many review rounds are included. What files will we receive? We deliver labeled, ready-to-publish images or videos in the agreed sizes. Video packages also include captions and cover images. How do you decide which creative wins? We compare variants with the same audience and offer. Click rate shows what gets attention, while cart additions and purchases tell us what happens next.",
    ],
    [
      "Creative Studio · Creative That Earns Clicks",
      "creative.html#results",
      "With equal exposure, the citrus image drew 900 more clicks and 93 more cart additions in this example. results Clicks +75% CPC $0.80 Cart adds +97% 100K views",
    ],
    [
      "Home",
      "index.html#home",
      "Google Ads Meta Ads Performance Marketing For Growing Brands We turn Google searches and Meta scrolls into sales with paid media, sharp creative and a team that knows your business. $10M+ Ad spend managed across Google & Meta 200+ Brands we\u2019ve worked with worldwide 450+ Campaigns launched across search and social Our Services home",
    ],
    [
      "Inside " + c.name,
      "index.html#about",
      "Inside We\u2019re a small team of media buyers, designers and analysts. You work directly with the people writing your ads and deciding where the next dollar goes. Meet the Team Find buying intent See which searches bring people to checkout. Test the hook Try a new opening before reshooting the whole ad. Connect the data Match clicks with orders in your store. Reach new buyers Build audiences around real customer signals. about",
    ],
    [
      "How We Run Your Ads",
      "index.html#process",
      "How We Run Your Ads Start with your margins We map the cost of a new customer against average order value, repeat sales and fulfillment. That gives us a practical bidding limit. Build a focused test Choose one product, two creative angles and a budget. We set up tracking and agree on the result that would justify another round. Move budget with evidence Each week we review search terms, ad fatigue and sales. You see the changes, what they cost and which test comes next. process",
    ],
    [
      "Our Services",
      "index.html#services",
      "Our Services Google Ads Search & Shopping Explore service Meta Ads Facebook & Instagram Explore service Creative Studio Ad Design & Production Explore service services",
    ],
    ["Campaign Spotlight", "index.html#campaigns", "Campaign Spotlight campaigns"],
    [
      "Before & After",
      "index.html#comparison",
      "Before & After Same $6,000 budget. Compare a broad shoe ad with one made for runners looking for trail shoes. Before After comparison",
    ],
    [
      "Result-Oriented Ad Campaigns",
      "index.html#results",
      "Result-Oriented Ad Campaigns Google Ads Clicks 12K Orders 240 Cost / order $25 Ad performance Revenue $30,240 Orders +140% ROAS 5.04\u00d7 Cost per order \u221258% Spend $6,000 Sample results for the same footwear campaign with a fixed media budget. results",
    ],
    [
      "Why Google Ads?",
      "index.html#benefits",
      "Why Google Ads? Wider reach Precise targeting Measurable results Cost control Growth benefits",
    ],
    [
      "Meet the Team",
      "index.html#team",
      "Meet the Team Maya Ellis Creative Director Luke Foster Google Ads Lead Mina Park Paid Social Lead Alex Reyes Data Strategist team",
    ],
    [
      "Client Reviews",
      "index.html#reviews",
      "Client Reviews \u201cWe used to count every lead. Now we know which search terms bring in people who actually book a fitting.\u201d Jo Lane \u00b7 Retail founder \u201cOne small change to the opening shot taught us more than our last three full shoots. The next brief practically wrote itself.\u201d Sam Reed \u00b7 Brand director \u201cI can open the weekly report, see where the money went and explain the next test to my co-founder in a minute.\u201d Amira Stone \u00b7 E-commerce lead reviews",
    ],
    [
      "Pick Your Ad Strategy",
      "index.html#strategy",
      "Pick Your Ad Strategy Hover to open the paper. Tap a fold to reveal a campaign idea, then tap again for another. Plan My Campaign Search Ads Shopping Paid Social Video Ads strategy",
    ],
    [
      "Monthly Pricing",
      "index.html#pricing",
      "Monthly Pricing Starter USD / month Google Ads or Meta Ads Tracking setup Monthly review Choose Starter Growth USD / month Google Ads and Meta Ads Four new ad variants Weekly performance review Choose Growth Studio USD / month Both channels and strategy Eight new ad variants Weekly creative session Choose Studio Media spend is separate and paid directly to the platforms. pricing",
    ],
    [
      "Advertise & Collaborate",
      "index.html#contact",
      "Your name Email address Interested in Select a service Project details I\u2019ve read the Privacy Policy . contact",
    ],
    [
      "Google Ads \u00b7 Monthly Pricing",
      "google.html#pricing",
      "Monthly Pricing Search Start USD / month One search campaign Keyword and exclusion list Monthly bid review Choose Search Start Shopping USD / month Product feed checks Shopping and Search ads Weekly margin review Choose Shopping Full Funnel USD / month Search, Shopping and YouTube Conversion value tracking Weekly budget adjustments Choose Full Funnel Media spend is separate and paid directly to the platforms.",
    ],
    [
      "Google Ads \u00b7 Before & After",
      "google.html#comparison",
      "Before & After With $3,600 in Google Ads spend, compare a generic coffee equipment ad with one that matches a pour-over search. Before After",
    ],
    [
      "Meta Ads \u00b7 Monthly Pricing",
      "meta.html#pricing",
      "Monthly Pricing Social Start USD / month One audience test Two feed ads Monthly review Choose Social Start Reels Growth USD / month Four short video edits Stories and Reels placements Weekly audience tests Choose Reels Growth Social Scale USD / month Eight creative variants Prospecting and retargeting Weekly sales analysis Choose Social Scale Media spend is separate and paid directly to the platforms.",
    ],
    [
      "Meta Ads \u00b7 Before & After",
      "meta.html#comparison",
      "Before & After Compare two Instagram ads on a $2,400 budget. The second pairs a local studio offer with a Saturday trial. Before After",
    ],
    [
      "Creative Studio \u00b7 Monthly Pricing",
      "creative.html#pricing",
      "Monthly Pricing Still Set USD / month Four original static ads Feed and Story sizes One revision round Choose Still Set Motion Kit USD / month Three vertical videos Six opening variations Captions and cover images Choose Motion Kit Studio Plus USD / month Six videos and six stills Two revision rounds Monthly creative workshop Choose Studio Plus Media spend is separate and paid directly to the platforms.",
    ],
    [
      "Creative Studio \u00b7 Before & After",
      "creative.html#comparison",
      "Before & After Compare two skincare ads shown 100,000 times each. The new image brings the texture and scent into view. Before After",
    ],
    [
      "Google Ads",
      "google.html",
      "Search Shopping Google Ads Find the searches that lead to sales. We match search queries to the products you can sell profitably. Every bid starts with a margin and a clear definition of a sale. Search Separate brand terms from discovery queries. Product feeds Check product titles, stock and prices before bidding. Order tracking Match conversion value with your store records. See Pricing",
    ],
    [
      "Meta Ads",
      "meta.html",
      "Stories Reels Meta Ads Get your brand into the right feeds. We build short stories for Reels, Stories and the feed. A structured test tells us which opening actually wins customers. Stories Compare new customers with repeat buyers. Audience tests Test your first frame while keeping the offer fixed. Pixel checks Count each purchase once across browser and server. See Pricing",
    ],
    [
      "Creative Studio",
      "creative.html",
      "Design Video Creative Studio Make your product the main character. From product stills to vertical video, we build a library of ads your media team can test, learn from and use again. Design Turn customer questions into scenes and headlines. Storyboards Test different edits for each social placement. Ad delivery Get labeled files, captions and a testing plan. See Pricing",
    ],
    [
      "Privacy Policy",
      "privacy.html",
      "Privacy Policy What happens to the details you share when you start a project.",
    ],
    [
      "Privacy Policy · Information you share",
      "privacy.html#topic-0",
      "Information you share The inquiry form sends your name, email, service choice and message to our studio by email. Please leave sensitive information out of your brief.",
    ],
    [
      "Privacy Policy · How we use it",
      "privacy.html#topic-1",
      "How we use it We use your details to respond, prepare a proposal and discuss a possible contract. We do not add you to marketing lists or sell your information.",
    ],
    [
      "Privacy Policy · Storage and access",
      "privacy.html#topic-2",
      "Storage and access Our hosting and email providers process the request for delivery and security. Server logs may include IP address, time and requested page. We keep correspondence while the inquiry is active and as needed for records or legal obligations.",
    ],
    [
      "Privacy Policy · Your choices",
      "privacy.html#topic-3",
      "Your choices Contact us to request access, correction or deletion, or to object to processing. You can also contact your local data protection authority.",
    ],
    [
      "Privacy Policy · Before you send a brief",
      "privacy.html#topic-4",
      "Before you send a brief We only need a contact name, email and a short project outline. Keep account credentials, payment information and private customer lists out of the message.",
    ],
    [
      "Privacy Policy · Project materials",
      "privacy.html#topic-5",
      "Project materials For a first inquiry, describe your goals without sharing customer lists or private analytics. If we need account access later, we will discuss the scope and the permissions required before you invite us.",
    ],
    [
      "Privacy Policy · Requesting a copy",
      "privacy.html#topic-6",
      "Requesting a copy Write from the address you used for your inquiry and include the approximate date. This helps us locate the relevant correspondence without requesting unnecessary personal information.",
    ],
    [
      "Terms of Use",
      "terms.html",
      "Terms of Use How our proposals, campaign budgets and creative work fit together.",
    ],
    [
      "Terms of Use · Using this site",
      "terms.html#topic-0",
      "Using this site You may browse our services and send genuine business requests. Do not disrupt the site, submit unlawful material or impersonate another person.",
    ],
    [
      "Terms of Use · Proposals and fees",
      "terms.html#topic-1",
      "Proposals and fees Prices are in US dollars. Advertising budgets, taxes and third-party costs are separate unless included in a written proposal. An inquiry creates no obligation to purchase.",
    ],
    [
      "Terms of Use · Campaigns",
      "terms.html#topic-2",
      "Campaigns Scope, delivery dates, creative rights, payment and cancellation are agreed in writing before work begins. Examples are illustrative and cannot predict future sales.",
    ],
    [
      "Terms of Use · Creative assets",
      "terms.html#topic-3",
      "Creative assets The site and its materials belong to their respective owners. Third-party trademarks identify platforms we work with. Contact us for permission before reusing materials.",
    ],
    [
      "Terms of Use · Platform access",
      "terms.html#topic-4",
      "Platform access Use the access controls in your ad account to invite campaign managers. You keep ownership of your accounts and can review or remove access when a project ends.",
    ],
    [
      "Terms of Use · Approving a launch",
      "terms.html#topic-5",
      "Approving a launch A project brief should identify the channels, budget limit, audience, destination pages and person responsible for approval. Changes to agreed deliverables or timing may require a revised proposal.",
    ],
    [
      "Terms of Use · Campaign reports",
      "terms.html#topic-6",
      "Campaign reports Platform dashboards may use different reporting windows and attribution models. Compare order values, refunds and time zones before using a report to evaluate the return on a campaign.",
    ],
    [
      "Cookie Policy",
      "cookies.html",
      "Cookie Policy The preferences your browser remembers and how to manage them.",
    ],
    [
      "Cookie Policy · Local preferences",
      "cookies.html#topic-0",
      "Local preferences This website saves one acknowledgement called studio-policy-v1 in your browser’s local storage after you select OK. It stays there until you clear it. If storage is unavailable, the notice may return.",
    ],
    [
      "Cookie Policy · Advertising and analytics",
      "cookies.html#topic-1",
      "Advertising and analytics This version includes no tracking pixels, analytics cookies or embedded social feeds. Fonts, icons and campaign imagery load from this website.",
    ],
    [
      "Cookie Policy · Reset the notice",
      "cookies.html#topic-2",
      "Reset the notice Clear this site’s data in your browser or use the button below.",
    ],
    [
      "Cookie Policy · Using another device",
      "cookies.html#topic-3",
      "Using another device Your choice stays in this browser profile. A different browser or private session may show the notice again. Clearing this preference does not delete messages already sent to us.",
    ],
    [
      "Cookie Policy · Site resources",
      "cookies.html#topic-4",
      "Site resources The illustrations, fonts and scripts are delivered with the page. Displaying a Google or Meta illustration does not sign you in to either advertising platform.",
    ],
    [
      "Cookie Policy · Browser controls",
      "cookies.html#topic-5",
      "Browser controls To remove the acknowledgement, select Reset preference below. Your browser may also offer a site data panel where you can clear stored data for this domain. Blocking storage does not prevent browsing the campaign gallery.",
    ],
  ];

  const q = $("#query"),
    matches = $("#matches"),
    box = $(".searchBox");
  const aliases = {
    contact: "mail email collaboration inquiry quote support",
    pricing: "prices fees cost budget plans packages",
    platforms: "facebook instagram vs platforms",
    comparison: "before after revenue results performance",
    team: "people experts",
    reviews: "testimonials feedback",
    strategy: "paper fortune teller ideas",
    campaigns: "portfolio examples creative",
  };
  for (const [key, shots] of Object.entries(spotlights))
    directory.push([
      c.pageTitles[key] + " · Campaign Spotlight",
      key + ".html#campaigns",
      shots.map((row) => row.slice(1).join(" ")).join(" "),
    ]);
  for (const entry of directory) {
    const file = entry[1].split(/[?#]/)[0];
    const idOfPage = file.replace(/\.html$/, "");
    const configuredTitle = c.pageTitles[idOfPage];
    const originalTitle = { index: "Home", google: "Google Ads", meta: "Meta Ads", creative: "Creative Studio", privacy: "Privacy Policy", terms: "Terms of Use", cookies: "Cookie Policy" }[idOfPage];
    if (configuredTitle && !entry[1].includes("#")) entry[0] = configuredTitle;
    else if (configuredTitle && originalTitle && entry[0].startsWith(originalTitle))
      entry[0] = configuredTitle + entry[0].slice(originalTitle.length);
    const id = entry[1].split("#")[1];
    if (id) entry[2] += " " + (aliases[id] || "");
    if (entry[1] === "index.html#about") entry[0] = "Inside " + c.name;
    if (entry[1] === "index.html#contact") {
      entry[0] = c.collaboration.title;
      entry[2] = c.collaboration.text + " " + c.email + " " + c.form.topics.join(" ") + " " + aliases.contact;
    }
  }
  for (const n of all("#platforms")) {
    const title = $("h1,h2", n).innerText.trim().replace(/\s+/g, " ");
    directory.push([title, "#" + n.id, n.textContent + " " + (aliases[n.id] || "")]);
  }
  const normalize = (t) =>
    t
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  function lookup() {
    const words = normalize(q.value).split(" ").filter(Boolean);
    const found = directory
      .map(([title, url, details]) => {
        const text = normalize(title + " " + details),
          key = normalize(title);
        const score = words.every((word) => text.includes(word))
          ? 1 +
            (url.startsWith(service + ".html#") ? 3 : 0) +
            words.reduce((n, w) => n + (key.includes(w) ? 8 : 0), 0) +
            (key === words.join(" ") ? 15 : 0)
          : 0;
        return { title, url, score };
      })
      .filter(
        (r) =>
          r.score > 0 &&
          (words.length ||
            [
              "google.html",
              "meta.html",
              "creative.html",
              service + ".html#pricing",
              "index.html#contact",
            ].includes(r.url)),
      )
      .sort((a, b) => b.score - a.score);
    matches.replaceChildren();
    for (const { title, url } of found) {
      const a = document.createElement("a");
      a.textContent = title;
      a.href = route(url);
      matches.append(a);
    }
    if (!found.length) matches.textContent = "No matches. Try “Google Ads”, “pricing” or “privacy”.";
    matches.hidden = false;
  }
  q.oninput = q.onfocus = lookup;
  $(".searchBox button").onclick = () => {
    q.focus();
    lookup();
    if (q.value.trim()) $("a", matches)?.click();
  };
  box.onkeydown = (e) => {
    const items = all("a", matches),
      index = items.indexOf(document.activeElement);
    if (e.key === "Escape") {
      q.focus();
      matches.hidden = true;
    }
    if (e.key === "Enter" && e.target === q) {
      e.preventDefault();
      lookup();
      $("a", matches)?.click();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (matches.hidden) lookup();
      const options = all("a", matches);
      if (index === 0 && e.key === "ArrowUp") q.focus();
      else
        options[
          index < 0
            ? e.key === "ArrowUp"
              ? options.length - 1
              : 0
            : (index + (e.key === "ArrowDown" ? 1 : -1)) % options.length
        ]?.focus();
    }
  };
  matches.onclick = (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    matches.hidden = true;
    if (a.pathname !== location.pathname && motion && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      transitionTo(a);
    }
  };
  document.addEventListener("pointerdown", (e) => {
    if (!box.contains(e.target)) matches.hidden = true;
  });
  box.onfocusout = (e) => {
    if (!box.contains(e.relatedTarget)) matches.hidden = true;
  };
}
const accordions = all(".faq details").map((details) => {
  const summary = $("summary", details),
    content = document.createElement("div");
  content.className = "accordion-content";
  [...details.childNodes].filter((node) => node !== summary).forEach((node) => content.append(node));
  details.append(content);
  const accordion = {
    details,
    content,
    group: details.getAttribute("name"),
    expanded: details.open,
    animation: null,
    fade: null,
  };
  details.removeAttribute("name");
  details.addEventListener("toggle", () => {
    if (!accordion.animation) accordion.expanded = details.open;
  });
  summary.addEventListener("click", (event) => {
    event.preventDefault();
    const expanded = !accordion.expanded;
    if (expanded && accordion.group) {
      accordions
        .filter((other) => other !== accordion && other.group === accordion.group && other.expanded)
        .forEach((other) => animateAccordion(other, false));
    }
    animateAccordion(accordion, expanded);
  });
  return accordion;
});
function animateAccordion(accordion, expanded) {
  const { details, content } = accordion;
  const startHeight = details.offsetHeight;
  const contentStyle = getComputedStyle(content);
  const startOpacity = details.open ? contentStyle.opacity : "0";
  const startTransform = details.open ? contentStyle.transform : "translateY(-4px)";
  accordion.animation?.cancel();
  accordion.fade?.cancel();
  accordion.expanded = expanded;
  details.open = true;
  details.classList.toggle("is-closing", !expanded);
  content.hidden = !expanded;
  const endHeight = details.offsetHeight;
  content.hidden = false;
  const finish = () => {
    details.open = accordion.expanded;
    accordion.animation?.cancel();
    accordion.fade?.cancel();
    accordion.animation = accordion.fade = null;
    details.classList.remove("is-animating", "is-closing");
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return;
  }
  details.classList.add("is-animating");
  const animation = details.animate(
    [{ height: startHeight + "px" }, { height: endHeight + "px" }],
    { duration: 360, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "both" },
  );
  accordion.animation = animation;
  accordion.fade = content.animate(
    [
      { opacity: startOpacity, transform: startTransform },
      { opacity: expanded ? 1 : 0, transform: expanded ? "translateY(0)" : "translateY(-4px)" },
    ],
    { duration: expanded ? 300 : 220, easing: "ease-out", fill: "both" },
  );
  animation.onfinish = () => {
    if (accordion.animation === animation) finish();
  };
}
if (motion && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  all("#platforms .channel").forEach((channel) => {
    let frame = 0,
      pointerX = 0,
      pointerY = 0;
    const direction = channel.matches(":last-child") ? -1 : 1;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      channel.style.removeProperty("--channel-x");
      channel.style.removeProperty("--channel-y");
    };
    channel.addEventListener("pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = channel.getBoundingClientRect();
        const x = (pointerX - bounds.left) / bounds.width - 0.5;
        const y = (pointerY - bounds.top) / bounds.height - 0.5;
        channel.style.setProperty("--channel-x", (x * 8 * direction).toFixed(2) + "px");
        channel.style.setProperty("--channel-y", (y * 8).toFixed(2) + "px");
      });
    });
    channel.addEventListener("pointerleave", reset);
    channel.addEventListener("pointercancel", reset);
  });
}
if (home) {
  const petals = all(".petal");
  function highlight(b) {
    petals.forEach((el) => el.setAttribute("aria-pressed", el === b));
    $("#benefits p").textContent = b.dataset.copy;
  }
  petals.forEach((b) => (b.onclick = b.onfocus = b.onmouseenter = () => highlight(b)));
  highlight(petals[2]);
}

const chapters = all(".legal article");
if (chapters.length) {
  const targets = all(".guide a");
  function reading() {
    const active = Math.max(
      0,
      chapters.findLastIndex((a) => a.getBoundingClientRect().top < innerHeight * 0.42),
    );
    targets.forEach((a, i) => a.classList.toggle("reading", i === active));
  }
  let queued = false;
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          reading();
        });
      }
    },
    { passive: true },
  );
  reading();
}
if (motion) {
  const appear = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        target.classList.add("entered");
        appear.unobserve(target);
      }),
    { rootMargin: "120px 0px" },
  );
  all("h1,h2,h3").forEach((el) => {
    let k = 0;
    for (const n of [...el.childNodes]) {
      if (n.nodeType !== 3) continue;
      n.replaceWith(
        ...n.textContent
          .split(/(\s+)/)
          .filter(Boolean)
          .map((word) => {
            if (!word.trim()) return document.createTextNode(word);
            const piece = document.createElement("span");
            piece.className = "word";
            piece.textContent = word;
            piece.style.setProperty("--wait", k++ * 72 + "ms");
            return piece;
          }),
      );
    }
    appear.observe(el);
  });
}

if (matchMedia("(hover:hover)").matches) {
  all("p,blockquote,.stats article>span").forEach((el) => {
    if (
      el.closest(".sampleAd,.tip,.caption,#benefits,.faq") ||
      el.children.length ||
      (el.closest(".legal") && el.querySelector("a"))
    )
      return;
    el.replaceChildren(
      ...el.textContent.split(/(\s+)/).map((w) => {
        if (!w.trim()) return document.createTextNode(w);
        const piece = document.createElement("span");
        piece.className = "inkword";
        piece.textContent = w;
        return piece;
      }),
    );
  });
}

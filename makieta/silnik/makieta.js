/* Interaktywna makieta inwestycji: silnik (wspolny dla wszystkich inwestycji).
   Dane inwestycji:  window.MAKIETA_USTAWIENIA (ustawienia.js, reczne)
                     window.MAKIETA_DANE       (dane.js, z narzedzi; opcjonalnie)
   Poziomy: osiedle -> budynek (wizualizacja z pietrami) -> rzut pietra -> karta mieszkania.
   Adres widoku jest w linku (#b3/p0/m37), wiec mozna wyslac link do konkretnego mieszkania. */
(function () {
  "use strict";
  const U0 = window.MAKIETA_USTAWIENIA || {};
  const D = window.MAKIETA_DANE || { budynki: [] };
  const PRZ0 = window.MAKIETA_PRZEKROJE || {};   // przekroje 3D pieter (opcjonalnie): {nr_budynku: {nr_pietra: {obraz, w, h, obrysy}}}
  // 04.12.2026: wersja pionowa na telefon trzymany pionowo (U.pion w ustawienia.js): pionowe obrazy, obrysy i filmy
  // zastepuja poziome; czego nie ma w U.pion, zostaje z wersji poziomej
  const pionowy = () => innerHeight > innerWidth && innerWidth < 900;
  const PION = !!U0.pion && pionowy();
  const U = PION ? Object.assign({}, U0, U0.pion, { budynki: (U0.budynki || []).map((b) => Object.assign({}, b, (U0.pion.budynki || {})[b.nr] || {})) }) : U0;
  const PRZ = {};
  Object.keys(PRZ0).forEach((k) => { PRZ[k] = Object.assign({}, PRZ0[k]); });
  if (PION && U0.pion.przekroje) Object.entries(U0.pion.przekroje).forEach(([k, pp]) => { PRZ[k] = Object.assign(PRZ[k] || {}, pp); });
  // 06.12.2026: przedrostek numeru mieszkania (domyslnie "M" jak w AVIA III; Nowe Flisy: "" bo numery to G01, G02...)
  const PM = U.prefiks_mieszkania != null ? U.prefiks_mieszkania : "M";
  // 06.12.2026: napis przy niedostepnych budynkach i pietrach na listach (domyslnie "wkrótce"; Nowe Flisy demo: "poza demo")
  const TXT_ZABLOK = (U.demo && U.demo.komunikat) || "dostępne wkrótce";   // 06.12: napis po dotknieciu zablokowanego pietra
  const ETYK_WKROTCE = (U.demo && U.demo.etykieta) || "wkrótce";
  let tryb3d = true;                             // widok pietra: 3D (jesli jest przekroj) albo rzut 2D
  const NS = "http://www.w3.org/2000/svg";
  const dotyk = window.matchMedia("(hover: none)").matches;

  // ---------- dane ----------
  const budynki = (U.budynki || []).map((u) => {
    const d = (D.budynki || []).find((x) => String(x.nr) === String(u.nr)) || {};
    const b = Object.assign({}, d, u);
    b.nr = String(b.nr);
    b.nazwa = b.nazwa || "Budynek " + b.nr;
    b.pietra = (b.pietra || []).slice().sort((a, c) => a.nr - c.nr);
    b.pietra.forEach((p) => { const q = (PRZ[b.nr] || {})[String(p.nr)]; if (q) p.przekroj = q; });
    // wlasny widok budynku (np. render z modelu 3D): obrysy pieter z ustawienia.js zastepuja te z dane.js
    // tryb demo (U.demo): dostepne tylko wybrane budynki i pietra, reszta "wkrotce"
    if (U.demo) {
      if (!(U.demo.budynki || []).includes(b.nr)) b.wkrotce = b.wkrotce || U.demo.komunikat || "wkrótce";
      const dp = (U.demo.pietra || {})[b.nr];
      if (dp) b.pietra.forEach((p) => { p.zablokowane = !dp.includes(p.nr); });
    }
    if (u.obrysy_pieter) b.pietra.forEach((p) => { const o = u.obrysy_pieter[String(p.nr)]; if (o) p.obrys_na_budynku = o; });
    return b;
  });
  const status = (s) => {
    s = (s || "").toLowerCase();
    if (s.startsWith("dost") || s.startsWith("woln")) return "wolne";
    if (s.startsWith("rez")) return "rezerwacja";
    if (s.startsWith("sprzed")) return "sprzedane";
    return "sprzedane";
  };
  const statusNazwa = { wolne: "wolne", rezerwacja: "rezerwacja", sprzedane: "sprzedane" };
  const wszystkie = (b) => b.pietra.flatMap((p) => p.mieszkania || []);
  const ileWolnych = (lista) => lista.filter((m) => status(m.status) === "wolne").length;

  // ---------- formatowanie ----------
  const zl = (n) => (n == null ? "—" : new Intl.NumberFormat("pl-PL").format(Math.round(n)) + " zł");
  const m2 = (n) => (n == null ? "—" : new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + " m²");
  const pietroNazwa = (n) => (n === 0 ? "Parter" : n < 0 ? "Poziom " + n : n + ". piętro");
  const odm = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const wolneTxt = (n) => (n === 0 ? "brak wolnych" : n + " " + odm(n, "wolne", "wolne", "wolnych"));
  const pokojeTxt = (n) => (n == null ? "" : n + " " + odm(n, "pokój", "pokoje", "pokoi"));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- szkielet strony ----------
  const root = document.getElementById("makieta");
  root.classList.toggle("pion", PION);
  // obrot telefonu: przeladuj strone w drugiej wersji (pionowa <-> pozioma), ten sam widok z linku
  if (U0.pion) addEventListener("resize", () => { if (pionowy() !== PION) location.reload(); });
  if (U.kolor) document.documentElement.style.setProperty("--akcent", U.kolor);
  document.title = (U.nazwa || "Makieta") + " · interaktywna makieta";

  const L = {
    osiedle: warstwa("osiedle"),
    budynek: warstwa("budynek"),
    rzut: warstwa("rzut"),
  };
  function warstwa(nazwa) {
    const w = el("div", "warstwa " + nazwa);
    const scena = el("div", "scena");
    const kamera = el("div", "kamera");
    const obraz = el("div", "obraz");
    const img = el("img"); img.alt = ""; img.draggable = false;
    const tlo = el("img", "tlo"); tlo.alt = ""; tlo.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS(NS, "svg");
    obraz.append(img, svg); kamera.append(obraz); scena.append(tlo, kamera); w.append(scena);
    root.append(w);
    return { w, scena, kamera, obraz, img, tlo, svg, iw: 1, ih: 1, tryb: "cover", ognisko: null };
  }
  const film = el("video", "film"); film.muted = true; film.playsInline = true;
  Object.assign(film.style, { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0, transition: "opacity .3s", pointerEvents: "none", zIndex: 5 });
  root.append(film);
  // drugi odtwarzacz: kolejny film w lancuchu laduje sie w tle i zastepuje pierwszy bez czarnej klatki
  const film2 = film.cloneNode(); film2.muted = true; film2.playsInline = true; root.append(film2);

  const pasek = el("div", "pasek");
  const okruszki = el("div", "okruszki");
  const marka = el("div", "marka", `<div class="nazwa">${esc(U.nazwa || "")}</div><div class="podtytul">${esc(U.podtytul || "")}</div>` +
    (U.podpis ? `<a class="podpis" href="${esc(U.podpis.link || "#")}" target="_blank" rel="noopener">${esc(U.podpis.tekst || "")}</a>` : ""));   // 04.12: podpis autora (wersja demo)
  pasek.append(okruszki, marka);
  const panel = el("div", "panel");
  const podpowiedz = el("div", "podpowiedz");
  const znak = el("div", "znak-wodny", esc(U.opis_widoku || ""));
  const dymek = el("div", "dymek");
  const komunikat = el("div", "komunikat");
  const oknoTlo = el("div", "okno-tlo");
  root.append(pasek, panel, podpowiedz, znak, komunikat);
  document.body.append(dymek, oknoTlo);

  // ---------- rozmieszczanie obrazu w scenie ----------
  // wolna czesc ekranu (bez panelu): tam celujemy srodkiem obrazu i przyblizeniem
  function obszar(nazwa) {
    const W = innerWidth, H = innerHeight;
    const pion = W < 900 || H > W;
    if (nazwa === "rzut") {
      // 06.12: wersja pionowa (U.pion) - panel ma tu najwyzej 25% ekranu, wiec rzut/przekroj dostaje cale miejsce nad nim i podpowiedzia
      if (PION) return { x: 10, y: 74, w: W - 20, h: H - 74 - H * 0.25 - 66 };
      if (pion) return { x: 10, y: 74, w: W - 20, h: H - 74 - Math.min(H * 0.4, 420) - 24 };
      const pw = 360 + 18 + 18;
      return { x: 18, y: 84, w: W - pw - 30, h: H - 84 - 18 };
    }
    const o = { x: 0, y: 0, w: W, h: H, cx: W / 2, cy: H / 2 };
    if (!pion) o.cx = (W - 396) / 2;
    else o.cy = (H - Math.min(H * 0.32, 300)) / 2 + 30;
    return o;
  }
  function rozmiesc(Lw) {
    const o = obszar(Lw === L.rzut && !Lw.pelny ? "rzut" : "pelny");
    const { iw, ih } = Lw;
    const k = Lw.kadr || [0, 0, iw, ih];
    const kw = k[2] - k[0], kh = k[3] - k[1];
    let s = Lw.tryb === "contain" ? Math.min(o.w / kw, o.h / kh) : Math.max(o.w / kw, o.h / kh);
    // wersja pionowa: caly obraz zawsze widoczny (telefon: na cala szerokosc, u gory; tablet: na cala wysokosc, na srodku),
    // reszte ekranu wypelnia rozmyte tlo (i panel na dole)
    if (PION && Lw.tryb === "cover" && !Lw.dopasuj && !Lw.ognisko) {
      s = Math.min(o.w / kw, o.h / kh);
      const w = kw * s, h = kh * s, x = o.x + (o.w - w) / 2, y = o.y;
      Object.assign(Lw.obraz.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
      Object.assign(Lw.img.style, { left: -k[0] * s + "px", top: -k[1] * s + "px", width: iw * s + "px", height: ih * s + "px" });
      Lw.s = s; Lw.x = x - k[0] * s; Lw.y = y - k[1] * s;
      return;
    }
    // waski ekran: zmniejsz tak, zeby cala zabudowa (Lw.dopasuj) byla widoczna; reszte wypelnia rozmyte tlo
    if (Lw.tryb === "cover" && Lw.dopasuj) {
      const B = Lw.dopasuj, wolneW = o.cx ? Math.min(o.cx * 2, o.w) : o.w, wolneH = o.cy ? Math.min(o.cy * 2, o.h) : o.h;
      s = Math.min(s, (wolneW * 0.94) / (B.x1 - B.x0), (wolneH * 0.86) / (B.y1 - B.y0));
    }
    const w = kw * s, h = kh * s;
    let x = o.x + (o.w - w) / 2, y = o.y + (o.h - h) / 2;
    if (Lw.tryb === "cover" && Lw.ognisko) {
      const cx = (o.cx ?? o.x + o.w / 2) - (Lw.ognisko[0] - k[0]) * s, cy = (o.cy ?? o.y + o.h / 2) - (Lw.ognisko[1] - k[1]) * s;
      x = w >= o.w ? Math.min(o.x, Math.max(o.x + o.w - w, cx)) : cx;
      y = h >= o.h ? Math.min(o.y, Math.max(o.y + o.h - h, cy)) : cy;
    }
    Object.assign(Lw.obraz.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    Object.assign(Lw.img.style, { left: -k[0] * s + "px", top: -k[1] * s + "px", width: iw * s + "px", height: ih * s + "px" });
    Lw.s = s; Lw.x = x - k[0] * s; Lw.y = y - k[1] * s;
  }
  function ustawObraz(Lw, src, iw, ih, tryb, ognisko, kadr, dopasuj) {
    Lw.iw = iw; Lw.ih = ih; Lw.tryb = tryb; Lw.ognisko = ognisko || null; Lw.kadr = kadr || null; Lw.dopasuj = dopasuj || null;
    if (Lw.img.getAttribute("src") !== src) { Lw.img.src = src; Lw.tlo.src = src; }
    const k = Lw.kadr || [0, 0, iw, ih];
    Lw.svg.setAttribute("viewBox", `${k[0]} ${k[1]} ${k[2] - k[0]} ${k[3] - k[1]}`);
    Lw.svg.setAttribute("preserveAspectRatio", "none");
    rozmiesc(Lw);
  }
  // wersja pionowa: film ulozony dokladnie jak obraz (na cala szerokosc, u gory), zeby koniec filmu nie przeskakiwal
  function ulozFilmy() {
    if (!PION) return;
    [film, film2].forEach((f) => { f.style.objectFit = "contain"; f.style.objectPosition = "50% 0%"; });
  }
  ulozFilmy();
  addEventListener("resize", () => { ulozFilmy(); Object.values(L).forEach(rozmiesc); if (stan.b && !stan.p && warstwaAktywna === L.osiedle) przybliz(budynek(stan.b), false); });

  const bbox = (pts) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  };
  const wielokat = (pts, cls) => {
    const p = document.createElementNS(NS, "polygon");
    p.setAttribute("points", pts.map((q) => q.join(",")).join(" "));
    p.setAttribute("class", "obrys " + (cls || ""));
    return p;
  };

  // ---------- poziom 1: osiedle ----------
  const pinezki = {};
  const obrysyBud = {};
  (function zbudujOsiedle() {
    const os = U.osiedle || {};
    const wszystkiePunkty = budynki.flatMap((b) => b.obrys || []);
    const bb = wszystkiePunkty.length ? bbox(wszystkiePunkty) : null;
    // z filmami przejsc: widok osiedla ulozony dokladnie jak film (wycentrowany, wypelnia ekran), zeby pierwsza/ostatnia klatka nie przeskakiwala
    const zFilmami = !!(U.filmy && Object.keys(U.filmy).length);
    if (zFilmami) ustawObraz(L.osiedle, os.obraz, os.w, os.h, "cover", null, null, null);
    else ustawObraz(L.osiedle, os.obraz, os.w, os.h, "cover", bb ? [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2] : null, null, bb);
    budynki.forEach((b) => {
      if (!b.obrys) return;
      const lista = wszystkie(b);
      const wkrotce = !!b.wkrotce || !b.pietra.length;
      const poly = wielokat(b.obrys, wkrotce ? "wkrotce" : "");
      poly.addEventListener("click", () => wybierzBudynek(b));
      poly.addEventListener("mouseenter", () => podswietl(b.nr, true));
      poly.addEventListener("mouseleave", () => podswietl(b.nr, false));
      L.osiedle.svg.append(poly); obrysyBud[b.nr] = poly;
      const B = bbox(b.obrys);
      const cx = b.obrys.reduce((s, p) => s + p[0], 0) / b.obrys.length;
      const cy = b.obrys.reduce((s, p) => s + p[1], 0) / b.obrys.length;
      const pin = el("div", "pinezka" + (wkrotce ? " wkrotce" : ""),
        `<b>${esc(b.nazwa)}</b><span>${wkrotce ? esc(b.wkrotce || "wkrótce") : wolneTxt(ileWolnych(lista)) + " " + odm(ileWolnych(lista), "mieszkanie", "mieszkania", "mieszkań")}</span>`);
      const py = b.pinezka ? b.pinezka[1] : cy - (cy - B.y0) * 0.55;
      const px = b.pinezka ? b.pinezka[0] : cx;
      pin.style.left = (px / os.w) * 100 + "%";
      pin.style.top = (py / os.h) * 100 + "%";
      pin.addEventListener("click", () => wybierzBudynek(b));
      pin.addEventListener("mouseenter", () => { podswietl(b.nr, true); wstepnie(b); });
      pin.addEventListener("mouseleave", () => podswietl(b.nr, false));
      L.osiedle.obraz.append(pin); pinezki[b.nr] = pin;
    });
  })();
  function podswietl(nr, on) {
    obrysyBud[nr] && obrysyBud[nr].classList.toggle("podswietl", on);
    pinezki[nr] && pinezki[nr].classList.toggle("podswietl", on);
    const w = panel.querySelector(`[data-b="${nr}"]`); w && w.classList.toggle("podswietl", on);
  }
  const wstepneZaladowane = {};
  function wstepnie(b) {
    if (wstepneZaladowane[b.nr]) return; wstepneZaladowane[b.nr] = 1;
    [b.widok, ...b.pietra.map((p) => p.rzut)].filter(Boolean).forEach((s) => { const i = new Image(); i.src = s; });
    [U.filmy && U.filmy[b.nr], U.filmy_wstecz && U.filmy_wstecz[b.nr], ...Object.entries({ ...(U.filmy_pieter || {}), ...(U.filmy_pietro_osiedle || {}) }).filter(([k]) => k.startsWith(b.nr + "/")).map(([, v]) => v)].filter(Boolean).forEach((s) => { const v = document.createElement("video"); v.preload = "auto"; v.muted = true; v.src = s; });
  }
  function wybierzBudynek(b) {
    if (b.wkrotce || !b.pietra.length) { pokazKomunikat(`${b.nazwa}: ${b.wkrotce || "wkrótce"}`); return; }
    idz({ b: b.nr });
  }

  // przyblizenie kamery do budynku na widoku osiedla
  function przybliz(b, animuj) {
    const k = L.osiedle.kamera;
    if (!b || !b.obrys) { k.style.transform = ""; return; }
    const Lw = L.osiedle, B = bbox(b.obrys);
    const x0 = Lw.x + B.x0 * Lw.s, x1 = Lw.x + B.x1 * Lw.s, y0 = Lw.y + B.y0 * Lw.s, y1 = Lw.y + B.y1 * Lw.s;
    const W = innerWidth, H = innerHeight;
    const z = Math.min(3.2, Math.min((W * 0.86) / (x1 - x0), (H * 0.8) / (y1 - y0)));
    const tx = W / 2 - ((x0 + x1) / 2) * z, ty = H / 2 - ((y0 + y1) / 2) * z; // srodek ekranu: tam pojawi sie budynek
    k.style.transition = animuj ? "transform 1.25s cubic-bezier(.65,0,.25,1)" : "none";
    k.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
  }
  function oddal(animuj) {
    const k = L.osiedle.kamera;
    k.style.transition = animuj ? "transform 1.1s cubic-bezier(.65,0,.25,1)" : "none";
    k.style.transform = "translate(0px, 0px) scale(1)";
  }

  // ---------- poziom 2: budynek ----------
  const obrysyPieter = {};
  function zbudujBudynek(b) {
    const Lw = L.budynek;
    Lw.svg.innerHTML = "";
    Object.keys(obrysyPieter).forEach((k) => delete obrysyPieter[k]);
    if (!b.widok) return;
    const pts = b.pietra.flatMap((p) => p.obrys_na_budynku || []);
    const B = pts.length ? bbox(pts) : null;
    // z filmem przejscia: kadr budynku wyswietlany tak jak film (wycentrowany, wypelnia ekran), zeby ostatnia klatka filmu przeszla w niego bez skoku
    const zFilmem = !!(U.filmy && U.filmy[b.nr]) || !!b.obrysy_pieter;   // wlasny pelnoekranowy kadr budynku tez wypelnia ekran
    ustawObraz(Lw, b.widok, b.widok_w, b.widok_h, "cover", zFilmem || !B ? null : [(B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2], null, zFilmem ? null : B);
    b.pietra.forEach((p) => {
      if (!p.obrys_na_budynku) return;
      const wol = ileWolnych(p.mieszkania || []);
      if (p.zablokowane) {
        const pz = wielokat(p.obrys_na_budynku, "zablokowane");
        pz.addEventListener("click", () => pokazKomunikat(`${pietroNazwa(p.nr)}: ${TXT_ZABLOK}`));
        pz.addEventListener("mouseenter", (e) => pokazDymek(e, `<b>${pietroNazwa(p.nr)}</b><br>${TXT_ZABLOK}`));
        pz.addEventListener("mousemove", przesunDymek); pz.addEventListener("mouseleave", ukryjDymek);
        Lw.svg.append(pz); return;
      }
      const poly = wielokat(p.obrys_na_budynku, wol ? "" : "pelne");
      poly.addEventListener("click", () => idz({ b: b.nr, p: p.nr }));
      poly.addEventListener("mouseenter", (e) => { podswietlPietro(p.nr, true); pokazDymek(e, `<b>${pietroNazwa(p.nr)}</b><br>${wolneTxt(wol)} z ${(p.mieszkania || []).length}`); });
      poly.addEventListener("mousemove", przesunDymek);
      poly.addEventListener("mouseleave", () => { podswietlPietro(p.nr, false); ukryjDymek(); });
      Lw.svg.append(poly); obrysyPieter[p.nr] = poly;
    });
  }
  function podswietlPietro(nr, on) {
    obrysyPieter[nr] && obrysyPieter[nr].classList.toggle("podswietl", on);
    const w = panel.querySelector(`[data-p="${nr}"]`); w && w.classList.toggle("podswietl", on);
  }

  // ---------- poziom 3: rzut pietra ----------
  const obrysyMieszk = {};
  function zbudujRzut(b, p) {
    const Lw = L.rzut;
    Lw.svg.innerHTML = "";
    Object.keys(obrysyMieszk).forEach((k) => delete obrysyMieszk[k]);
    const prz = tryb3d && p.przekroj ? p.przekroj : null;
    Lw.w.classList.toggle("w3d", !!prz);
    const obrysM = (m) => (prz ? prz.obrysy[String(m.nr)] : m.obrys);
    const iw = prz ? prz.w : p.w, ih = prz ? prz.h : p.h;
    // przyciecie do samego budynku (obrysy mieszkan + margines; w 3D wiekszy, zeby bylo widac otoczenie), chyba ze ustawiono p.kadr
    let kadr = prz ? prz.kadr || null : p.kadr || null;   // 06.12: przekroj.kadr = wlasny kadr (np. caly pionowy obraz)
    const pts = (p.mieszkania || []).flatMap((m) => obrysM(m) || []);
    if (!kadr && pts.length) {
      const B = bbox(pts);
      const mx = (B.x1 - B.x0) * (prz ? 0.08 : 0.05) + 20, my = (B.y1 - B.y0) * (prz ? 0.35 : 0.08) + 20;
      kadr = [Math.max(0, B.x0 - mx), Math.max(0, B.y0 - my), Math.min(iw, B.x1 + mx), Math.min(ih, B.y1 + my)];
    }
    // 03.12: przekroj z filmem przejscia z kadru budynku - pelny ekran jak film (bez przeskoku na koncu filmu)
    const fP = prz && filmPietra(b, p);
    Lw.pelny = !!fP;
    Lw.w.classList.toggle("pelny", !!fP);
    if (fP) ustawObraz(Lw, prz.obraz, iw, ih, "cover", null, null);
    else ustawObraz(Lw, prz ? prz.obraz : p.rzut, iw, ih, "contain", null, kadr);
    znak.textContent = prz ? (U.opis_przekroju || "Przekrój poglądowy z modelu 3D, układ ścian z rzutu dewelopera") : (p.opis || U.opis_rzutu || "");
    (p.mieszkania || []).forEach((m) => {
      const ob = obrysM(m);
      if (!ob) return;
      const s = status(m.status);
      const poly = wielokat(ob, "s-" + s + (zeSpacerem(m) ? " ze-spacerem" : ""));   // 05.12: wyroznienie mieszkania ze spacerem 3D
      poly.addEventListener("click", () => idz({ b: b.nr, p: p.nr, m: m.nr }));
      poly.addEventListener("mouseenter", (e) => { podswietlMieszk(m.nr, true); pokazDymek(e, dymekMieszk(m)); });
      poly.addEventListener("mousemove", przesunDymek);
      poly.addEventListener("mouseleave", () => { podswietlMieszk(m.nr, false); ukryjDymek(); });
      Lw.svg.append(poly); obrysyMieszk[m.nr] = poly;
    });
  }
  // 05.12: U.wyroznij_spacer - mieszkania z wlasnym spacerem 3D maja inny kolor, znaczek na liscie i pozycje w legendzie
  function zeSpacerem(m) { return !!(U.wyroznij_spacer && m.spacer); }
  function dymekMieszk(m) {
    const s = status(m.status);
    return `<b>${PM}${esc(m.nr)}</b>${zeSpacerem(m) ? " · <i>spacer 3D</i>" : ""} · ${statusNazwa[s]}<br>${m2(m.m2)} · ${pokojeTxt(m.pokoje)}${s !== "sprzedane" && m.cena ? " · " + zl(m.cena) : ""}`;
  }
  function podswietlMieszk(nr, on) {
    obrysyMieszk[nr] && obrysyMieszk[nr].classList.toggle("podswietl", on);
    const w = panel.querySelector(`[data-m="${nr}"]`);
    if (w) { w.classList.toggle("podswietl", on); if (on && !dotyk) w.scrollIntoView({ block: "nearest" }); }
  }

  // ---------- dymek ----------
  function pokazDymek(e, html) { if (dotyk) return; dymek.innerHTML = html; dymek.classList.add("widoczny"); przesunDymek(e); }
  function przesunDymek(e) { dymek.style.left = e.clientX + "px"; dymek.style.top = e.clientY + "px"; }
  function ukryjDymek() { dymek.classList.remove("widoczny"); }

  // ---------- panel ----------
  function panelOsiedle() {
    panel.className = "panel niski kompakt";   // 03.12: lista budynkow zminimalizowana (Michal), nie zaslania widoku osiedla
    panel.innerHTML = `<h2>Budynki</h2>`;
    const lista = el("div", "lista");
    budynki.forEach((b) => {
      const wk = !!b.wkrotce || !b.pietra.length;
      const all = wszystkie(b), wol = ileWolnych(all);
      const r = el("button", "wiersz");
      r.dataset.b = b.nr;
      r.title = wk ? "" : all.length + " " + odm(all.length, "mieszkanie", "mieszkania", "mieszkań") + " · " + b.pietra.length + " " + odm(b.pietra.length, "kondygnacja", "kondygnacje", "kondygnacji");
      r.innerHTML = `<span class="glowna">${esc(b.nazwa)}</span>` +
        `<span class="znaczek ${wk ? "s-wkrotce" : "s-wolne"}">${wk ? esc(ETYK_WKROTCE) : wol + " wolnych"}</span>`;
      r.addEventListener("click", () => wybierzBudynek(b));
      r.addEventListener("mouseenter", () => { podswietl(b.nr, true); wstepnie(b); });
      r.addEventListener("mouseleave", () => podswietl(b.nr, false));
      lista.append(r);
    });
    panel.append(lista);
  }
  function panelBudynek(b) {
    panel.className = "panel niski";
    const all = wszystkie(b);
    panel.innerHTML = `<h2>${esc(b.nazwa)}</h2><div class="pod">${esc(b.adres || U.podtytul || "")} · ${wolneTxt(ileWolnych(all))} z ${all.length}</div>`;
    const lista = el("div", "lista");
    b.pietra.slice().reverse().forEach((p) => {
      const ms = p.mieszkania || [], wol = ileWolnych(ms);
      const r = el("button", "wiersz");
      r.dataset.p = p.nr;
      r.innerHTML = `<span><span class="glowna">${pietroNazwa(p.nr)}</span><span class="opis">${ms.length} ${odm(ms.length, "mieszkanie", "mieszkania", "mieszkań")}</span></span><span class="znaczek ${wol ? "s-wolne" : "s-sprzedane"}">${wolneTxt(wol)}</span>`;
      if (p.zablokowane) {
        r.classList.add("zablokowany");
        r.querySelector(".znaczek").className = "znaczek s-wkrotce"; r.querySelector(".znaczek").textContent = ETYK_WKROTCE;
        r.addEventListener("click", () => pokazKomunikat(`${pietroNazwa(p.nr)}: ${TXT_ZABLOK}`));
        lista.append(r); return;
      }
      r.addEventListener("click", () => idz({ b: b.nr, p: p.nr }));
      r.addEventListener("mouseenter", () => podswietlPietro(p.nr, true));
      r.addEventListener("mouseleave", () => podswietlPietro(p.nr, false));
      lista.append(r);
    });
    panel.append(lista);
  }
  function panelRzut(b, p, mWybrane) {
    panel.className = "panel kompakt-rzut";   // 03.12: mniejszy panel przy przekroju (Michal)
    const ms = (p.mieszkania || []).slice().sort((a, c) => parseFloat(a.nr) - parseFloat(c.nr));
    panel.innerHTML = `<h2>${esc(b.nazwa)} · ${pietroNazwa(p.nr).toLowerCase()}</h2><div class="pod">${wolneTxt(ileWolnych(ms))} z ${ms.length} ${odm(ms.length, "mieszkania", "mieszkań", "mieszkań")}</div>`;
    // przelacznik 3D / rzut 2D (gdy budynek ma przekroje 3D)
    let przel = null;
    if (!U.tylko3d && b.pietra.some((q) => q.przekroj)) {   // 04.12: U.tylko3d - bez rzutow 2D (wersja demo)
      przel = el("div", "przelacznik");
      [["3D", true], ["Rzut 2D", false]].forEach(([txt, v]) => {
        const t = el("button", tryb3d === v ? "aktywna" : "", txt);
        t.disabled = v && !p.przekroj;
        t.addEventListener("click", () => {
          if (tryb3d === v) return;
          tryb3d = v; ukryjDymek();
          zbudujRzut(b, p); panelRzut(b, p, stan.m); panel.classList.add("widoczny");
        });
        przel.append(t);
      });
    }
    const zak = el("div", "zakladki");
    b.pietra.forEach((q) => {
      const t = el("button", q.nr === p.nr ? "aktywna" : "", pietroNazwa(q.nr));
      if (q.zablokowane) { t.disabled = true; t.title = TXT_ZABLOK; }
      t.addEventListener("click", () => idz({ b: b.nr, p: q.nr }));
      zak.append(t);
    });
    const lista = el("div", "lista");
    ms.forEach((m) => {
      const s = status(m.status);
      const r = el("button", "wiersz" + (String(m.nr) === String(mWybrane) ? " wybrany" : ""));
      r.dataset.m = m.nr;
      r.innerHTML = `<span><span class="glowna">${PM}${esc(m.nr)}${zeSpacerem(m) ? ' <span class="znaczek s-spacer">spacer 3D</span>' : ""}</span><span class="opis">${m2(m.m2)} · ${pokojeTxt(m.pokoje)}</span></span>` +
        (s === "wolne" && m.cena ? `<span class="cena">${zl(m.cena)}</span>` : `<span class="znaczek s-${s}">${statusNazwa[s]}</span>`);
      r.addEventListener("click", () => idz({ b: b.nr, p: p.nr, m: m.nr }));
      r.addEventListener("mouseenter", () => obrysyMieszk[m.nr] && obrysyMieszk[m.nr].classList.add("podswietl"));
      r.addEventListener("mouseleave", () => obrysyMieszk[m.nr] && obrysyMieszk[m.nr].classList.remove("podswietl"));
      lista.append(r);
    });
    const leg = el("div", "legenda", `<span><i style="background:rgba(var(--wolne),.45)"></i>wolne</span><span><i style="background:rgba(var(--rezerwacja),.55)"></i>rezerwacja</span><span><i style="background:rgba(var(--sprzedane),.55)"></i>sprzedane</span>` +
      (U.wyroznij_spacer && ms.some(zeSpacerem) ? `<span><i style="background:rgba(var(--spacer),.6)"></i>ze spacerem 3D</span>` : ""));
    if (przel) panel.append(przel);
    panel.append(zak, lista, leg);
  }

  // ---------- karta mieszkania ----------
  function pokazKarte(b, p, m) {
    const s = status(m.status);
    const k = U.kontakt || {};
    const temat = `${U.nazwa || ""}: mieszkanie ${PM}${m.nr} (${b.nazwa.toLowerCase()}, ${pietroNazwa(p.nr).toLowerCase()})`;
    const tresc = `Dzień dobry,\n\nproszę o informacje o mieszkaniu ${PM}${m.nr} w inwestycji ${U.nazwa || ""} (${b.nazwa.toLowerCase()}, ${pietroNazwa(p.nr).toLowerCase()}, ${m2(m.m2)}).\n\nPozdrawiam`;
    const cenaM2 = m.cena && m.m2 ? m.cena / m.m2 : null;
    const pokazCene = s !== "sprzedane" && m.cena;
    // 03.12: rzut 3D z wirtualnego spaceru (U.rzuty3d[budynek][mieszkanie]) zamiast rzutu 2D, z przelacznikiem
    const r3d = U.rzuty3d && U.rzuty3d[b.nr] && U.rzuty3d[b.nr][String(m.nr)];
    oknoTlo.innerHTML = "";
    const okno = el("div", "okno");
    okno.innerHTML =
      `<button class="zamknij" aria-label="Zamknij">×</button>` +
      (U.tylko3d ? `<div class="karta r3d">${r3d ? `<img class="obraz3d" src="${esc(r3d)}" alt="Rzut 3D mieszkania ${PM}${esc(m.nr)}">` : `<div class="brak">Rzut 3D w przygotowaniu</div>`}</div>` :
      r3d ? `<div class="karta r3d"><div class="przelacznik maly"><button class="aktywna" data-w="3d">Rzut 3D</button><button data-w="2d">Rzut 2D</button></div><img class="obraz3d" src="${esc(r3d)}" alt="Rzut 3D mieszkania ${PM}${esc(m.nr)}">${m.karta ? `<img class="obraz2d" src="${esc(m.karta)}" alt="Karta mieszkania ${PM}${esc(m.nr)}" hidden>` : ""}</div>`
        : `<div class="karta">${m.karta ? `<img src="${esc(m.karta)}" alt="Karta mieszkania ${PM}${esc(m.nr)}">` : `<div class="brak">Brak karty mieszkania</div>`}</div>`) +
      `<div class="info">` +
      `<div><span class="znaczek s-${s}">${statusNazwa[s]}</span></div>` +
      `<h3>Mieszkanie ${PM}${esc(m.nr)}</h3><div class="gdzie">${esc(b.nazwa)} · ${pietroNazwa(p.nr).toLowerCase()}</div>` +
      `<dl><dt>Metraż</dt><dd>${m2(m.m2)}</dd><dt>Pokoje</dt><dd>${m.pokoje ?? "—"}</dd>` +
      (pokazCene ? `<dt>Cena</dt><dd class="duza">${zl(m.cena)}</dd>` + (cenaM2 ? `<dt>Cena za m²</dt><dd>${zl(cenaM2)}</dd>` : "") : "") +
      `</dl><div class="przyciski">` +
      (m.spacer ? `<a class="przycisk${s === "sprzedane" ? "" : " glowny"}" href="${esc(m.spacer)}" target="_blank" rel="noopener">Wirtualny spacer 3D ↗</a>` : "") +
      (s !== "sprzedane" && k.email ? `<a class="przycisk${m.spacer ? "" : " glowny"}" href="mailto:${esc(k.email)}?subject=${encodeURIComponent(temat)}&body=${encodeURIComponent(tresc)}">Zapytaj o to mieszkanie</a>` : "") +
      (k.telefon ? `<a class="przycisk" href="tel:${esc(k.telefon.replace(/\s/g, ""))}">Zadzwoń: ${esc(k.telefon)}</a>` : "") +
      (m.oferta ? `<a class="przycisk" href="${esc(m.oferta)}" target="_blank" rel="noopener">Oferta na stronie dewelopera ↗</a>` : "") +
      `</div><div class="stopka">${esc(U.stopka_karty || "")}${D.pobrano ? ` Stan danych: ${new Date(D.pobrano).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" })}.` : ""}</div></div>`;
    okno.querySelector(".zamknij").addEventListener("click", () => idz({ b: b.nr, p: p.nr }));
    okno.querySelectorAll(".karta img").forEach((img) => img.addEventListener("click", () => window.open(img.getAttribute("src"), "_blank")));
    okno.querySelectorAll(".karta .przelacznik button").forEach((t) => t.addEventListener("click", () => {
      const w3 = t.dataset.w === "3d", k = okno.querySelector(".karta");
      k.classList.toggle("r3d", w3);
      k.querySelector(".obraz3d").hidden = !w3; const o2 = k.querySelector(".obraz2d"); if (o2) o2.hidden = w3;
      k.querySelectorAll(".przelacznik button").forEach((x) => x.classList.toggle("aktywna", x === t));
    }));
    if (r3d && !m.karta) { const t2 = okno.querySelector('.karta [data-w="2d"]'); if (t2) t2.disabled = true; }
    okno.addEventListener("click", (e) => e.stopPropagation());
    oknoTlo.append(okno);
    oknoTlo.onclick = () => idz({ b: b.nr, p: p.nr });
    requestAnimationFrame(() => oknoTlo.classList.add("widoczne"));
  }
  function ukryjKarte() { oknoTlo.classList.remove("widoczne"); }

  // ---------- komunikat ----------
  let tK;
  function pokazKomunikat(t) { komunikat.textContent = t; komunikat.classList.add("widoczny"); clearTimeout(tK); tK = setTimeout(() => komunikat.classList.remove("widoczny"), 2600); }

  // ---------- okruszki ----------
  function zbudujOkruszki() {
    okruszki.innerHTML = "";
    const b = budynek(stan.b), p = b && pietro(b, stan.p);
    const dodaj = (txt, cel) => { const x = el("button", "", txt); x.addEventListener("click", () => cel && idz(cel)); okruszki.append(x); };
    dodaj(stan.b ? "← Całe osiedle" : "Osiedle", stan.b ? {} : null);
    if (b) dodaj(p ? b.nazwa : b.nazwa, p ? { b: b.nr } : null);
    if (p) dodaj(pietroNazwa(p.nr), null);
  }

  // ---------- nawigacja ----------
  const budynek = (nr) => budynki.find((b) => b.nr === String(nr));
  const pietro = (b, nr) => (nr == null ? null : b.pietra.find((p) => String(p.nr) === String(nr)));
  const mieszk = (p, nr) => (nr == null ? null : (p.mieszkania || []).find((m) => String(m.nr) === String(nr)));
  let stan = {};
  let warstwaAktywna = null;
  function pokazWarstwe(Lw) {
    Object.values(L).forEach((x) => x.w.classList.toggle("aktywna", x === Lw));
    warstwaAktywna = Lw;
    root.classList.toggle("w-rzucie", Lw === L.rzut);
  }
  const czytaj = () => {
    const h = location.hash.replace(/^#\/?/, "");
    const s = {};
    (h.match(/([bpm])(-?[\w.]+)/g) || []).forEach((t) => { s[t[0]] = t.slice(1); });
    return s;
  };
  const zapisz = (s) => (s.b ? "#b" + s.b + (s.p != null ? "/p" + s.p + (s.m != null ? "/m" + s.m : "") : "") : "#");
  function idz(s) {
    const h = zapisz(s);
    if (location.hash === h || (h === "#" && !location.hash)) pokaz(s);
    else location.hash = h;
  }
  addEventListener("hashchange", () => pokaz(czytaj()));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (stan.m != null) idz({ b: stan.b, p: stan.p });
    else if (stan.p != null) idz({ b: stan.b });
    else if (stan.b) idz({});
  });

  let czas = [];
  const pozniej = (ms, f) => czas.push(setTimeout(f, ms));
  function pokaz(s, start) {
    czas.forEach(clearTimeout); czas = [];
    ukryjDymek();
    let b = s.b && budynek(s.b);
    if (b && (b.wkrotce || !b.pietra.length)) b = null;
    let p = b && pietro(b, s.p);
    if (p && p.zablokowane) p = null;   // tryb demo: pietro niedostepne
    let m = p && mieszk(p, s.m);
    const nowy = { b: b ? b.nr : null, p: p ? p.nr : null, m: m ? m.nr : null };
    const stary = stan;
    stan = nowy;
    zbudujOkruszki();

    if (!b) {
      // osiedle
      ukryjKarte();
      panelOsiedle();
      if (warstwaAktywna !== L.osiedle) {
        const zBud = stary.b && budynek(stary.b);
        // powrot do osiedla: z pietra najpierw film pietro->budynek od konca, potem przelot budynek->osiedle od konca
        const stP = zBud && stary.p != null && pietro(zBud, stary.p);
        const fwP = stP && tryb3d && stP.przekroj && filmPietra(zBud, stP, true);
        const fwB = zBud && U.filmy_wstecz && U.filmy_wstecz[zBud.nr];
        // 03.12: jesli jest bezposredni film pietro->osiedle (U.filmy_pietro_osiedle["3/1"]), gra tylko on zamiast dwoch
        const fwD = stP && tryb3d && stP.przekroj && U.filmy_pietro_osiedle && U.filmy_pietro_osiedle[zBud.nr + "/" + stP.nr];
        const fw = start ? null : fwD ? [fwD] : fwB ? [fwP, fwB].filter(Boolean) : null;
        if (fw) {
          podpowiedz.textContent = ""; panel.classList.remove("widoczny"); ukryjKarte();
          grajFilmy(fw, () => { oddal(false); pokazWarstwe(L.osiedle); panel.classList.add("widoczny");
            podpowiedz.textContent = dotyk ? "Dotknij budynku, aby go przybliżyć" : "Kliknij budynek, aby go przybliżyć"; });
          znak.textContent = U.opis_widoku || "";
          return;
        }
        if (zBud && !start) { przybliz(zBud, false); pokazWarstwe(L.osiedle); requestAnimationFrame(() => requestAnimationFrame(() => oddal(true))); }
        else { oddal(false); pokazWarstwe(L.osiedle); }
      } else oddal(true);
      L.osiedle.kamera.classList.remove("w-ruchu");
      panel.classList.add("widoczny");
      podpowiedz.textContent = dotyk ? "Dotknij budynku, aby go przybliżyć" : "Kliknij budynek, aby go przybliżyć";
      znak.textContent = U.opis_widoku || "";
      return;
    }
    wstepnie(b);
    if (!p) {
      // budynek
      ukryjKarte();
      panel.classList.remove("widoczny");
      const zOsiedla = !stary.b;
      zbudujBudynek(b);
      const pokazBud = () => {
        if (b.widok) {
          L.budynek.kamera.style.transition = "none";
          L.budynek.kamera.style.transform = zOsiedla && !start && !(U.filmy && U.filmy[b.nr]) ? "scale(1.06)" : "";
          pokazWarstwe(L.budynek);
          requestAnimationFrame(() => requestAnimationFrame(() => { L.budynek.kamera.style.transition = "transform 1.2s cubic-bezier(.2,.8,.2,1)"; L.budynek.kamera.style.transform = ""; }));
        } else pokazWarstwe(L.osiedle);
        panelBudynek(b);
        panel.classList.add("widoczny");
        podpowiedz.textContent = b.widok ? (dotyk ? "Dotknij piętra na budynku lub wybierz z listy" : "Wskaż piętro na budynku lub wybierz z listy") : "Wybierz piętro z listy";
        znak.textContent = b.opis_widoku || U.opis_widoku_budynku || "";
      };
      if (zOsiedla && !start) {
        podpowiedz.textContent = "";
        const f = U.filmy && U.filmy[b.nr];
        if (f) { grajFilm(f, pokazBud); }
        else {
          pokazWarstwe(L.osiedle);
          L.osiedle.kamera.classList.add("w-ruchu");
          przybliz(b, true);
          pozniej(b.widok ? 900 : 1250, pokazBud);
        }
      } else {
        const stP = stary.b === b.nr && stary.p != null && pietro(b, stary.p);
        const fW = !start && stP && tryb3d && stP.przekroj && filmPietra(b, stP, true);
        if (fW) { podpowiedz.textContent = ""; grajFilm(fW, pokazBud); return; }   // z pietra do budynku: ten sam film od konca
        if (!b.widok) przybliz(b, false);
        pokazBud();
      }
      return;
    }
    // rzut pietra (+ ew. karta)
    const zmianaPietra = stary.b !== nowy.b || stary.p !== nowy.p;
    const fWejscie = zmianaPietra && !start && stary.b === nowy.b && stary.p == null && tryb3d && p.przekroj && filmPietra(b, p);
    if (fWejscie) {
      // z kadru budynku na pietro: film (kamera wznosi sie nad budynek i odslania pietro), potem przekroj bez animacji
      zbudujRzut(b, p);
      panel.classList.remove("widoczny"); podpowiedz.textContent = "";
      grajFilm(fWejscie, () => {
        L.rzut.kamera.style.transition = "none"; L.rzut.kamera.style.transform = "";
        pokazWarstwe(L.rzut);
        panelRzut(b, p, m && m.nr); panel.classList.add("widoczny");
        podpowiedz.textContent = dotyk ? "Dotknij mieszkania, aby zobaczyć kartę" : "Kliknij mieszkanie, aby zobaczyć kartę";
      });
      return;
    }
    if (zmianaPietra) {
      zbudujRzut(b, p);
      panelRzut(b, p, m && m.nr);
      if (warstwaAktywna !== L.rzut) {
        L.rzut.kamera.style.transition = "none";
        L.rzut.kamera.style.transform = "translateY(18px)";
        pokazWarstwe(L.rzut);
        requestAnimationFrame(() => requestAnimationFrame(() => { L.rzut.kamera.style.transition = "transform .7s cubic-bezier(.2,.8,.2,1)"; L.rzut.kamera.style.transform = ""; }));
      }
      panel.classList.add("widoczny");
    } else {
      panel.querySelectorAll(".wiersz").forEach((w) => w.classList.toggle("wybrany", w.dataset.m === String(m && m.nr)));
    }
    podpowiedz.textContent = m ? "" : (dotyk ? "Dotknij mieszkania, aby zobaczyć kartę" : "Kliknij mieszkanie, aby zobaczyć kartę");
    if (m) pokazKarte(b, p, m); else ukryjKarte();
  }
  // filmy przejsc budynek -> pietro (przekroj 3D): U.filmy_pieter["3/1"], wstecz: U.filmy_pieter_wstecz["3/1"]
  function filmPietra(b, p, wstecz) {
    const t = wstecz ? U.filmy_pieter_wstecz : U.filmy_pieter;
    return (t && t[b.nr + "/" + p.nr]) || null;
  }
  // 03.12: po filmie nowa warstwa ma byc pod nim od razu (bez 0,6 s przenikania warstw) -
  // inaczej pod znikajacym filmem przeswituje poprzedni kadr i obraz "drga" na koncu
  function podmienPodFilmem(potem) {
    root.classList.add("bez-przejsc");
    potem();
    void root.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("bez-przejsc")));
  }
  function grajFilmy(lista, potem) {
    if (lista.length < 2) { grajFilm(lista[0], potem); return; }
    // pierwszy film na `film`, kolejny laduje sie od razu na `film2` i startuje w chwili konca pierwszego
    const [a, b] = [film, film2];
    b.src = lista[1]; b.load(); b.style.opacity = 0;
    a.src = lista[0]; a.style.opacity = 1;
    let koniec = false;
    const dalej = () => {
      if (koniec) return; koniec = true;
      b.style.transition = "none"; b.style.opacity = 1; b.style.zIndex = 6;
      b.play().catch(() => {});
      setTimeout(() => { a.style.opacity = 0; }, 60);
      let k2 = false;
      const zakoncz = () => { if (k2) return; k2 = true; podmienPodFilmem(potem); setTimeout(() => { b.style.transition = "opacity .3s"; b.style.opacity = 0; b.style.zIndex = 5; }, 150); };
      b.onended = zakoncz; b.onerror = zakoncz;
    };
    a.onended = dalej; a.onerror = dalej;
    a.play().catch(dalej);
  }
  function grajFilm(src, potem) {
    film.src = src;
    film.style.opacity = 1;
    let koniec = false;
    const zakoncz = () => { if (koniec) return; koniec = true; podmienPodFilmem(potem); setTimeout(() => (film.style.opacity = 0), 150); };
    film.onended = zakoncz; film.onerror = zakoncz;
    film.play().catch(zakoncz);
  }

  // start
  pokaz(czytaj(), true);
})();

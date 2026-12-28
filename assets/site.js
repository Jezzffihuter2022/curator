/* Page code for curator.wangchuyao.com.
   Each section lives at its own path; this file renders the shared chrome
   (header, navigation, footer, modals) and the section named by
   <body data-page="..."> using the data in data.js. */

/* ---------- Sections and their paths ---------- */
const pages = [
  { key:"cabinet",    path:"/",                  label:"甄选珍奇" },
  { key:"gallery",    path:"/gallery/",          label:"藏品图览" },
  { key:"treasures",  path:"/orders-jewellery/", label:"勋章与珠宝" },
  { key:"regalia",    path:"/dress-couture/",    label:"礼服与华服" },
  { key:"chronicles", path:"/chronicles/",       label:"藏品札记" },
  { key:"departures", path:"/departures/",       label:"甄选出让" },
];
const pageByKey = Object.fromEntries(pages.map(p => [p.key, p]));
const currentPage = document.body.dataset.page || "cabinet";

const cabinetIntro = '多类精品并置于此，以数件勾勒整体';
const curatorNote = '我对礼服、勋章与仪式器物的兴趣由来已久，到伦敦后才发现这些东西可以被实际收藏。通过这个网站，我把收藏的礼服、时装、勋章与珠宝放在同一视野中。当它们并置，审美趣味、制度等级与权力象征之间的关联会更容易被看见。器物不仅记录历史，也通过材质、造型和佩戴方式塑造观看者的判断。<br><br>这种呈现带有明确的个人取向。我偏爱承载密集历史与仪式感的器物，把制度性的威严转成可见、可感的视觉效果。一些有争议的历史符号，或许会被看成风格；某些沉重的等级秩序，也容易显得优雅。<br><br>因此，我想呈现的不只是器物本身，也包括观看它们的方式。它不试图给出标准答案，只保留一种仍在形成中的判断。';

const divider = '<div class="neo-divider section-after-divider"><div class="nd-line"></div><div class="nd-dot"></div><div class="nd-line"></div></div>';

function allItems() { return [...collection.regalia, ...collection.treasures]; }
function itemUrl(item) { return (item.id.startsWith("r") ? pageByKey.regalia : pageByKey.treasures).path + "#" + item.id; }
function articleUrl(id) { return pageByKey.chronicles.path + "#" + id; }

/* ---------- Shared chrome ---------- */
function renderChrome() {
  const hasDepartures = allItems().some(i => i.forSale);
  const nav = pages
    .filter(p => p.key !== "departures" || hasDepartures)
    .map(p => '<a class="tab-btn' + (p.key === currentPage ? ' active' : '') + '" href="' + p.path + '">' + p.label + '</a>')
    .join("");

  document.getElementById("site").innerHTML =
    '<header class="header">' +
      '<h1>汪楚尧 · 收藏与策展</h1>' +
      '<p class="header-subtitle">审美、身份与权力的器物叙事</p>' +
    '</header>' +
    '<nav class="tabs-container"><div class="tabs-bar">' + nav + '</div></nav>' +
    '<div class="main"><div class="tab-content" id="page"></div></div>' +

    '<div class="lightbox" id="lightbox" onclick="closeLightbox(event)">' +
      '<button class="lightbox-close" onclick="closeLightbox(event)">✕</button>' +
      '<button class="lightbox-nav lightbox-prev" id="lightboxPrev" onclick="event.stopPropagation();stepLightbox(-1)" aria-label="上一幅">‹</button>' +
      '<button class="lightbox-nav lightbox-next" id="lightboxNext" onclick="event.stopPropagation();stepLightbox(1)" aria-label="下一幅">›</button>' +
      '<picture><source id="lightboxSrc" type="image/webp"><img id="lightboxImg" src="" alt=""></picture>' +
      '<div class="lightbox-spin" id="lightboxSpin"></div>' +   /* 2026-12 (added): shown only while a slow image loads */
      '<div class="lightbox-info"><div class="lightbox-dots" id="lightboxDots"></div><div class="lightbox-title" id="lightboxTitle"></div><div class="lightbox-desc" id="lightboxDesc"></div>' +
        '<a id="lightboxArticleLink" href="#" style="display:none;margin-top:11px;padding:7px 20px;border:1px solid rgba(245,240,232,0.5);border-radius:2px;color:#F5F0E8;font-family:var(--serif);font-size:var(--fs-small);letter-spacing:2px;text-decoration:none;cursor:pointer;transition:background 0.2s;" onclick="articleFromLightbox(event)" onmouseover="this.style.background=\'rgba(245,240,232,0.1)\'" onmouseout="this.style.background=\'transparent\'">阅读札记</a>' +
      '</div>' +
    '</div>' +

    '<div class="article-modal" id="articleModal" onclick="closeArticle(event)">' +
      '<div class="article-modal-inner" onclick="event.stopPropagation()">' +
        '<button class="article-modal-close" onclick="closeArticle(event)">✕</button>' +
        '<div class="article-modal-title" id="articleTitle"></div>' +
        '<div class="article-modal-date" id="articleDate"></div>' +
        '<div id="articleImgContainer"></div>' +
        '<div class="article-modal-body" id="articleBody"></div>' +
        '<div id="articleItemLink"></div>' +
      '</div>' +
    '</div>' +

    '<footer class="footer">' +
      '<div class="neo-divider" style="margin-bottom:20px"><div class="nd-line"></div><div class="nd-dot"></div><div class="nd-line"></div></div>' +
      '<p>汪楚尧<span class="en">Julian</span></p>' +
      '<p style="margin-top:10px"><button class="footer-note-link" onclick="openCuratorNote()">策展手记</button></p>' +
      '<p style="margin-top:8px"><a href="https://curator.wangchuyao.com">curator.wangchuyao.com</a></p>' +
    '</footer>' +

    '<div class="curator-note-modal" id="curatorNoteModal" onclick="if(event.target===this||event.target.classList.contains(\'curator-note-modal-close\')){closeCuratorNote();}">' +
      '<button class="curator-note-modal-close">✕</button>' +
      '<div class="curator-note-modal-inner" onclick="event.stopPropagation()">' +
        '<div class="curator-note-modal-title">策展手记</div>' +
        curatorNote +
      '</div>' +
    '</div>';
}

/* ---------- Footer modals ---------- */
function openCuratorNote() { document.getElementById("curatorNoteModal").classList.add("open"); document.body.style.overflow = "hidden"; }
function closeCuratorNote() { document.getElementById("curatorNoteModal").classList.remove("open"); document.body.style.overflow = ""; }

/* ---------- Helpers ---------- */
function parseYear(y) {
  if (!y || y === "当代") return 9999;
  const n = parseInt(y.replace("约", "").trim(), 10);
  return isNaN(n) ? 9999 : n;
}

/* ---------- Responsive images ----------
   tools/responsive.py writes WebP copies of every image at several widths (480, 800, 1200, and 1600/2400 where a
   _large file allows) and lists them in assets/img-sizes.js. Each image is emitted as a <picture> whose srcset holds
   those widths and whose sizes says how wide the image is drawn in that layout, so the browser downloads the
   smallest copy that fills the space at the screen's pixel density. The original JPG stays as the fallback src. */
const IMG_SIZES = window.IMG_SIZES || {};
/* 2026-12 (changed): the phone entries now give the drawn width, page edges, gaps and card padding taken off
   (measured on 390, 402 and 440 px screens, rounded up), instead of 50vw, 34vw and 100vw; with the density cap below
   a 372 px article image on a 402 px phone gets the 800 px file, no longer the 1200 px one. */
const SIZES = {
  card: "(max-width: 640px) calc(50vw - 36px), (max-width: 1239px) 50vw, 300px",   /* two columns on phones and mid widths, 297 px cards from 1240 px */
  gallery: "(max-width: 640px) calc(33.4vw - 13px), (max-width: 1239px) 25vw, 310px",
  articleHalf: "(max-width: 640px) calc(100vw - 30px), 360px",   /* two-column article grids; one column on phones */
  articleFull: "(max-width: 640px) calc(100vw - 30px), 720px",
};
function variantSrcset(src) {
  const m = IMG_SIZES[src];
  if (!m || !m.w.length) return "";
  const stem = src.replace(/\.[a-z]+$/i, "");
  return m.w.map(w => stem + "_w" + w + ".webp " + w + "w").join(", ");
}
function fullImage(src) { const m = IMG_SIZES[src]; return m ? m.full : src; }
/* 2026-12 (added): page images follow the lightbox's density cap (LB_DPR_CAP, 2). On a 3x phone the browser would
   otherwise fetch a copy three times the drawn width; each length in `sizes` is scaled by cap/dpr so that it fetches
   one about twice the drawn width (a 195 px card on a 3x phone gets the 480 px file instead of the 800 px one). At
   phone viewing distance the difference cannot be seen, and pinch-zoom still swaps in the full file (upgradeImage). */
const PAGE_DPR_FACTOR = Math.min(1, 2 / (window.devicePixelRatio || 1));
function cappedSizes(sizes) {
  if (PAGE_DPR_FACTOR >= 1) return sizes;
  const k = PAGE_DPR_FACTOR.toFixed(3);
  return sizes.split(/,\s*(?![^()]*\))/).map(part => part.trim().replace(/(calc\([^()]*\)|\S+)$/, len => "calc(" + len.replace(/^calc/, "") + " * " + k + ")")).join(", ");
}
function picture(src, sizes, attrs) {
  const set = variantSrcset(src);
  const img = '<img src="' + src + '" data-full="' + fullImage(src) + '" ' + (attrs || '') + '>';
  return set ? '<picture><source type="image/webp" srcset="' + set + '" sizes="' + cappedSizes(sizes) + '">' + img + '</picture>' : img;   /* 2026-12: cappedSizes (was sizes) */
}
/* Pinch-zoom does not make browsers fetch a larger srcset candidate, so once the visitor zooms in (visual viewport
   scale above 1.15) the lightbox image and the open article's images are replaced by their full-size file. The full
   file is loaded in the background first and swapped in only when ready, and only if the same image is still shown. */
function upgradeImage(img) {
  const full = img.dataset.full;
  if (!full || img.dataset.zoomed) return;
  img.dataset.zoomed = "1";
  const pre = new Image();
  pre.onload = () => {
    if (img.dataset.full !== full) return;
    const source = img.parentNode && img.parentNode.tagName === "PICTURE" ? img.parentNode.querySelector("source") : null;
    if (source) source.removeAttribute("srcset");
    img.src = full;
  };
  pre.src = full;
}
function upgradeOnZoom() {
  const vv = window.visualViewport;
  if (!vv || vv.scale < 1.15) return;
  if (document.getElementById("lightbox").classList.contains("open")) upgradeImage(document.getElementById("lightboxImg"));
  if (document.getElementById("articleModal").classList.contains("open")) document.querySelectorAll("#articleImgContainer img").forEach(upgradeImage);
}
if (window.visualViewport) window.visualViewport.addEventListener("resize", upgradeOnZoom);

function renderCard(item, index, hideTags) {
  const img = item.image ? picture(item.image, SIZES.card, 'alt="' + item.title + '" loading="lazy"') : '<span class="item-placeholder">✦</span>';
  const tag = (!hideTags && item.forSale) ? '<span class="item-tag sale">可出让</span>' : '';
  return '<div class="item-card" style="animation:fadeIn 0.4s ease ' + (index * 0.06) + 's both" onclick="openLightbox(\'' + item.id + '\')">' +
    '<div class="item-image">' + img + '</div><div class="item-info"><div class="item-title">' + item.title + '</div>' +
    '<div class="item-meta"><span>' + (item.origin || '') + '</span><span>' + (item.year || '') + '</span>' + tag + '</div></div></div>';
}

/* ---------- Section renderers ---------- */
let filters = { regalia: [], treasures: [] };
let lightboxIds = [];   /* ids in the order the current page shows them */
let lightboxCurrent = null;
let lightboxImages = [], lightboxIndex = 0;   /* 2026-12 (added): the open item's images and the one shown */

function renderCabinet() {
  const all = allItems();
  const featured = featuredIds.map(id => all.find(i => i.id === id)).filter(Boolean);
  lightboxIds = featured.map(i => i.id);
  document.getElementById("page").innerHTML =
    '<div class="section-header" style="padding-top:20px;padding-bottom:8px"><div class="section-title">甄选珍奇</div></div>' +
    '<div class="type-statement cabinet-intro">' + cabinetIntro + '</div>' +
    divider +
    '<div class="featured-grid cabinet-grid">' + featured.map((i, n) => renderCard(i, n, true)).join("") + '</div>';
}

function renderCollection(key) {
  const items = collection[key] || [];
  const order = typeOrder[key] || [];
  const rawTypes = [...new Set(items.map(i => i.type))];
  const types = [...order.filter(t => rawTypes.includes(t)), ...rawTypes.filter(t => !order.includes(t))];
  const af = filters[key] || [];
  const filtered = af.length === 0 ? items : items.filter(i => af.includes(i.type));
  const sorted = [...filtered].sort((a, b) => parseYear(a.year) - parseYear(b.year));
  lightboxIds = sorted.map(i => i.id);
  const stmts = sectionStatements[key] || [];
  const sh = stmts.length > 0 ? '<div class="type-statement">' + stmts.join('<br>') + '</div>' : '';
  let fh = '';
  if (types.length > 1) {
    fh = '<div class="filter-bar"><button class="filter-btn ' + (af.length === 0 ? 'active' : '') + '" onclick="toggleFilter(\'' + key + '\',\'all\')">全部</button>' +
      types.map(t => '<button class="filter-btn ' + (af.includes(t) ? 'active' : '') + '" onclick="toggleFilter(\'' + key + '\',\'' + t + '\')">' + t + '</button>').join("") + '</div>';
  }
  document.getElementById("page").innerHTML =
    '<div class="section-header"><div class="section-title">' + pageByKey[key].label + '</div></div>' +
    sh + divider + fh +
    '<div class="featured-grid">' + sorted.map((i, n) => renderCard(i, n, false)).join("") + '</div>';
}

function articleDeck(a) {
  /* the objects an article is about: one object "title · origin · year"; two objects "title · origin" each (no year,
     to keep one line); three or more, the titles. An article's own `deck` field, when present, replaces all of this. */
  if (a.deck) return a.deck;
  const linked = allItems().filter(i => i.articleLink === a.id).sort((x, y) => parseYear(x.year) - parseYear(y.year));
  if (linked.length === 0) return '';
  if (linked.length > 2) return linked.map(i => i.title).join('、');
  if (linked.length === 2) return linked.map(i => [i.title, i.origin].filter(Boolean).join(' · ')).join('；');
  return linked.map(i => [i.title, i.origin, i.year].filter(Boolean).join(' · ')).join('；');
}

function renderChronicleRow(a) {
  const deck = articleDeck(a);
  return '<div class="chronicle-row" onclick="openArticle(\'' + a.id + '\')">' +
    '<div class="chronicle-row-title">' + a.title + '</div>' +
    (deck ? '<div class="chronicle-row-deck">' + deck + '</div>' : '') +
    '</div>';
}

function renderChronicles() {
  /* Articles are shown in three groups that follow the site's subtitle:
     aesthetics (craft), identity (persons) and power (institutions). */
  const grouped = chronicleGroups.map(g => ({ ...g, items: collection.chronicles.filter(a => a.group === g.key) })).filter(g => g.items.length > 0);
  const ungrouped = collection.chronicles.filter(a => !chronicleGroups.some(g => g.key === a.group));
  if (ungrouped.length > 0) grouped.push({ key: "other", label: "其他", statement: "", items: ungrouped });
  document.getElementById("page").innerHTML =
    '<div class="chronicle-columns" style="padding-top:var(--edge)">'   /* no page title or divider: the three group headings open the page, as on the gallery */ + grouped.map(g =>
      '<section class="chronicle-group" id="group-' + g.key + '">' +
        '<div class="chronicle-group-title">' + g.label + '</div>' +
        (g.statement ? '<div class="chronicle-group-statement">' + g.statement + '</div>' : '') +
        '<div class="chronicle-list">' + g.items.map(a => renderChronicleRow(a)).join("") + '</div>' +
      '</section>'
    ).join("") + '</div>';
}

function renderDepartures() {
  const fs = allItems().filter(i => i.forSale);
  lightboxIds = fs.map(i => i.id);
  document.getElementById("page").innerHTML =
    '<div class="section-header"><div class="section-title">甄选出让</div></div>' +
    divider +
    '<div class="curator-statement" style="padding-bottom:16px">以下藏品可转让，欢迎通过页尾方式联系。</div>' +
    (fs.length > 0
      ? '<div class="featured-grid" style="padding-top:8px">' + fs.map((i, n) => renderCard(i, n, false)).join("") + '</div>'
      : '<div class="curator-statement" style="color:var(--text-muted)">暂无出让藏品</div>');
}

function renderGallery() {
  /* Every item's cover image, in a fresh random order on each visit. */
  const items = allItems().filter(i => i.image);
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  lightboxIds = items.map(i => i.id);
  document.getElementById("page").innerHTML =
    '<div class="gallery-grid" style="padding-top:var(--edge)">' +
      items.map(i => '<div class="gallery-item" onclick="openLightbox(\'' + i.id + '\')">' + picture(i.image, SIZES.gallery, 'alt="' + i.title + '" loading="lazy" onerror="this.closest(\'.gallery-item\').style.display=\'none\'"') + '</div>').join("") +
    '</div>';
}

function renderText() {
  /* /text/: every piece of site text in reading order, generated from data.js, for proofreading.
     Not linked from the navigation. Character counts exclude spaces and punctuation-free
     only in the sense of raw length, so they match the catalogue target (100-130). */
  const strip = h => h.replace(/<[^>]+>/g, '');
  const esc = t => (t || '');
  const count = t => strip(t).replace(/\s/g, '').length;
  const itemBlock = i => {
    const art = i.articleLink ? collection.chronicles.find(c => c.id === i.articleLink) : null;
    return '<div class="text-item" id="' + i.id + '"><div class="text-item-head"><span class="text-id">' + i.id + '</span>' +
      '<span class="text-title">' + i.title + '</span><span class="text-meta">' + [i.origin, i.year, i.type].filter(Boolean).join(' · ') + '</span></div>' +
      '<p class="text-desc">' + esc(i.description) + '<span class="text-count">' + count(i.description) + '</span></p>' +
      (art ? '<div class="text-link">札记：' + art.title + '</div>' : '') + '</div>';
  };
  const section = key => {
    const items = collection[key] || [];
    const order = typeOrder[key] || [];
    const types = [...order.filter(t => items.some(i => i.type === t)), ...[...new Set(items.map(i => i.type))].filter(t => !order.includes(t))];
    return '<h2 class="text-h2" id="sec-' + key + '">' + pageByKey[key].label + '</h2>' +
      '<p class="text-statement">' + (sectionStatements[key] || []).join('<br>') + '</p>' +
      types.map(t => '<h3 class="text-h3">' + t + '</h3>' +
        items.filter(i => i.type === t).sort((a, b) => parseYear(a.year) - parseYear(b.year)).map(itemBlock).join('')).join('');
  };
  const articleBlock = a => {
    const linked = allItems().filter(i => i.articleLink === a.id).sort((x, y) => parseYear(x.year) - parseYear(y.year));
    return '<div class="text-article" id="' + a.id + '"><div class="text-item-head"><span class="text-id">' + a.id + '</span>' +
      '<span class="text-title">' + a.title + '</span><span class="text-meta">' + (articleDeck(a) || '') + (a.date ? ' · ' + a.date : '') + '</span></div>' +
      '<div class="text-body">' + (a.excerpt || '') + '</div>' +
      (linked.length ? '<div class="text-link">藏品：' + linked.map(i => i.title).join('、') + '</div>' : '') +
      '<div class="text-count-line">' + count(a.excerpt || '') + ' 字</div></div>';
  };
  const groups = chronicleGroups.map(g => ({ ...g, items: collection.chronicles.filter(a => a.group === g.key) })).filter(g => g.items.length);
  const n = allItems().length, m = collection.chronicles.length;
  document.getElementById("page").innerHTML =
    '<div class="text-page">' +
    '<div class="section-header"><div class="section-title">全文</div></div>' +
    '<p class="text-note">本页由 data.js 自动生成，与站点同步：' + n + ' 件藏品著录，' + m + ' 篇札记。著录末尾的数字为字数。</p>' +
    '<p class="text-toc"><a href="#sec-intro">导语</a> · <a href="#sec-regalia">礼服与华服</a> · <a href="#sec-treasures">勋章与珠宝</a> · <a href="#sec-chronicles">藏品札记</a> · <a href="#sec-note">策展手记</a></p>' +
    '<h2 class="text-h2" id="sec-intro">导语</h2>' +
    '<p class="text-statement">首页：' + cabinetIntro + '</p>' +
    section("regalia") + section("treasures") +
    '<h2 class="text-h2" id="sec-chronicles">藏品札记</h2>' +
    groups.map(g => '<h3 class="text-h3">' + g.label + '</h3>' + g.items.map(articleBlock).join('')).join('') +
    '<h2 class="text-h2" id="sec-note">策展手记</h2><div class="text-body">' + curatorNote + '</div>' +
    '</div>';
}

function renderNotFound() {
  document.getElementById("page").innerHTML =
    '<div class="section-header"><div class="section-title">未找到页面</div></div>' +
    divider +
    '<div class="curator-statement">此地址下没有内容。各板块入口见上方导航，或<a class="inline-link" href="/">回到首页</a>。</div>';
}

function renderPage() {
  switch (currentPage) {
    case "cabinet": renderCabinet(); break;
    case "regalia": renderCollection("regalia"); break;
    case "treasures": renderCollection("treasures"); break;
    case "chronicles": renderChronicles(); break;
    case "departures": renderDepartures(); break;
    case "gallery": renderGallery(); break;
    case "text": renderText(); break;
    default: renderNotFound();
  }
}

function toggleFilter(k, v) { filters[k] = v === "all" ? [] : [v]; renderCollection(k); }

/* ---------- Deep links ---------- */
function setHash(id) { history.replaceState(null, "", id ? "#" + id : location.pathname + location.search); }

/* ---------- Lightbox ---------- */
/* 2026-12 (added). The images an item shows in the lightbox, in order: its own gallery list when it has one (items that
   share an essay with another item), otherwise its cover followed by its essay's images that are not another item's cover. */
function itemImages(item) {
  return [...itemEssayImages(item), ...(item.galleryExtra || [])];   /* images not in any essay come last */
}
function itemEssayImages(item) {
  if (item.gallery) return item.gallery;
  const a = item.articleLink && collection.chronicles.find(c => c.id === item.articleLink);
  if (!a) return [item.image];
  const covers = new Set(allItems().filter(i => i.articleLink === a.id).map(i => i.image));
  const rest = ["image", "image2", "image3", "image4", "image5", "image6", "image7", "image8"].map(k => a[k])
    .concat(a.introImages || [], ...(a.objImages || []))   /* 2026-12 (added): per-object essays list their images here */
    .filter((s, i, all) => s && !covers.has(s) && all.indexOf(s) === i);
  return [item.image, ...rest];
}
/* 2026-12 (rewritten for speed). The lightbox picks its file itself instead of leaving the choice to a srcset:
   - the drawn width is known before the fonts have loaded (lightboxWidth), so the first opening no longer fetches a
     1200 px file and then a second, smaller one once the layout is measured;
   - the pixel density is capped at 2: at the 223 px a phone draws, a 480 px file is indistinguishable from an 800 px
     one, and pinch-zoom still swaps in the full file (upgradeImage);
   - on opening, a small copy of every image of the item is fetched in parallel and the sharp copies of the neighbours
     after the current one, so a dot shows at once (small copy first, sharp copy when it arrives);
   - when nothing of the new image is at hand, the old one is dimmed and a spinner shown, but only after 200 ms. */
const LB_DPR_CAP = 2;
const lbLoads = new Map();   /* url -> Promise resolved when the file is decoded; keeps each file to a single request */
let lbToken = 0, lbStaleTimer = null;
function lbLoad(url, high) {
  if (!lbLoads.has(url)) {
    const im = new Image();
    if (high) im.fetchPriority = "high";
    const p = new Promise(res => { im.onload = () => { p.done = true; res(true); }; im.onerror = () => { p.failed = true; res(false); }; });
    p.img = im;   /* held so the request is not dropped */
    im.src = url;
    lbLoads.set(url, p);
  }
  return lbLoads.get(url);
}
function lbMarkReady(url) { if (!lbReady(url)) { const p = Promise.resolve(true); p.done = true; lbLoads.set(url, p); } }
function pageCopy(src) {
  for (const im of document.querySelectorAll("#site img")) {
    if (im.getAttribute("src") === src && im.complete && im.naturalWidth > 0) return { url: im.currentSrc || im.src, w: im.naturalWidth };
  }
  return null;
}
function lbReady(url) { const p = lbLoads.get(url); return !!(p && p.done); }
function lightboxWidth() {   /* the width fitLightbox will set; before it has run, an estimate from the viewport */
  if (lightboxFit) return lightboxFit.width;
  return Math.round(window.innerWidth <= 640 ? window.innerWidth * 0.57 : Math.min(window.innerWidth, window.innerHeight * RATIO_W_H) * 0.65);
}
function lbVariant(src, small) {   /* the file for the drawn width, or the smallest copy; the JPG when there are none */
  const m = IMG_SIZES[src];
  if (!m || !m.w.length) return fullImage(src);
  const want = lightboxWidth() * Math.min(window.devicePixelRatio || 1, LB_DPR_CAP);
  /* 2026-12 (changed): the small copy stays the 480 px file (was m.w[0]); with the 320 px variants added for page
     thumbnails, m.w[0] would make a phone fetch a 320 px preview and then the 480 px sharp copy of every image */
  const w = small ? (m.w.find(x => x >= 480) || m.w[m.w.length - 1]) : (m.w.find(x => x >= want) || m.w[m.w.length - 1]);
  return src.replace(/\.[a-z]+$/i, "") + "_w" + w + ".webp";
}
function lbSetStale(on) {
  clearTimeout(lbStaleTimer);
  const lb = document.getElementById("lightbox"), img = document.getElementById("lightboxImg"), spin = document.getElementById("lightboxSpin");
  if (!on) { lb.classList.remove("lb-stale"); return; }
  lbStaleTimer = setTimeout(() => {
    spin.style.left = (img.offsetLeft + img.offsetWidth / 2) + "px";
    spin.style.top = (img.offsetTop + img.offsetHeight / 2) + "px";
    lb.classList.add("lb-stale");
  }, 200);
}
/* Show image n of the open item and mark its dot. */
function showLightboxImage(n) {
  const src = lightboxImages[n];
  lightboxIndex = n;
  const token = ++lbToken;
  const lbImg = document.getElementById("lightboxImg"), lbSrc = document.getElementById("lightboxSrc");
  lbSrc.removeAttribute("srcset");   /* the file is chosen here (see above), not by the browser */
  lbImg.dataset.full = fullImage(src); lbImg.dataset.zoomed = "";
  document.querySelectorAll("#lightboxDots button").forEach((b, k) => b.classList.toggle("on", k === n));
  let sharp = lbVariant(src), small = lbVariant(src, true);
  lbImg.dataset.variant = sharp;   /* what the width called for, before a page copy may stand in for it */
  const pc = pageCopy(src);   /* the copy a card or gallery cell on the page has already loaded */
  if (pc) {
    if (pc.w >= lightboxWidth() * Math.min(window.devicePixelRatio || 1, LB_DPR_CAP)) sharp = pc.url; else if (!lbReady(small)) small = pc.url;
    lbMarkReady(pc.url);
  }
  let shown = "";
  const show = url => {
    if (token !== lbToken || lbImg.dataset.zoomed || shown === sharp) return;
    lbImg.onerror = () => { if (token === lbToken && lbImg.src.indexOf(".webp") > -1) lbImg.src = fullImage(src); };   /* no WebP support */
    lbImg.src = url; shown = url; lbSetStale(false);
  };
  if (lbReady(sharp)) show(sharp);
  else {
    if (lbReady(small)) show(small);
    else lbSetStale(true);
    lbLoad(sharp, true).then(ok => ok ? show(sharp) : show(fullImage(src)));
    if (small !== sharp) lbLoad(small, true).then(ok => { if (ok) show(small); });
  }
  lbSmalls.then(() => { if (token === lbToken) [n + 1, n - 1].forEach(k => { const s = lightboxImages[k]; if (s) lbLoad(lbVariant(s)); }); });   /* the neighbours, sharp, once every small copy is in */
  upgradeOnZoom();
}
let lbSmalls = Promise.resolve();   /* settles when the small copies of the open item's images are in */
/* After the layout is measured: if the measured width calls for a different file than the estimate did, show that one. */
function refreshLightboxImage() {
  const src = lightboxImages[lightboxIndex], img = document.getElementById("lightboxImg");
  if (src && !img.dataset.zoomed && img.dataset.variant !== lbVariant(src)) showLightboxImage(lightboxIndex);
}
function openLightbox(id, at) {   /* at: index of the first image shown, or "last" (2026-12: argument added) */
  const item = allItems().find(i => i.id === id);
  if (!item || !item.image) return;
  lightboxImages = itemImages(item);
  document.getElementById("lightboxDots").innerHTML = lightboxImages.length < 2 ? '' :
    lightboxImages.map((_, k) => '<button aria-label="第' + (k + 1) + '幅" onclick="event.stopPropagation();showLightboxImage(' + k + ')"></button>').join('');
  const first = at === "last" ? lightboxImages.length - 1 : Math.min(at || 0, lightboxImages.length - 1);
  let release; lbSmalls = new Promise(r => { release = r; });   /* 2026-12 (added): the neighbours' sharp copies wait for it */
  showLightboxImage(first);   /* requests the first image's own copy before anything else */
  release(Promise.all(lightboxImages.map(s => lbLoad(lbVariant(s, true)))));   /* then a small copy of every image, in parallel */
  document.getElementById("lightboxTitle").textContent = item.title || item.caption || '';
  document.getElementById("lightboxDesc").textContent = item.description || '';
  const linkEl = document.getElementById("lightboxArticleLink");
  if (item.articleLink) { linkEl.style.display = 'inline-block'; linkEl.href = articleUrl(item.articleLink); linkEl.dataset.article = item.articleLink; }
  else { linkEl.style.display = 'none'; }
  lightboxCurrent = id;
  const canStep = (lightboxIds.length > 1 && lightboxIds.includes(id)) || lightboxImages.length > 1;   /* 2026-12: or several images */
  document.getElementById("lightboxPrev").style.display = canStep ? 'block' : 'none';
  document.getElementById("lightboxNext").style.display = canStep ? 'block' : 'none';
  document.getElementById("articleModal").classList.remove("open");   /* one overlay at a time */
  document.getElementById("lightbox").classList.add("open");
  document.body.style.overflow = 'hidden';
  setHash(id);
  prepareFonts().then(fitLightbox);
  upgradeOnZoom();   /* stepping to the next item while zoomed in */
}

/* Lay out the lightbox so that image, title, text and button share one screen. The text block is
   exactly as wide as the image. The image size is the same for every item on a given screen: it is
   computed once from the longest title and description in the collection, so that flipping through
   items never changes the image size; shorter texts simply leave a little room below. */
let lightboxFit = null;   /* { key, width } cached per viewport */
function fitLightbox() {
  const lb = document.getElementById("lightbox"), img = document.getElementById("lightboxImg"), info = lb.querySelector(".lightbox-info");
  if (!lb.classList.contains("open")) return;
  const ratio = RATIO_W_H;
  const cs = getComputedStyle(lb);
  /* On iPhone the fixed lightbox grows and shrinks as Safari's toolbar collapses and returns, so its own
     height is not a stable basis: the size would change from one opening to the next. The small viewport
     height (100svh: the height with the toolbars shown) is the same every time and always fits. */
  const availH = smallViewportHeight() - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const availW = lb.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const key = availW + "x" + availH;
  if (!lightboxFit || lightboxFit.key !== key) {
    /* measure the worst case: every item's title and description rendered at the candidate width, with the article button shown */
    const title = document.getElementById("lightboxTitle"), desc = document.getElementById("lightboxDesc"), link = document.getElementById("lightboxArticleLink");
    const saved = [title.textContent, desc.textContent, link.style.display];
    const items = allItems();
    link.style.display = "inline-block";
    const gap = parseFloat(getComputedStyle(info).marginTop) || 0;
    const tallest = () => items.reduce((m, i) => { title.textContent = i.title; desc.textContent = i.description || ""; return Math.max(m, info.offsetHeight); }, 0);
    const minW = Math.round(Math.min(availW, availH * ratio) * 0.58);
    let width = Math.min(availW, Math.round((availH - gap) * ratio));
    for (let i = 0; i < 12; i++) {
      info.style.width = width + "px";
      const h = Math.min(availH - gap - tallest() - 3, window.innerWidth <= 640 ? availH : availH * 0.78);   /* 3 px: rounding safety */
      const w = Math.max(minW, Math.min(availW, Math.round(h * ratio)));
      if (w >= width - 1) break;   /* only ever shrink: text can wrap into more lines at a narrower width, never fewer */
      width = w;
    }
    title.textContent = saved[0]; desc.textContent = saved[1]; link.style.display = saved[2];
    lightboxFit = { key, width };
  }
  const width = lightboxFit.width;
  img.style.width = width + "px"; img.style.height = Math.round(width / ratio) + "px"; img.style.maxHeight = "none"; img.style.maxWidth = "none";
  info.style.width = width + "px";
  refreshLightboxImage();   /* 2026-12: replaces the sizes attribute; the lightbox now picks its file itself */
}
const RATIO_W_H = 3 / 4;   /* every standard and large image is 3:4 */
function smallViewportHeight() {
  let probe = document.getElementById("svhProbe");
  if (!probe) {
    probe = document.createElement("div"); probe.id = "svhProbe";
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none;";
    document.body.appendChild(probe);
  }
  const h = probe.getBoundingClientRect().height;
  return h > 0 ? h : window.innerHeight;   /* browsers without svh units */
}
window.addEventListener("resize", () => { fitLightbox(); });   /* the cache key decides whether a refit is needed */
/* Web fonts arrive after the first paint. The fit is measured once per viewport, after every face the lightbox
   can need (self-hosted, see tools/fonts.py) has loaded. Nothing recomputes it afterwards: no font event, no
   height-only resize. One size per screen, however many times the lightbox is opened. */
let fontsPrepared = null;
function prepareFonts() {
  if (fontsPrepared) return fontsPrepared;
  if (!document.fonts || !document.fonts.load) return (fontsPrepared = Promise.resolve());
  const sample = allItems().map(i => (i.title || '') + (i.description || '')).join('');
  let loads;
  try { loads = Promise.all([document.fonts.load('17px "Noto Serif SC"', sample), document.fonts.load('17px "EB Garamond"', sample)]); }
  catch (e) { loads = Promise.resolve(); }
  fontsPrepared = loads.catch(() => {}).then(() => document.fonts.ready).catch(() => {});
  return fontsPrepared;
}
prepareFonts();

/* Move to the previous (-1) or next (+1) image of the open item; past its first or last image, to the previous or next
   item of the current page (entered at its last or first image), wrapping round. (2026-12: image steps added) */
function stepLightbox(d) {
  const j = lightboxIndex + d, n = lightboxImages.length;
  if (j >= 0 && j < n) { showLightboxImage(j); return; }
  const i = lightboxIds.indexOf(lightboxCurrent);
  if (i < 0 || lightboxIds.length < 2) { if (n > 1) showLightboxImage((j + n) % n); return; }
  openLightbox(lightboxIds[(i + d + lightboxIds.length) % lightboxIds.length], d < 0 ? "last" : 0);
}
/* 2026-12 (added). A horizontal swipe on the lightbox steps like the arrows; not while pinch-zoomed in. */
let swipeStart = null;
document.addEventListener("touchstart", e => {
  const lb = document.getElementById("lightbox");
  swipeStart = lb && lb.classList.contains("open") && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
document.addEventListener("touchend", e => {
  if (!swipeStart || e.changedTouches.length !== 1) return;
  const dx = e.changedTouches[0].clientX - swipeStart.x, dy = e.changedTouches[0].clientY - swipeStart.y; swipeStart = null;
  if (window.visualViewport && window.visualViewport.scale > 1.05) return;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) stepLightbox(dx < 0 ? 1 : -1);
}, { passive: true });

function closeLightbox(e) {
  if (e.target === document.getElementById("lightbox") || e.target.classList.contains('lightbox-close')) {
    document.getElementById("lightbox").classList.remove("open"); document.body.style.overflow = '';
    setHash("");
  }
}

/* ---------- Article modal ---------- */
/* Articles open over whatever page the visitor is on, so closing one returns to that page (a jewellery page stays
   a jewellery page). The link keeps its /chronicles/#id href for opening in a new tab. */
function articleFromLightbox(e) {
  e.stopPropagation();
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;   /* new tab or window: follow the href */
  e.preventDefault();
  openArticle(e.currentTarget.dataset.article);
}
/* Is this item's lightbox available on the current page? */
function itemShownHere(item) {
  return currentPage === "gallery" ||
    currentPage === (item.id.startsWith("r") ? "regalia" : "treasures") ||
    (currentPage === "departures" && item.forSale) ||
    (currentPage === "cabinet" && featuredIds.includes(item.id));
}
/* "查看藏品" inside an article: open the item here when this page shows it, otherwise go to its section page. */
function itemFromArticle(e, id) {
  const item = allItems().find(i => i.id === id);
  if (!item || !itemShownHere(item) || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
  e.preventDefault();
  openLightbox(id);
}
function openArticle(id) {
  const a = collection.chronicles.find(c => c.id === id); if (!a) return;
  const container = document.getElementById("articleImgContainer");
  const half = ["side", "grid4", "grid6", "grid3left", "objects"].includes(a.imageLayout);
  const imgEl = src => picture(src, half ? SIZES.articleHalf : SIZES.articleFull, 'alt="" loading="lazy"');
  const imgs = [a.image, a.image2, a.image3, a.image4, a.image5, a.image6, a.image7, a.image8].filter(Boolean);
  if (a.imageLayout === "stack") {
    container.innerHTML = '<div class="article-img-stack">' + imgs.slice(0, 2).map(imgEl).join('') + '</div>';
  } else if (a.imageLayout === "side") {
    container.innerHTML = '<div class="article-img-side">' + imgs.slice(0, 2).map(imgEl).join('') + '</div>';
  } else if (a.imageLayout === "grid4") {
    container.innerHTML = '<div class="article-img-grid4">' + imgs.slice(0, 4).map(imgEl).join('') + '</div>';
  } else if (a.imageLayout === "grid6") {
    container.innerHTML = '<div class="article-img-grid6">' + imgs.map(imgEl).join('') + '</div>';
  } else if (a.imageLayout === "objects") {
    /* 2026-12 (added). Essays on two or more items: each item's images follow its centred heading (see below);
       only the shared opening images, if any, sit above the text. */
    container.innerHTML = (a.introImages || []).length ? objImagesEl(a.introImages, imgEl) : '';
  } else if (a.imageLayout === "grid3left") {
    container.innerHTML = '<div class="article-img-grid3left">' +
      '<div class="article-img-grid3left-main">' + imgEl(a.image) + '</div>' +
      '<div class="article-img-grid3left-stack">' + imgs.slice(1, 3).map(imgEl).join('') + '</div>' +
    '</div>';
  } else if (a.image) {
    container.innerHTML = picture(a.image, SIZES.articleFull, 'class="article-modal-img" alt=""');
  } else {
    container.innerHTML = '';
  }
  document.getElementById("articleTitle").textContent = a.title;
  document.getElementById("articleDate").textContent = "";
  document.getElementById("articleBody").innerHTML = a.imageLayout === "objects" ? withObjImages(a, imgEl) : a.excerpt;

  /* Items that point to this article (via articleLink) are listed back here. */
  const linked = allItems().filter(i => i.articleLink === id).sort((x, y) => parseYear(x.year) - parseYear(y.year));
  document.getElementById("articleItemLink").innerHTML = linked.length === 0 ? '' :
    '<div class="article-item-link">' +
      '<div class="article-item-link-label">查看藏品</div>' +
      linked.map(i => '<div class="article-item-link-name"><a href="' + itemUrl(i) + '" onclick="itemFromArticle(event,\'' + i.id + '\')">↗ ' + i.title + '</a></div>').join('') +
    '</div>';

  document.getElementById("lightbox").classList.remove("open");   /* one overlay at a time */
  document.getElementById("articleModal").classList.add("open");
  document.body.style.overflow = "hidden";
  setHash(id);
}

/* 2026-12 (added). One item's image group in a per-object essay: one image at half width, three in a row, otherwise two columns.
   Phones: a single column, except groups of four or more, which keep two columns so the text is not pushed several screens down. */
function objImagesEl(srcs, imgEl) {
  const cls = srcs.length === 1 ? " one" : srcs.length === 3 ? " three" : srcs.length >= 4 ? " many" : "";   /* many: two columns on phones too */
  return '<div class="article-obj-imgs' + cls + '">' + srcs.map(imgEl).join('') + '</div>';
}
/* Insert each item's images after its centred heading (<strong class='obj'>), in order; 合论 gets none. */
function withObjImages(a, imgEl) {
  let k = 0;
  return a.excerpt.replace(/<strong class='obj'>([^<]*)<\/strong>/g, (m, name) =>
    name === "合论" || !(a.objImages || [])[k] ? m : m + objImagesEl(a.objImages[k++], imgEl));
}

function closeArticle(e) {
  if (e.target === document.getElementById("articleModal") || e.target.classList.contains("article-modal-close")) {
    document.getElementById("articleModal").classList.remove("open"); document.body.style.overflow = "";
    setHash("");
  }
}

/* Open whatever the URL hash names, if it belongs to this page. */
function openFromHash() {
  const id = location.hash.replace("#", "");
  if (!id || id.startsWith("group-")) return;
  if (collection.chronicles.some(c => c.id === id)) { openArticle(id); return; }
  const item = allItems().find(i => i.id === id);
  if (item && itemShownHere(item)) openLightbox(id);
}

window.addEventListener("hashchange", openFromHash);
document.addEventListener("keydown", e => {
  const lb = document.getElementById("lightbox"), am = document.getElementById("articleModal");
  if (lb.classList.contains("open") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { stepLightbox(e.key === "ArrowLeft" ? -1 : 1); return; }
  if (e.key !== "Escape") return;
  if (lb.classList.contains("open")) closeLightbox({ target: lb });
  if (am.classList.contains("open")) closeArticle({ target: am });
  if (document.getElementById("curatorNoteModal").classList.contains("open")) closeCuratorNote();
});

Object.assign(window, { openLightbox, closeLightbox, stepLightbox, showLightboxImage, openArticle, closeArticle, articleFromLightbox, itemFromArticle, toggleFilter,
  openCuratorNote, closeCuratorNote });

renderChrome();
renderPage();
openFromHash();

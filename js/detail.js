/* =========================================================
   js/detail.js: dựng trang detail.html?p=<slug> từ window.PROJECTS
   Nạp sau js/projects.js.
========================================================= */
(() => {
  "use strict";

  const KEY = "portfolio-lang"; // cùng khóa với lang.js nên giữ ngôn ngữ đã chọn ở trang chủ
  let lang = "en";
  try {
    if (sessionStorage.getItem(KEY) === "vi") lang = "vi";
  } catch {}

  const UI = {
    en: { work: "Work", back: "All work", more: "More projects", email: "Email me", missing: "Project not found", missingText: "This link does not match any project." },
    vi: { work: "Dự án", back: "Tất cả dự án", more: "Dự án khác", email: "Gửi email", missing: "Không tìm thấy dự án", missingText: "Đường dẫn này không khớp với dự án nào." },
  }[lang];

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  root.lang = lang;

  const $ = (s) => document.querySelector(s);
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const list = (items, fn) => (items || []).map(fn).join("");
  const text = (p) => p[lang] || p.en;

  /* Chưa có ảnh (src rỗng) thì hiện khung xám */
  const fig = (src, alt, cls = "fig") =>
    src
      ? `<figure class="${cls}"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy"></figure>`
      : `<figure class="${cls} ph" role="img" aria-label="${esc(alt)}"></figure>`;

  /* Mỗi loại khối trong projects.js ứng với một hàm */
  const BLOCKS = {
    sub: (b) => `<h3 class="dsub">${esc(b.title)}</h3><p class="dsubtext">${esc(b.text)}</p>`,
    rows: (b) => `<div class="rows">${list(b.items, (i) => `<div><small>${esc(i.n)}</small><strong>${esc(i.k)}</strong><span>${esc(i.v)}</span></div>`)}</div>`,
    cards: (b) => `<div class="cards">${list(b.items, (i) => `<div><small>${esc(i.n)}</small><strong>${esc(i.t)}</strong></div>`)}</div>`,
    callout: (b) => `<div class="callout">${esc(b.text)}</div>`,
    flow: (b) => `<div class="flow">${list(b.items, (i) => `<span>${esc(i)}</span>`)}</div>`,
    chips: (b) => `<div class="chips">${list(b.items, (i) => `<span><small>${esc(i.k)}</small>${esc(i.v)}</span>`)}</div>`,
    metrics: (b) => `<div class="metrics">${list(b.items, (i) => `<div class="metric"><small>${esc(i.k)}</small><strong>${esc(i.v)}</strong><p>${esc(i.d)}</p></div>`)}</div>`,
    image: (b) => fig(b.src, b.alt),
    figs: (b) => `<div class="figs">${list(b.items, (i) => fig(i.src, i.alt))}</div>`,
  };

  const style = document.createElement("style");
  style.textContent = `
    .ph{background:#f5f5f5;aspect-ratio:16/10}
    .hero.ph{aspect-ratio:16/9}
    .dsub{font-size:21px;line-height:1.3;margin-bottom:8px}
    .dsubtext{color:var(--mute)}
    .rows>div{display:grid;grid-template-columns:32px 170px 1fr;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);font-size:15px}
    .rows small,.rows span{color:var(--mute)}
    @media(max-width:560px){.rows>div{grid-template-columns:32px 1fr}.rows span{grid-column:2}}
  `;
  document.head.appendChild(style);

  const projects = window.PROJECTS || [];
  const slug = new URLSearchParams(location.search).get("p");
  const project = projects.find((p) => p.slug === slug);

  /* ---------- Header và chân trang ---------- */
  $("#dtop").innerHTML = `
    <a class="dlogo" href="index.html">NGOCSANG</a>
    <button class="dlang" type="button" aria-label="${lang === "vi" ? "Switch to English" : "Chuyển sang tiếng Việt"}">
      <span class="${lang === "vi" ? "on" : ""}">VI</span>/<span class="${lang === "en" ? "on" : ""}">EN</span>
    </button>`;
  $(".dlang").addEventListener("click", () => {
    try {
      sessionStorage.setItem(KEY, lang === "vi" ? "en" : "vi");
    } catch {}
    location.reload();
  });

  /* Footer giống trang chủ */
  const F = {
    en: { live: "Open to new projects", title: "Let’s build better products together.", sub: "Websites, mobile apps and brands. Tell me what you’re making.", resume: "Resume", cv: "Download CV", mac: "Back to Mac", job: "Product and UI designer" },
    vi: { live: "Sẵn sàng nhận dự án mới", title: "Cùng nhau làm ra sản phẩm tốt hơn.", sub: "Website, ứng dụng và thương hiệu. Hãy kể mình nghe bạn đang làm gì.", resume: "Hồ sơ", cv: "Tải CV", mac: "Về giao diện Mac", job: "Nhà thiết kế sản phẩm và UI" },
  }[lang];

  const footStyle = document.createElement("style");
  footStyle.textContent = `
    .end{background:#0d0d12;color:#f3f3f6;padding-top:96px}
    .end .in{max-width:1080px;margin:0 auto;padding:0 24px}
    .end .live{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
    .end .live::before{content:"";width:6px;height:6px;border-radius:50%;background:#fff}
    .end h2{font-family:var(--f-display);font-size:clamp(32px,5vw,56px);line-height:1.15;font-weight:700;max-width:12em;margin-top:18px}
    .end p{color:#b4b4bf;margin-top:14px;max-width:30em}
    .end ul{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:72px;padding-bottom:40px;border-bottom:1px solid #1f1f27}
    .end li span{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#8b8b97}
    .end li a{display:inline-block;margin-top:6px;font-weight:600;overflow-wrap:anywhere}
    .end li a:hover{color:#2fd0ff}
    .end .foot{margin-top:72px;border-top:1px solid #1f1f27;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#8b8b97}
    .end .foot .in{display:flex;flex-wrap:wrap;gap:8px 24px;padding-top:22px;padding-bottom:calc(22px + env(safe-area-inset-bottom,0px))}
    .end .foot b{color:#fff}
    .end .foot span:last-child{margin-left:auto}
    @media(max-width:860px){.end ul{grid-template-columns:1fr;margin-top:48px}.end .foot span:last-child{margin-left:0}}
  `;
  document.head.appendChild(footStyle);

  const foot = $("#dfoot");
  foot.className = "end";
  foot.innerHTML = `
    <div class="in">
      <small class="live">${F.live}</small>
      <h2>${F.title}</h2>
      <p>${F.sub}</p>
      <ul>
        <li><span>Email</span><a href="mailto:nguyenngocsang1682@gmail.com">nguyenngocsang1682@gmail.com</a></li>
        <li><span>${F.resume}</span><a href="https://drive.google.com/uc?export=download&id=1nyhRXXZiA-aZ3_29m67C_rXJYvu-MzBI" target="_blank" rel="noopener">${F.cv}</a></li>
        <li><span>Portfolio</span><a href="DIA_CHI_TRANG_MAC">${F.mac}</a></li>
      </ul>
    </div>
    <div class="foot">
      <div class="in"><b>Ngoc Sang</b><span>${F.job}</span><span>© 2026</span></div>
    </div>`;

  /* ---------- Nội dung ---------- */
  const main = $("#detail");

  if (!project) {
    main.innerHTML = `
      <div class="wrap nodetail">
        <h1>${UI.missing}</h1>
        <p>${UI.missingText}</p>
        <a class="nodetail__btn" href="index.html#work">${UI.back}</a>
      </div>`;
    return;
  }

  const d = text(project);
  document.title = `${d.name} | Ngoc Sang`;

  const others = projects.filter((p) => p !== project);

  main.innerHTML = `
    <div class="wrap">
      <nav class="crumb" aria-label="Breadcrumb"><a href="index.html#work">${UI.work}</a> / ${esc(d.tag)}</nav>
      <p class="eyebrow">${esc(d.eyebrow)}</p>
      <h1 class="dtitle">${esc(d.title)}</h1>
      <p class="dlead">${esc(d.lead)}</p>
      <p class="ddesc">${esc(d.desc)}</p>
      <dl class="meta">${list(d.meta, (m) => `<div><dt>${esc(m.k)}</dt><dd>${esc(m.v)}</dd></div>`)}</dl>
      ${fig(project.hero, d.title, "hero")}

      ${list(d.sections, (s, i) => `
        <section class="sec">
          <div class="sec-label"><b>${String(i + 1).padStart(2, "0")}</b><span>${esc(s.label)}</span></div>
          <div class="sec-body">
            <h2 class="rv">${esc(s.title)}</h2>
            <p class="rv">${esc(s.text)}</p>
            ${list(s.blocks, (b) => (BLOCKS[b.type] ? `<div class="rv">${BLOCKS[b.type](b)}</div>` : ""))}
          </div>
        </section>`)}

      <section class="more">
        <h2>${UI.more}</h2>
        <div class="more-grid">
          ${list(others, (p) => {
            const o = text(p);
            const img = p.hero ? `<img src="${esc(p.hero)}" alt="" loading="lazy">` : "";
            return `<a href="detail.html?p=${encodeURIComponent(p.slug)}"><span class="th">${img}</span><b>${esc(o.name)}</b><small>${esc(o.tag)}</small></a>`;
          })}
        </div>
      </section>
    </div>`;

  /* Ảnh lỗi thì bỏ cả khối, không để ô trống */
  main.querySelectorAll("img").forEach((img) =>
    img.addEventListener("error", () => {
      const box = img.closest("figure");
      if (box) box.classList.add("ph"); // đường dẫn sai cũng hiện khung xám
      img.remove();
    }),
  );

  /* ---------- Thanh "về danh sách" ---------- */
  const back = document.createElement("div");
  back.className = "dback";
  back.innerHTML = `<a class="dback__btn" href="index.html#work">${UI.back}</a><span class="dback__title">${esc(d.name)}</span>`;
  back.inert = true; // đang ẩn thì không cho Tab vào
  document.body.appendChild(back);

  /* ---------- Hiện dần khi cuộn ---------- */
  if (!reduce && "IntersectionObserver" in window) {
    root.classList.add("js");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    main.querySelectorAll(".rv").forEach((el) => io.observe(el));
  }

  /* ---------- Cuộn: viền header, thanh dính, nhãn mờ dần ---------- */
  const header = $("#dtop");
  const sections = [...main.querySelectorAll(".sec")];
  let queued = false;

  const paint = () => {
    queued = false;
    const y = scrollY;
    header.classList.toggle("is-scrolled", y > 8);
    const on = y > 420;
    back.classList.toggle("is-on", on);
    back.inert = !on;

    for (const s of sections) {
      const label = s.firstElementChild;
      // còn bao nhiêu px thì phần này trôi qua khỏi nhãn đang dính
      const left = s.getBoundingClientRect().bottom - label.offsetHeight - 96;
      const f = reduce ? 1 : Math.min(1, Math.max(0, left / 160));
      label.style.setProperty("--lf", f.toFixed(2));
    }
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  paint();
})();
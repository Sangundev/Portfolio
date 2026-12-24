/* =========================================================
   js/main.js: tương tác cho index.html

   Cấu trúc:
   0. Tiện ích + bộ điều phối chung (MỘT listener cuộn, MỘT rAF mỗi khung hình)
   1. Thước chuyển section kiểu iPhone bên phải (tên các phần của trang)
   2. Thanh trên, tiêu đề hero, timeline Experience
   3. Tô mục menu theo phần đang xem
   4. Hero: ô ảnh chạy theo chuột
   5. Decisions: mở một câu thì các câu khác đóng
   6. Selected work: thẻ xếp chồng
   7. Additional work: nhãn "View Work" đi theo con trỏ
   8. Practice: đỉnh và đáy cong dẹt dần + mục lục
   9. Khởi động

   Quy tắc: chỉ ĐO layout trong measurers (lúc tải, đổi cỡ, trang đổi chiều cao);
   lúc cuộn chỉ TÍNH và GHI style, không đọc layout.
========================================================= */
(() => {
  "use strict";

  /* ---------- 0. Tiện ích + bộ điều phối ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const painters = []; // (y) => void: chạy mỗi khung hình khi cuộn
  const measurers = []; // () => void: chạy khi tải xong, đổi cỡ, trang đổi chiều cao
  let queued = false;

  const paintAll = () => {
    queued = false;
    const y = scrollY;
    for (const p of painters) p(y);
  };
  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(paintAll);
    }
  };
  const measureAll = () => {
    for (const m of measurers) m();
    schedule();
  };

  /* Bỏ qua resize do thanh địa chỉ iOS co giãn: chỉ chạy khi rộng đổi, hoặc cao đổi hơn 120px */
  const onResize = (fn) => {
    let w = innerWidth,
      h = innerHeight;
    return () => {
      if (innerWidth === w && Math.abs(innerHeight - h) < 120) return;
      w = innerWidth;
      h = innerHeight;
      fn();
    };
  };

  /* Mục nào đang nằm giữa màn hình thì gắn aria-current cho link tương ứng */
  const spy = (links, rootMargin) => {
    const targets = links
      .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
      .filter(Boolean);
    if (!("IntersectionObserver" in window) || !targets.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          for (const a of links) {
            if (a.getAttribute("href") === "#" + e.target.id)
              a.setAttribute("aria-current", "true");
            else a.removeAttribute("aria-current");
          }
        }
      },
      { rootMargin },
    );
    targets.forEach((t) => io.observe(t));
  };

  /* ---------- 1. Thước chuyển section kiểu iPhone ----------
     Mỗi section là một mốc có tên trên thước. Thước trượt qua vạch vàng cố định ở giữa,
     tên và vạch gần giữa phóng ra mượt, vị trí đuổi theo cuộn có quán tính.
     Trả về hàm (y, on): y = vị trí cuộn, on = có hiện thước hay không */
  const DIAL_SECTIONS = [
    // [selector, tên hiện trên thước]: sửa tên hoặc thêm bớt section ở đây
    [".hero", "Home"],
    ["#journey", "Experience"],
    ["#work", "Work"],
    ["#more", "More work"],
    ["#practice", "Practice"],
    ["#about", "About"],
    ["#decisions", "Decisions"],
    ["#contact", "Contact"],
  ];
  const DSTEP = 0.2; // khoảng giữa hai vạch nhỏ (tính theo khoảng giữa hai section)
  const DPX = 56; // số px giữa hai section liền nhau: lớn hơn thì thước thưa hơn
  const DSMOOTH = 0.38; // thời gian làm mượt (giây): lớn hơn thì thước trôi chậm và êm hơn
  const DREACH = 1; // vạch và tên cách giữa thước trong khoảng này (tính theo khoảng giữa hai section) sẽ phóng ra
  const DREF = 0.35; // section được coi là "đang xem" khi đỉnh của nó lên tới 35% chiều cao màn hình

  function createDial(rail) {
    const items = DIAL_SECTIONS.map(([sel, name]) => ({
      el: $(sel),
      name,
    })).filter((it) => it.el);
    const N = items.length;
    if (N < 2) return null;

    const PAD = 4; // dư ra hai đầu để lấp đầy khung
    const u0 = -PAD; // u: vị trí tính theo số section (0 = section đầu, N-1 = section cuối)
    const u1 = N - 1 + PAD;
    const vals = [];
    const base = []; // độ đậm gốc của từng vạch
    let html = "";
    const sm = (x) => x * x * (3 - 2 * x); // smoothstep: 0 → 1 chuyển trơn tru

    for (let i = 0; ; i++) {
      const u = Math.round((u0 + i * DSTEP) * 10) / 10;
      if (u > u1 + 1e-6) break;
      const whole = Math.abs(u - Math.round(u)) < 1e-6;
      const inside = u >= -1e-6 && u <= N - 1 + 1e-6;
      const y = ((u - u0) * DPX).toFixed(1);
      vals.push(u);
      base.push(!inside ? 0.22 : whole ? 0.85 : 0.45);
      html += `<i class="${((whole ? "mj" : "") + (inside ? "" : " x")).trim()}" style="top:${y}px"></i>`;
      if (whole && inside) {
        html += `<em data-i="${i}" data-n="${Math.round(u)}" style="top:${y}px"></em>`;
      }
    }

    const strip = document.createElement("div");
    strip.className = "rail-strip";
    strip.innerHTML = html;
    const ticks = $$("i", strip);
    const labels = {};
    $$("em", strip).forEach((e) => {
      labels[e.dataset.i] = e;
      e.textContent = items[+e.dataset.n].name; // gán bằng textContent: tên không bị hiểu thành HTML
    });

    rail.replaceChildren(strip);

    let cur = 0, // vị trí đang hiển thị (tính theo số section, trượt mượt)
      tgt = 0, // vị trí đích theo cuộn
      vel = 0, // vận tốc hiện tại của thước (để chuyển động liền mạch khi đích đổi)
      tPrev = 0,
      H = 0,
      raf = 0,
      lastA = 0,
      lastB = -1,
      sy = []; // vị trí cuộn mà tại đó từng section nằm đúng giữa thước

    /* Phóng to vạch và fade-in tên section khi lại gần giữa thước; chỉ đụng vài chục phần tử mỗi khung hình */
    const magnify = () => {
      const a = Math.max(0, Math.floor((cur - DREACH - u0) / DSTEP) - 1);
      const b = Math.min(
        ticks.length - 1,
        Math.ceil((cur + DREACH - u0) / DSTEP) + 1,
      );
      const from = Math.min(a, lastA);
      const to = Math.max(b, lastB);
      for (let i = from; i <= to; i++) {
        const el = ticks[i];
        if (!el) continue;
        const dist = Math.abs(vals[i] - cur);
        const k = sm(1 - Math.min(1, dist / DREACH)); // 1 ở giữa thước, 0 ở rìa vùng
        const on = k > 0.001;
        el.style.transform = on ? `scaleX(${(1 + k * 1.1).toFixed(3)})` : "";
        el.style.opacity = on ? (base[i] + (1 - base[i]) * k).toFixed(3) : "";
        const lb = labels[i];
        if (lb) {
          const hit = dist < 0.12; // tới đúng section thì vạch và tên sáng vàng
          el.classList.toggle("hit", hit);
          lb.classList.toggle("hit", hit);
          lb.style.transform = on ? `scale(${(1 + k * 0.3).toFixed(3)})` : "";
          lb.style.opacity = on ? (k * 0.9).toFixed(3) : "0"; // ẩn hoàn toàn khi ra ngoài vùng
        }
      }
      lastA = a;
      lastB = b;
    };

    const paint = () => {
      strip.style.transform = `translate3d(0,${(H / 2 - (cur - u0) * DPX).toFixed(2)}px,0)`;
      magnify();
    };

    /* Làm mượt kiểu lò xo tới hạn: vận tốc liên tục nên không giật khi đích đổi, tốc độ không phụ thuộc màn hình 60 hay 144Hz */
    const step = (now) => {
      raf = 0;
      const dt = clamp((now - (tPrev || now - 16.7)) / 1000, 0.001, 0.05);
      tPrev = now;
      const omega = 2 / DSMOOTH;
      const x = omega * dt;
      const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const before = cur;
      const change = cur - tgt;
      const temp = (vel + omega * change) * dt;
      vel = (vel - omega * temp) * e;
      cur = tgt + (change + temp) * e;
      if (tgt - before > 0 === cur > tgt) {
        // lỡ vọt quá đích thì dừng ngay ở đích
        cur = tgt;
        vel = 0;
      }
      if (Math.abs(tgt - cur) < 0.0005 && Math.abs(vel) < 0.002) {
        cur = tgt;
        vel = 0;
        tPrev = 0;
        paint();
        return;
      }
      paint();
      raf = requestAnimationFrame(step);
    };

    /* Vị trí cuộn y → vị trí liên tục trên thước (0 … N-1), nội suy giữa hai section liền nhau */
    const at = (y) => {
      if (y <= sy[0]) return 0;
      for (let i = 0; i < N - 1; i++) {
        if (y < sy[i + 1]) {
          const span = sy[i + 1] - sy[i];
          return i + (span > 0 ? (y - sy[i]) / span : 0);
        }
      }
      return N - 1;
    };

    /* Vùng nền tối: bật .lt để thước dùng chữ trắng; vùng sáng tắt .lt để dùng màu mực */
    const darkEls = [".dark", ".stack", ".end"]
      .map((s) => $(s))
      .filter(Boolean);
    let darkRanges = [];

    measurers.push(() => {
      H = rail.clientHeight;
      const max = Math.max(0, root.scrollHeight - innerHeight);
      let prev = 0;
      sy = items.map(({ el }, i) => {
        const top = el.getBoundingClientRect().top + scrollY;
        prev =
          i === 0 ? 0 : Math.max(prev, clamp(top - innerHeight * DREF, 0, max));
        return prev;
      });
      darkRanges = darkEls.map((el) => {
        const top = el.getBoundingClientRect().top + scrollY;
        return [top, top + el.offsetHeight]; // đo lại mỗi khi trang đổi chiều cao
      });
      paint();
    });

    return (y, on) => {
      rail.classList.toggle("on", on);
      const isDark = darkRanges.some(
        ([a, b]) => y + innerHeight * 0.5 > a && y < b,
      ); // giữa màn hình đang ở vùng tối
      rail.classList.toggle("lt", isDark);
      tgt = at(y);
      if (reduce) {
        cur = tgt;
        vel = 0;
        paint();
      } else if (!raf) raf = requestAnimationFrame(step);
    };
  }

  /* Thanh tiến trình cuộn: <i> trong .rail chạy từ trên xuống dưới */
  function createBar(rail) {
    const thumb = $("i", rail);
    const darkEls = [".dark", ".stack", ".end"].map((s) => $(s)).filter(Boolean);
    let max = 1,
      darkRanges = [];

    measurers.push(() => {
      max = Math.max(1, root.scrollHeight - innerHeight);
      darkRanges = darkEls.map((el) => {
        const top = el.getBoundingClientRect().top + scrollY;
        return [top, top + el.offsetHeight];
      });
    });

    return (y, on) => {
      const p = clamp(y / max, 0, 1);
      thumb.style.top = (p * 100).toFixed(2) + "%";
      thumb.style.transform = `translateY(${(-p * 100).toFixed(2)}%)`;
      rail.classList.toggle("on", on);
      rail.classList.toggle(
        "lt",
        darkRanges.some(([a, b]) => y + innerHeight * 0.5 > a && y < b),
      );
    };
  }

  /* ---------- 2. Thanh trên, tiêu đề hero, timeline ---------- */
  const hero = $(".hero");

  function initChrome() {
    const bar = $(".bar");
    const tl = $(".tl");
    const tlItems = tl ? $$("li", tl) : [];
    const rail = $(".rail");
    const dial = rail ? createBar(rail) : null;
    let heroH = 1,
      tlTop = 0,
      lastP = -1,
      lastJ = -1;

    measurers.push(() => {
      if (hero) heroH = hero.offsetHeight || 1;
      if (tl) tlTop = tl.getBoundingClientRect().top + scrollY;
    });

    painters.push((y) => {
      if (bar) bar.classList.toggle("scrolled", y > 8);

      if (hero && !reduce) {
        const p = clamp(y / heroH, 0, 1);
        if (p !== lastP) {
          lastP = p;
          hero.style.setProperty("--p", p.toFixed(3));
        }
      }

      if (tl) {
        // đường kẻ timeline chạy dần; mốc nào đường kẻ đã chạm tới thì chấm sáng lên
        const j = reduce
          ? 1
          : clamp((y + innerHeight * 0.8 - tlTop) / (innerHeight * 0.6), 0, 1);
        if (j !== lastJ) {
          lastJ = j;
          tl.style.setProperty("--j", j.toFixed(3));
          tlItems.forEach((li, i) =>
            li.classList.toggle(
              "on",
              i === 0 ? j > 0 : j >= i / tlItems.length,
            ),
          );
        }
      }

      if (dial) dial(y, y > 8);
    });
  }

  /* ---------- 3. Tô mục menu theo phần đang xem ---------- */
  function initMenuSpy() {
    spy($$('.bar nav a[href^="#"]'), "-45% 0px -50% 0px");
  }

  /* ---------- 4. Hero: ô ảnh chạy theo chuột (lò xo) ---------- */
  function initTrail() {
    const trail = $(".trail");
    if (
      !hero ||
      !trail ||
      reduce ||
      !matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;

    document.body.appendChild(trail);

    const SVG_COUNT = 9; // đổi theo số ảnh .svg bạn có
    const WEBP_COUNT = 0; // đổi theo số ảnh .webp bạn có
    const list = (count, ext) =>
      Array.from(
        { length: count },
        (_, i) => `assets/system/Hover/src_${i + 1}.${ext}`,
      );
    const SRC = [...list(WEBP_COUNT, "webp"), ...list(SVG_COUNT, "svg")];
    const GAP = 115; // chuột đi quá bấy nhiêu px thì ra ô mới
    const HOLD = 500; // sau bấy nhiêu ms thì ô bắt đầu thu lại
    const MAX = 12; // số ô tối đa cùng lúc
    const IN = { k: 83, c: 18.2 }; // lò xo lúc bung ra
    const OUT = { k: 320, c: 30 }; // lò xo lúc thu lại

    [...SRC].forEach((src) => {
      const im = new Image();
      im.onerror = () => SRC.splice(SRC.indexOf(src), 1); // thiếu file thì bỏ qua
      im.src = src;
    });

    let size = 165;
    measurers.push(() => {
      size = Math.round(clamp(hero.clientWidth * 0.086, 120, 180)); // cỡ ô
    });

    const items = [];
    let n = 0,
      raf = 0,
      prev = 0,
      last = null;

    const drop = (it) => {
      items.splice(items.indexOf(it), 1);
      it.el.remove();
    };

    const tick = (now) => {
      raf = 0;
      const dt = prev ? clamp((now - prev) / 1000, 0, 0.05) : 0;
      prev = now;
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;

      for (const it of [...items]) {
        const age = now - it.born;
        const out = age >= HOLD;
        const sp = out ? OUT : IN;
        const to = out ? 0 : 1;
        for (let i = 0; i < steps; i++) {
          it.v += (-sp.k * (it.s - to) - sp.c * it.v) * h;
          it.s += it.v * h;
        }
        it.img.style.transform = `scale(${Math.max(0, it.s).toFixed(4)})`;
        if (
          (age > 1000 && Math.abs(it.s) < 0.001 && Math.abs(it.v) < 0.01) ||
          age >= 1500
        )
          drop(it);
      }

      if (items.length) raf = requestAnimationFrame(tick);
      else prev = 0;
    };

    const spawn = (x, y) => {
      const el = document.createElement("div");
      const img = document.createElement("i");
      el.className = "pop";
      el.style.width = el.style.height = size + "px";
      el.style.transform = `translate3d(${x - size / 2}px,${y - size / 2}px,0)`;
      img.style.background = `url("${SRC[n++ % SRC.length]}") center/cover`;
      el.appendChild(img);
      trail.appendChild(el); // ô mới nằm trên ô cũ
      items.push({ el, img, born: performance.now(), s: 0, v: 0 });
      if (items.length > MAX) drop(items[0]);
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      const x = e.clientX,
        y = e.clientY;
      if (last && Math.hypot(x - last.x, y - last.y) <= GAP) return;
      last = { x, y };
      spawn(x, y);
    };
    const onLeave = () => {
      last = null;
    };

    [hero, ...$$("[data-trail]")].forEach((z) => {
      z.addEventListener("pointermove", onMove, { passive: true });
      z.addEventListener("pointerleave", onLeave);
    });
    addEventListener("blur", onLeave);
  }

  /* ---------- 5. Decisions: chỉ giữ một câu mở, mở và đóng mượt kiểu iOS ----------
     Chiều cao chạy bằng Web Animations với đường cong sheet của iOS; <details> chỉ thật sự đóng sau khi animation xong */
  function initAccordion() {
    const EASE = "cubic-bezier(.32,.72,0,1)"; // đường cong spring của iOS
    const DUR = reduce ? 0 : 480; // ms

    const items = $$("details").map((d) => {
      const sum = $("summary", d);
      const p = $("p", d);
      const it = { d, closing: false, a: null, pa: null };
      d.classList.toggle("is-open", d.open); // .is-open điều khiển dấu +/× trong CSS

      it.go = (open) => {
        const from = d.offsetHeight; // chiều cao lúc này (kể cả đang giữa chừng animation)
        it.a?.cancel();
        it.pa?.cancel();
        it.closing = !open;
        d.classList.toggle("is-open", open);
        d.open = true; // luôn để mở trong lúc chạy, đóng thật sự khi xong
        d.style.overflow = "hidden";
        const to = open ? d.offsetHeight : sum.offsetHeight;

        if (!DUR || from === to) {
          d.open = open;
          d.style.overflow = "";
          it.closing = false;
          return;
        }

        const a = d.animate(
          { height: [from + "px", to + "px"] },
          { duration: DUR, easing: EASE },
        );
        it.a = a;
        if (p)
          it.pa = p.animate(
            { opacity: open ? [0, 1] : [1, 0] },
            {
              duration: open ? DUR * 0.9 : DUR * 0.45,
              delay: open ? DUR * 0.1 : 0,
              easing: "ease-out",
              fill: "both",
            },
          );
        a.onfinish = () => {
          if (it.a !== a) return;
          it.pa?.cancel();
          d.open = open;
          d.style.overflow = "";
          it.closing = false;
          it.a = it.pa = null;
        };
      };

      sum.addEventListener("click", (e) => {
        e.preventDefault(); // tự điều khiển mở/đóng thay vì để trình duyệt nhảy ngay
        const open = !(d.open && !it.closing);
        it.go(open);
        if (open)
          for (const o of items)
            if (o !== it && o.d.open && !o.closing) o.go(false);
      });
      return it;
    });
  }


  /* ---------- 6. Selected work: thẻ xếp chồng ----------
     Thẻ i bị thẻ i+1 đè dần thì k đi từ 0 đến 1 (thu nhỏ + nhạt dần) */
  function initStack() {
    const stack = $(".stack");
    const cards = stack ? $$(".card", stack) : [];
    if (!cards.length) return;

    // thứ tự theo thẻ: Website, Mobile, Branding
    const LINKS = [
      "https://sangundev.github.io/Showcase/detail.html?p=website-details-1",
      "https://sangundev.github.io/Showcase/detail.html?p=app-1",
      "https://sangundev.github.io/Showcase/home/other",
    ];

    cards.forEach((c, i) => {
      c.style.cursor = "pointer";
      c.addEventListener("click", (e) => {
        if (e.target.closest("a")) return; // thẻ <a> tự mở, tránh mở 2 tab
        window.open(LINKS[i], "_blank", "noopener");
      });
    });

    const desk = matchMedia("(min-width: 861px)");
    const FADE = 1; // thẻ bị đè nhạt tối đa
    const F0 = 0.06; // bắt đầu thu nhỏ
    const F1 = 0.85; // biến mất hẳn
    const SHRINK = 0.06; // mức thu nhỏ tối đa
    let sTop = 0,
      sH = 1,
      sGap = 0;
    const lastK = [];

    measurers.push(() => {
      sTop = stack.getBoundingClientRect().top + scrollY;
      sH = cards[0].offsetHeight || 1;
      sGap = cards[1]
        ? parseFloat(getComputedStyle(cards[1]).marginTop) || 0
        : 0;
    });

    painters.push((y) => {
      const last = cards.length - 1;
      cards.forEach((c, i) => {
        let k = 0;
        if (!reduce && desk.matches && i < last) {
          const nextTop = sTop + (i + 1) * (sH + sGap) - y;
          const rise = (innerHeight - nextTop) / innerHeight;
          k = clamp((rise - F0) / (F1 - F0), 0, 1);
        }
        k = Math.round(k * 500) / 500;
        if (k === lastK[i]) return;
        lastK[i] = k;
        c.style.transform = k ? `scale(${(1 - k * SHRINK).toFixed(4)})` : "";
        c.style.opacity = k ? (1 - k * FADE).toFixed(3) : "";
        c.style.visibility = k === 1 ? "hidden" : ""; // mờ hẳn rồi thì khỏi vẽ
      });
    });
  }
  /* ---------- 7. Additional work: nhãn "View Work" đi theo con trỏ ---------- */
  function initPills() {
    if (reduce || !matchMedia("(hover: hover)").matches) return;
    $$(".t .th, .card .shot").forEach((th) => {
      const pill = $(".pill", th);
      if (!pill) return;
      let cx = 0,
        cy = 0,
        queuedPill = false;
      const paint = () => {
        queuedPill = false;
        const r = th.getBoundingClientRect(); // chỉ đọc vị trí một lần mỗi khung hình
        pill.style.transform = `translate3d(${(cx - r.left).toFixed(1)}px,${(cy - r.top).toFixed(1)}px,0) translate(-50%,-50%)`;
      };
      th.addEventListener("pointermove", (e) => {
        cx = e.clientX;
        cy = e.clientY;
        if (!queuedPill) {
          queuedPill = true;
          requestAnimationFrame(paint);
        }
      });
    });
  }

  /* ---------- 8. Practice: đỉnh và đáy cong dẹt dần thành đường thẳng khi cuộn tới ---------- */
  function initDark() {
    const dark = $(".dark");
    if (!dark) return;

    const mk = (cls) => {
      const el = document.createElement("div");
      el.className = cls;
      el.setAttribute("aria-hidden", "true");
      dark.appendChild(el);
      return el;
    };
    const arcTop = mk("arc"); // đỉnh cong
    const arcBot = mk("arc-b"); // đáy cong
    let dTop = 0,
      dBot = 0,
      lastT = -1,
      lastB = -1;

    /* pos: vị trí một mép của phần tối so với đỉnh màn hình */
    const flat = (pos) => {
      if (reduce) return 1;
      const from = innerHeight * 0.95; // còn sát đáy màn hình: cong hết cỡ
      const to = innerHeight * 0.2; // lên gần đỉnh: thẳng hẳn
      return Math.round(clamp((pos - to) / (from - to), 0, 1) * 500) / 500;
    };

    measurers.push(() => {
      dTop = dark.getBoundingClientRect().top + scrollY;
      dBot = dTop + dark.offsetHeight;
    });

    painters.push((y) => {
      const t = flat(dTop - y);
      const b = flat(dBot - y);
      if (t !== lastT) {
        lastT = t;
        arcTop.style.transform = `scaleY(${t})`;
      }
      if (b !== lastB) {
        lastB = b;
        arcBot.style.transform = `scaleY(${b})`;
      }
    });

    spy($$(".pr-nav a"), "-40% 0px -50% 0px"); // mục lục bên trái sáng theo thẻ đang xem
  }

  /* ---------- 8a. Nút lên đầu trang ---------- */
  function initTop() {
    const btn = $(".top");
    if (!btn) return;
    let shown = false;
    painters.push((y) => {
      const on = y > innerHeight * 0.6; // qua khoảng 60% màn hình đầu thì hiện
      if (on === shown) return;
      shown = on;
      btn.classList.toggle("on", on);
    });
    btn.addEventListener("click", () => {
      scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }

  /* ---------- 8b. Hiện dần khi cuộn tới ----------
     Chữ: trượt lên + rõ nét dần ("up"). Ảnh, thẻ, câu hỏi: phóng nhẹ từ 95% ("pop").
     Phần tử cùng vào màn hình một lúc được so le 80ms. Hiện xong thì gỡ data-r để trả lại hover và nhấn như cũ */
  function initReveal() {
    if (reduce || !("IntersectionObserver" in window)) return;

    const TEXT = [
      ".journey > small",
      ".journey h2",
      ".journey .sub",
      ".tl li",
      ".work .w > *",
      ".card .info",
      ".card dl",
      ".add-head > *",
      ".two > small",
      ".two > div > h2",
      ".two > div > p",
      ".pr-sub",
      ".pr-nav",
      ".dec-sub",
      ".mq",
      ".end .w > small",
      ".end .w > h2",
      ".end .w > p",
      ".reach li",
      ".foot-in",
    ];
    const MEDIA = [".card .shot", ".add-grid .t", ".pc", ".faq details"];
    const mark = (list, kind) =>
      list.forEach((s) =>
        $$(s).forEach((el) => {
          if (!el.dataset.r) el.dataset.r = kind; // phần tử trùng selector chỉ gắn một lần
        }),
      );
    mark(TEXT, "up");
    mark(MEDIA, "pop");

    const left = new Set($$("[data-r]"));

    const finish = (el) => {
      left.delete(el);
      io.unobserve(el);
      el.removeAttribute("data-r");
      el.classList.remove("in");
      el.style.removeProperty("--d");
    };

    const io = new IntersectionObserver(
      (entries) => {
        let n = 0;
        entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top ||
              a.boundingClientRect.left - b.boundingClientRect.left,
          )
          .forEach((e) => {
            const el = e.target;
            const delay = Math.min(n++, 5) * 80;
            el.style.setProperty("--d", delay + "ms");
            el.classList.add("in");
            io.unobserve(el);
            setTimeout(() => finish(el), delay + 1100);
          });
        // phần tử đã nằm hẳn phía trên màn hình (tải lại giữa trang): hiện luôn, không animate
        for (const e of entries)
          if (!e.isIntersecting && e.boundingClientRect.bottom <= 0)
            finish(e.target);
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    left.forEach((el) => io.observe(el));

    /* Nhảy nhanh qua một đoạn (bấm menu): IntersectionObserver có thể bỏ sót phần tử vừa lướt qua,
       nên khi ngừng cuộn 150ms thì quét một lần để mở nốt những phần tử đã nằm phía trên */
    let t = 0;
    const sweep = () => {
      for (const el of [...left])
        if (el.getBoundingClientRect().bottom < 0) finish(el);
    };
    addEventListener(
      "scroll",
      () => {
        clearTimeout(t);
        t = setTimeout(sweep, 150);
      },
      { passive: true },
    );
  }

  /* ---------- 8c. Tiêu đề section: lướt qua thì nhảy lên và mờ dần ----------
     p đi từ 0 (tiêu đề còn dưới thanh trên) đến 1 (đã trượt hẳn lên); dùng smoothstep nên khởi đầu và kết thúc êm */
  function initHeadings() {
    if (reduce) return;
    const JUMP = 56; // px: tiêu đề nhảy lên thêm tối đa bấy nhiêu
    const pageTop = (el) => {
      let t = 0; // offsetTop không bị ảnh hưởng bởi transform nên đo lại lúc nào cũng đúng
      for (let n = el; n; n = n.offsetParent) t += n.offsetTop;
      return t;
    };
    const heads = $$(
      ".journey h2, .work .w h2, .add-head h2, .dark h2, #about h2, #decisions h2, .end h2",
    ).map((el) => {
      el.style.willChange = "transform, opacity";
      return { el, top: 0, h: 1, last: -1 };
    });
    if (!heads.length) return;

    measurers.push(() => {
      for (const o of heads) {
        o.top = pageTop(o.el);
        o.h = o.el.offsetHeight || 1;
      }
    });

    painters.push((y) => {
      for (const o of heads) {
        let p = clamp((y + 80 - o.top) / (o.h + 60), 0, 1);
        p = Math.round(p * p * (3 - 2 * p) * 200) / 200;
        if (p === o.last) continue;
        o.last = p;
        o.el.style.transform = p
          ? `translate3d(0,${(-p * JUMP).toFixed(1)}px,0)`
          : "";
        o.el.style.opacity = p ? (1 - p * 0.9).toFixed(3) : "";
      }
    });
  }

  /* ---------- 8d. Header đổi trắng/đen theo vùng phía sau ----------
     Điểm đo nằm giữa thanh header (y + 28). Thẻ Selected work dính cách đỉnh 72px nên chỉ thẻ cuối, lúc trượt qua header, mới đè lên header */
  function initBarTone() {
    const bar = $(".bar");
    if (!bar) return;
    const stack = $(".stack");
    const lastCard = stack ? stack.lastElementChild : null;
    let ranges = [],
      last = null;

    measurers.push(() => {
      ranges = [];
      for (const s of [".dark", ".end"]) {
        const el = $(s);
        if (el) {
          const t = el.getBoundingClientRect().top + scrollY;
          ranges.push([t, t + el.offsetHeight]);
        }
      }
      if (stack && lastCard) {
        const t = stack.getBoundingClientRect().top + scrollY;
        const b = t + stack.offsetHeight;
        const desk = matchMedia("(min-width: 861px)").matches;
        ranges.push(desk ? [b - lastCard.offsetHeight, b] : [t, b]); // mobile: thẻ cuộn bình thường nên cả cụm là vùng tối
      }
    });

    painters.push((y) => {
      const p = y + 28;
      const dark = ranges.some(([a, b]) => p > a && p < b);
      if (dark === last) return;
      last = dark;
      bar.classList.toggle("lt", dark);
    });
  }

  /* ---------- 8e. Menu bảng trượt bên phải ---------- */
  function initMenu() {
    const menu = $(".menu");
    const bg = $(".menu-bg");
    const openBtn = $(".menu-btn");
    const closeBtn = $(".menu-x");
    if (!menu || !openBtn || !closeBtn) return;
    let from = null;

    const set = (on) => {
      menu.classList.toggle("on", on);
      if (bg) bg.classList.toggle("on", on);
      menu.setAttribute("aria-hidden", on ? "false" : "true");
      openBtn.setAttribute("aria-expanded", on ? "true" : "false");
      root.classList.toggle("menu-open", on);
      if (on) {
        from = document.activeElement;
        closeBtn.focus({ preventScroll: true });
      } else if (from) {
        from.focus({ preventScroll: true });
      }
    };

    openBtn.addEventListener("click", () => set(true));
    closeBtn.addEventListener("click", () => set(false));
    if (bg) bg.addEventListener("click", () => set(false)); // bấm vùng tối bên trái thì đóng
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) set(false); // bấm một mục thì đóng menu, trang tự cuộn tới đó
    });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("on")) set(false);
    });
  }
  /* ---------- 8f. Practice: nền liquid gradient xanh lá (WebGL2) ---------- */
  function initGlow() {
    const dark = $(".dark");
    if (!dark) return;

    const cv = document.createElement("canvas");
    cv.className = "glow";
    cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl2", { antialias: false });
    if (!gl) return;

    const VS = `#version 300 es
      in vec2 a;
      void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

    const FS = `#version 300 es
      precision highp float;
      precision highp int;
      uniform vec2 uR;
      uniform float uT;
      out vec4 outColor;

      const float SEED = 651.0;
      const float TAU = 6.28318530;

      uvec3 hash3(uvec3 v) {
        v = v * 1664525u + 1013904223u;
        v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
        v ^= v >> 16u;
        v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
        return v;
      }
      vec3 seedRandom(float s) {
        uvec3 v = uvec3(floatBitsToUint(s), floatBitsToUint(s * 1.5 + 7.31), floatBitsToUint(s * 2.7 + 13.37));
        return vec3(hash3(v)) / float(0xFFFFFFFFu);
      }

      vec3 toOklab(vec3 c) {
        vec3 l = vec3(
          dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
          dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
          dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
        l = pow(max(l, 0.0), vec3(1.0 / 3.0));
        return vec3(
          dot(l, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
          dot(l, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
          dot(l, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
      }
      vec3 fromOklab(vec3 c) {
        vec3 l = vec3(
          c.x + 0.3963377774 * c.y + 0.2158037573 * c.z,
          c.x - 0.1055613458 * c.y - 0.0638541728 * c.z,
          c.x - 0.0894841775 * c.y - 1.2914855480 * c.z);
        l = l * l * l;
        return vec3(
          dot(l, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
          dot(l, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
          dot(l, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
      }

      // bảng màu: đen → xanh dương sáng → đen → xanh dương đậm → đen
      vec3 getColor(int i) {
        if (i == 1) return vec3(10.0, 132.0, 255.0) / 255.0; // #0a84ff
        if (i == 3) return vec3(6.0, 35.0, 74.0) / 255.0; // #06234a
        return vec3(0.0);
      }
      vec3 palette(float t) {
        int i = min(int(floor(t * 4.0)), 3);
        float k = clamp(t * 4.0 - float(i), 0.0, 1.0);
        vec3 a = toOklab(pow(getColor(i), vec3(2.2)));
        vec3 b = toOklab(pow(getColor(i + 1), vec3(2.2)));
        float ca = length(a.yz), cb = length(b.yz);
        float ha = ca > 0.0 ? atan(a.z, a.y) : 0.0;
        float hb = cb > 0.0 ? atan(b.z, b.y) : 0.0;
        if (ca < 0.05) ha = hb;
        if (cb < 0.05) hb = ha;
        float d = hb - ha;
        if (d > 3.14159265) d -= TAU;
        if (d < -3.14159265) d += TAU;
        float c = mix(ca, cb, k), h = ha + d * k;
        return fromOklab(vec3(mix(a.x, b.x, k), c * cos(h), c * sin(h)));
      }

      vec3 gamut(vec3 rgb) {
        if (min(rgb.r, min(rgb.g, rgb.b)) >= 0.0 && max(rgb.r, max(rgb.g, rgb.b)) <= 1.0) return rgb;
        vec3 lab = toOklab(max(rgb, 0.0));
        float L = clamp(lab.x, 0.0, 1.0);
        float c = length(lab.yz), h = atan(lab.z, lab.y);
        float mx = 0.4 * (1.0 - pow(abs(2.0 * L - 1.0), 2.0));
        float knee = mx * 0.7;
        if (c > knee) c = knee + (mx - knee) * tanh((c - knee) / (mx - knee + 0.001));
        return clamp(fromOklab(vec3(L, c * cos(h), c * sin(h))), 0.0, 1.0);
      }

      void main() {
        vec2 p = (gl_FragCoord.xy * 2.0 - uR) / uR.y;
        float anim = uT * 0.3 * 0.3;
        vec3 off = seedRandom(SEED);
        vec3 off2 = seedRandom(SEED + 100.0);
        float ang = SEED * 2.3999632;
        float cs = cos(ang), sn = sin(ang);
        p = mat2(cs, -sn, sn, cs) * p;

        float total = 0.0, weights = 0.0;
        for (int n = 1; n < 4; n++) {
          float idx = float(n);
          float phase = idx / 4.0;
          vec2 s = p * 0.62;
          float aa = (off2.x - 0.5) * TAU;
          float ad = (off2.y - 0.5) * TAU;
          for (int j = 2; j < 7; j++) {
            float it = float(j);
            s += 0.56 * sin(s.yx * 0.1 * it + anim + vec2(aa, ad) + off.xy * it) / it;
            aa += cos(it + ad * 1.2 + s.x * 2.0 - anim + off2.z);
            ad += sin(it * s.y + aa + off.z + anim + off2.y);
          }
          float v = 0.5 + 0.5 * sin(length(s.yx + vec2(aa, ad) * 0.2) + idx * idx + off.x);
          float w = smoothstep(0.0, 0.5, phase) * (1.0 - smoothstep(0.5, 1.0, phase));
          total += v * w;
          weights += w;
        }
        float value = clamp((total / weights - 0.3) / 0.4, 0.0, 1.0);

        vec3 lab = toOklab(palette(value) * 1.1); // exposure
        lab.x = clamp((lab.x - 0.5) * 1.1 + 0.5, 0.0, 1.0); // contrast
        vec3 col = gamut(fromOklab(lab));
        outColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.4545)), 1.0);
      }`;

    const prog = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        console.error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "uR");
    const uT = gl.getUniformLocation(prog, "uT");

    dark.insertBefore(cv, dark.firstChild);

    // cảm ứng hoặc giảm chuyển động: chỉ vẽ một khung tĩnh cho nhẹ
    const still =
      reduce || matchMedia("(hover: none), (pointer: coarse)").matches;
    let vis = false,
      raf = 0;
    const t0 = performance.now();

    const render = () => {
      gl.uniform1f(uT, still ? 0 : (performance.now() - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = () => {
      raf = 0;
      render();
      start();
    };
    const start = () => {
      if (!still && vis && !document.hidden && !raf)
        raf = requestAnimationFrame(loop);
    };

    measurers.push(() => {
      cv.width = cv.clientWidth || 1;
      cv.height = cv.clientHeight || 1;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uR, cv.width, cv.height);
      render();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => {
        vis = es[es.length - 1].isIntersecting;
        start();
      }).observe(dark);
    }
    document.addEventListener("visibilitychange", start);
  }
  /* ---------- 8h. Practice: biểu đồ minh họa (thẻ 02 và 03) chạy khi cuộn tới, chạy lại khi quay lại ---------- */
  function initCharts() {
    const charts = $$("#practice .mock.ch");
    if (!charts.length) return;
    if (reduce || !("IntersectionObserver" in window)) {
      charts.forEach((c) => c.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.intersectionRatio >= 0.45) e.target.classList.add("in");
          else if (e.intersectionRatio === 0) e.target.classList.remove("in");
        }),
      { threshold: [0, 0.45] },
    );
    charts.forEach((c) => io.observe(c));
  }

  /* ---------- 8i. Practice 01: ô search gõ từng từ khóa, kết quả bên dưới tải dần ---------- */
  function initSearch() {
    const CFG = {
      charMs: 55, // tốc độ gõ mỗi chữ cái (ms)
      holdMs: 380, // dừng sau khi gõ xong một từ khóa, trước khi "Enter"
      loadMs: 850, // thời gian vòng tròn quay (đang tải) trước khi hiện dấu tích
      gapMs: 260, // nghỉ giữa hai từ khóa
      startMs: 500, // chờ trước khi bắt đầu
      replay: true, // cuộn đi rồi quay lại thì chạy lại
    };
    const ready = [];

    $$("#practice .mock.sr").forEach((mock) => {
      const box = $(".sr-box", mock);
      const line = $(".sr-line", mock);
      const cur = $(".sr-cur", mock);
      const q = $(".sr-q", mock);
      const items = $$(".mock-ls li", mock);
      if (!box || !line || !cur || !q) return;
      const kws = (box.dataset.kw || "")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!kws.length) return;

      let run = 0,
        state = "idle";

      const addChip = (w) => {
        const c = document.createElement("i");
        c.className = "sr-chip";
        c.textContent = w;
        line.insertBefore(c, cur);
      };
      const reset = () => {
        run++; // huỷ mọi bước đang chờ
        state = "idle";
        $$(".sr-chip", line).forEach((c) => c.remove());
        q.textContent = "";
        mock.classList.remove("sr-end");
        items.forEach((li) => {
          li.classList.remove("sr-load", "sr-done");
          li.classList.add("sr-hide");
        });
      };
      const finish = () => {
        run++;
        state = "done";
        $$(".sr-chip", line).forEach((c) => c.remove());
        kws.forEach(addChip);
        q.textContent = "";
        items.forEach((li) => {
          li.classList.remove("sr-hide", "sr-load");
          li.classList.add("sr-done");
        });
        mock.classList.add("sr-end");
      };
      const play = () => {
        if (state !== "idle") return;
        if (reduce) return finish();
        state = "run";
        const my = ++run;
        const alive = () => my === run;
        let i = 0;

        const next = () => {
          if (!alive()) return;
          if (i >= kws.length) {
            setTimeout(() => {
              if (!alive()) return;
              items.forEach((li) => {
                li.classList.remove("sr-hide", "sr-load");
                li.classList.add("sr-done");
              });
              mock.classList.add("sr-end");
              state = "done";
            }, CFG.loadMs);
            return;
          }
          const w = kws[i];
          let n = 0;
          const commit = () => {
            if (!alive()) return;
            addChip(w);
            q.textContent = "";
            const li = items[i];
            if (li) {
              li.classList.remove("sr-hide");
              li.classList.add("sr-load");
              setTimeout(() => {
                if (!alive()) return;
                li.classList.remove("sr-load");
                li.classList.add("sr-done");
              }, CFG.loadMs);
            }
            i++;
            setTimeout(next, CFG.gapMs);
          };
          const type = () => {
            if (!alive()) return;
            q.textContent = w.slice(0, ++n);
            if (n < w.length) setTimeout(type, CFG.charMs + rand(0, 40));
            else setTimeout(commit, CFG.holdMs);
          };
          type();
        };
        setTimeout(next, CFG.startMs);
      };

      reset();
      mock._sr = { play, reset, finish };
      ready.push(mock);
    });

    if (!ready.length) return;
    if (!("IntersectionObserver" in window)) {
      ready.forEach((m) => m._sr.finish());
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          const t = e.target._sr;
          if (!t) return;
          if (e.intersectionRatio >= 0.55) t.play();
          else if (e.intersectionRatio === 0 && CFG.replay) t.reset();
        }),
      { threshold: [0, 0.55] },
    );
    ready.forEach((m) => io.observe(m));
  }

  /* ---------- 9. Khởi động ---------- */
  initChrome();
  initMenuSpy();
  initTrail();
  initAccordion();
  initStack();
  initPills();
  initDark();
  initGlow();
  initBarTone();
  initMenu();
  initHeadings();
  initTop();
  initReveal();
  initSearch();
  initCharts();

  for (const m of measurers) m(); // đo trước khi vẽ lần đầu
  for (const p of painters) p(scrollY);

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", onResize(measureAll));
  addEventListener("load", measureAll);

  /* Trang đổi chiều cao (mở câu hỏi, ảnh tải xong...) thì đo lại, để thước zoom và các mốc luôn đúng.
     Chờ trang ngừng đổi ~90ms rồi đo một lần, để animation mở câu hỏi không bị đo lại mỗi khung hình */
  if ("ResizeObserver" in window) {
    let h = root.scrollHeight,
      t = 0;
    new ResizeObserver(() => {
      const nh = root.scrollHeight;
      if (nh === h) return;
      h = nh;
      clearTimeout(t);
      t = setTimeout(measureAll, 90);
    }).observe(document.body);
  }
})();
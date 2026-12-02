// 그림 공장 화면 — 10초마다 장부와 줄을 다시 읽는다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var STATUS = { waiting: "기다림", running: "만드는 중", candidate: "후보", failed: "멈춤", canceled: "취소" };
  var ENGINE = { meta: "메타", nano: "나노바나나", auto: "자동" };

  function api(path, opts) {
    return fetch(path, Object.assign({ credentials: "same-origin" }, opts || {})).then(function (r) {
      if (r.status === 401) { location.href = "/login"; throw new Error("login"); }
      return r.json().then(function (body) { if (!r.ok) throw new Error(body.error || "실패했어요"); return body; });
    });
  }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function time(iso) { return iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; }
  function showErr(id, msg) { var e = $(id); e.textContent = msg || ""; e.hidden = !msg; }

  function loadStatus() {
    return api("/api/status").then(function (s) {
      var b = s.budget;
      $("money-day").textContent = b.day + " (서울)";
      $("money-spent").textContent = b.spentKrw.toLocaleString();
      $("money-cap").textContent = b.capKrw.toLocaleString();
      var pct = Math.min(100, Math.round((b.spentKrw / b.capKrw) * 100));
      $("money-bar").querySelector("span").style.width = pct + "%";
      $("money-bar").setAttribute("aria-valuenow", String(pct));
      $("money-bar").classList.toggle("full", b.blocked);
      $("money-note").textContent = b.blocked
        ? "오늘 상한에 닿아서 새 그림은 서울 0시 이후에 만들어요."
        : "한 장에 메타 약 " + b.costPerImageKrw + "원 · 나노바나나 약 " + b.costPerImageNanoKrw + "원 · 오늘 " + b.images + "장"
          + ((b.byEngine && (b.byEngine.meta || b.byEngine.nano)) ? " (메타 " + (b.byEngine.meta || 0) + " · 나노 " + (b.byEngine.nano || 0) + ")" : "")
          + " · 남은 돈 " + b.leftKrw.toLocaleString() + "원";
      var q = s.queue;
      $("queue-note").textContent = (q.metaKey ? "" : "· Meta 키 없음 ") + (q.geminiKey ? "" : "· 나노바나나 키 없음 ") + "· 기다림 " + q.waiting + " · 만드는 중 " + q.running + " · 후보 " + q.candidate;
      var nanoOpt = $("o-engine").querySelector('option[value="nano"]');
      nanoOpt.disabled = !q.geminiKey;
      if (!q.geminiKey && $("o-engine").value === "nano") $("o-engine").value = "meta";
    });
  }

  function loadJobs() {
    return api("/api/jobs").then(function (d) {
      var ul = $("jobs");
      ul.textContent = "";
      if (!d.jobs.length) { ul.appendChild(el("li", { class: "muted" }, "아직 주문이 없어요.")); return; }
      d.jobs.forEach(function (j) {
        var li = el("li", { class: "job" });
        if (j.imageUrl) {
          var a = el("a", { href: j.imageUrl, target: "_blank", rel: "noopener" });
          a.appendChild(el("img", { src: j.imageUrl, alt: j.title + " 후보 그림", loading: "lazy", width: "1600", height: "900" }));
          li.appendChild(a);
        }
        li.appendChild(el("h3", null, j.title));
        var p = el("p");
        p.appendChild(el("span", { class: "tag " + j.status }, STATUS[j.status] || j.status));
        var eng = j.usedEngine ? ENGINE[j.usedEngine] : ENGINE[j.engine || "meta"];
        if (j.engine === "auto" && j.usedEngine) eng = "자동→" + ENGINE[j.usedEngine];
        p.appendChild(el("span", { class: "tag eng" }, eng + (j.aspect ? " · " + j.aspect : "")));
        p.appendChild(document.createTextNode(j.note || ""));
        li.appendChild(p);
        li.appendChild(el("p", { class: "muted" }, time(j.createdAt) + " · " + (j.by === "agent" ? "클로드" : "대표님") + " 주문 · 시도 " + j.attempts + "번" + (j.refs.length ? " · 얼굴 " + j.refs.join(", ") : "")));
        if (j.status === "waiting") {
          var cancel = el("button", { type: "button", class: "btn ghost small-btn" }, "취소");
          cancel.addEventListener("click", function () {
            cancel.disabled = true;
            api("/api/jobs/" + j.id, { method: "DELETE" }).then(refresh).catch(function () { cancel.disabled = false; });
          });
          li.appendChild(cancel);
        }
        ul.appendChild(li);
      });
    });
  }

  function loadRefs() {
    return api("/api/refs").then(function (d) {
      var list = $("ref-list"), box = $("o-refs");
      list.textContent = "";
      box.querySelectorAll("label, p").forEach(function (n) { n.remove(); });
      if (!d.refs.length) { box.appendChild(el("p", { class: "muted small" }, "아직 없어요.")); return; }
      d.refs.forEach(function (r) {
        var fig = el("figure", { class: "ref" });
        fig.style.margin = "0";
        fig.appendChild(el("img", { src: "/api/refs/" + r.name + "/image", alt: r.name + " 기준 얼굴" }));
        fig.appendChild(el("figcaption", null, r.name));
        list.appendChild(fig);
        var lab = el("label", { class: "check" });
        var cb = el("input", { type: "checkbox", value: r.name });
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(r.name));
        box.appendChild(lab);
      });
    });
  }

  $("order").addEventListener("submit", function (e) {
    e.preventDefault();
    showErr("o-err");
    var refs = [].slice.call($("o-refs").querySelectorAll("input:checked")).map(function (c) { return c.value; });
    var btn = e.target.querySelector("button");
    btn.disabled = true;
    api("/api/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: $("o-title").value, prompt: $("o-prompt").value, refs: refs, style: $("o-raw").checked ? "none" : "photo", engine: $("o-engine").value, aspect: $("o-aspect").value || undefined }),
    }).then(function () { $("o-prompt").value = ""; $("o-title").value = ""; return refresh(); })
      .catch(function (err) { showErr("o-err", err.message); })
      .finally(function () { btn.disabled = false; });
  });

  $("ref-form").addEventListener("submit", function (e) {
    e.preventDefault();
    showErr("r-err");
    var f = $("r-file").files[0];
    if (!f) return;
    api("/api/refs?name=" + encodeURIComponent($("r-name").value.trim()), { method: "POST", headers: { "content-type": f.type }, body: f })
      .then(function () { e.target.reset(); return loadRefs(); })
      .catch(function (err) { showErr("r-err", err.message); });
  });

  function refresh() { return Promise.all([loadStatus(), loadJobs()]).catch(function () {}); }
  refresh(); loadRefs().catch(function () {});
  setInterval(refresh, 10000);
})();

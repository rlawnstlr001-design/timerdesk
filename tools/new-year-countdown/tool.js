/* 새해 카운트다운 (12/7): 1월 1일 0시(이 기기 시간대)까지 남은 일·시·분·초.
   - 기기 시계는 몇 초씩 틀릴 수 있어 서버시간 도구와 같은 중계 서버(/now, Cloudflare 엣지 = NTP 동기)로 차이를 재서 보정한다.
   - 마지막 60초는 남은 초를 크게, 0시엔 축하 화면 + (켜 두었으면) 오디오 시계로 미리 예약한 종소리 → 백그라운드 탭이어도 정각에 울린다.
   - 1월 1일 하루는 축하 화면, 1월 2일부터 다음 해를 센다.
   - 아래 표: 세계 도시가 새해를 맞는 시각. 1월 1일엔 시차가 해마다 같다(북반구는 서머타임 없음, 시드니·오클랜드는 서머타임 중). */
(function (TD) {
  "use strict";

  var T = TD.i18n.t, $ = TD.$, pad = TD.pad;
  var API = (window.TD_TIME_API || "").replace(/\/$/, "");
  var root = $("#tool");
  var CITIES = [["kiritimati", 14], ["auckland", 13], ["sydney", 11], ["seoul", 9], ["tokyo", 9], ["beijing", 8], ["delhi", 5.5],
    ["dubai", 4], ["moscow", 3], ["paris", 1], ["london", 0], ["rio", -3], ["newyork", -5], ["chicago", -6], ["la", -8], ["honolulu", -10]];
  var off = 0, soundOn = false, bellFor = 0, bellNode = null, fxYear = 0, prevCelebrate = null;

  function now() { return Date.now() + off; }

  // 기기 ↔ 표준시: 3번 재서 왕복이 가장 짧은 표본 (12/31 밤 몰림 대비 서버시간 도구보다 적게)
  function sync() {
    if (!API) { $("#nySync").textContent = T.syncFail; return; }
    var best = null, i = 0;
    function once() {
      var t0 = Date.now();
      return fetch(API + "/now", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        var t1 = Date.now(), rtt = t1 - t0;
        if (!best || rtt < best.rtt) best = { rtt: rtt, off: j.now - (t0 + t1) / 2 };
        if (++i < 3) return once();
      });
    }
    once().then(function () {
      off = best.off;
      $("#nySync").textContent = T.synced.replace("{s}", (Math.abs(off) / 1000).toFixed(1));
      bellFor = 0; schedule(); tick();
    }).catch(function () { $("#nySync").textContent = T.syncFail; });
  }

  function state() {
    var n = now(), d = new Date(n), y = d.getFullYear();
    var celebrate = d.getMonth() === 0 && d.getDate() === 1;
    var Y = celebrate ? y : y + 1, at = new Date(Y, 0, 1).getTime();
    var rem = celebrate ? 0 : Math.max(0, Math.ceil((at - n) / 1000));  // ceil: 0시 직전까지 1초가 보이게
    var days = Math.round((at - new Date(y, d.getMonth(), d.getDate()).getTime()) / 864e5);
    return { n: n, Y: Y, at: at, rem: rem, days: days, celebrate: celebrate };
  }

  // 종소리는 오디오 시계로 0시에 예약 (setInterval이 늦어져도 정각)
  function schedule() {
    if (bellNode) { try { bellNode.disconnect(); } catch (e) { /* 무시 */ } bellNode = null; }
    var s = state();
    if (!soundOn || s.celebrate || s.rem > 120) return;
    bellFor = s.Y;
    bellNode = TD.play("bell", 0.8, 3, (s.at - s.n) / 1000);
  }

  function fmtLeft(sec) {
    if (sec >= 86400) return T.dh.replace("{d}", Math.floor(sec / 86400)).replace("{h}", Math.floor(sec % 86400 / 3600));
    return pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec % 3600 / 60)) + ":" + pad(sec % 60);
  }

  var fmtLocal = new Intl.DateTimeFormat(TD.lang, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  var myOff = -new Date().getTimezoneOffset() / 60;
  function world(s) {
    $("#nyWorld").innerHTML = CITIES.map(function (c) {
      var at = Date.UTC(s.Y, 0, 1) - c[1] * 3600e3, left = Math.ceil((at - s.n) / 1000);
      var here = c[1] === myOff ? ' class="here"' : "";
      var st = left <= 0 ? '<td class="done">🎉 ' + T.celebrated + "</td>" : "<td><strong>" + fmtLeft(left) + "</strong></td>";
      var name = T.cities[c[0]] + ' <small>UTC' + (c[1] >= 0 ? "+" : "−") + String(Math.abs(c[1])).replace(".5", ":30") + "</small>";
      return "<tr" + here + "><th>" + name + "</th><td>" + fmtLocal.format(new Date(at)) + "</td>" + st + "</tr>";
    }).join("");
  }

  function tick() {
    var s = state(), r = s.rem;
    $("#cdTitle").textContent = (s.celebrate ? T.happyTitle : T.title).replace("{y}", s.Y);
    $("#dday").textContent = s.celebrate ? "🎉 " + s.Y : r <= 60 ? String(r) : s.days > 0 ? "D-" + s.days : fmtLeft(r);
    $("#cdD").textContent = Math.floor(r / 86400);
    $("#cdH").textContent = pad(Math.floor(r % 86400 / 3600));
    $("#cdM").textContent = pad(Math.floor(r % 3600 / 60));
    $("#cdS").textContent = pad(r % 60);
    root.classList.toggle("final", !s.celebrate && r <= 60);
    root.classList.toggle("celebrate", s.celebrate);
    $("#cdTarget").textContent = s.celebrate ? T.happyMsg :
      new Intl.DateTimeFormat(TD.lang, { dateStyle: "full" }).format(new Date(s.at)) + " " + TD.clock(s.at);
    TD.setTitle(s.celebrate ? "🎉 " + s.Y : r < 86400 ? fmtLeft(r) : "D-" + s.days);
    if (s.celebrate && fxYear !== s.Y) { fxYear = s.Y; fireworks(prevCelebrate === false ? 9000 : 4000); TD.track("new_year", { live: prevCelebrate === false }); }
    prevCelebrate = s.celebrate;
    if (soundOn && !s.celebrate && r <= 120 && bellFor !== s.Y) schedule();
    world(s);
  }

  /* ---------- 0시 축하: 가벼운 캔버스 폭죽 (움직임 줄이기 설정이면 생략) ---------- */
  function fireworks(ms) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = $("#nyFx"), cx = cv.getContext && cv.getContext("2d");
    if (!cx) return;
    var W, H, parts = [], end = Date.now() + ms, last = 0;
    var COLORS = ["#2dd4bf", "#fbbf24", "#f472b6", "#60a5fa", "#a78bfa", "#f87171"];
    function size() { W = cv.width = cv.offsetWidth; H = cv.height = cv.offsetHeight; }
    function burst() {
      var x = W * (0.15 + Math.random() * 0.7), y = H * (0.12 + Math.random() * 0.4), col = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (var i = 0; i < 46; i++) {
        var a = Math.PI * 2 * i / 46, v = 1.6 + Math.random() * 2.6;
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col: col });
      }
    }
    size();
    (function frame() {
      var t = Date.now();
      if (t < end && t - last > 420) { burst(); last = t; }
      cx.clearRect(0, 0, W, H);
      parts = parts.filter(function (p) { return p.life > 0; });
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.vx *= 0.985; p.life -= 0.012;
        cx.globalAlpha = Math.max(0, p.life); cx.fillStyle = p.col;
        cx.fillRect(p.x, p.y, 3, 3);
      });
      cx.globalAlpha = 1;
      if (t < end || parts.length) requestAnimationFrame(frame); else cx.clearRect(0, 0, W, H);
    })();
  }

  function renderSound() {
    var b = $("#nySound");
    b.textContent = soundOn ? T.soundOn : T.soundOff;
    b.setAttribute("aria-pressed", soundOn ? "true" : "false");
  }
  $("#nySound").addEventListener("click", function () {
    soundOn = !soundOn;
    if (soundOn) { TD.unlockAudio(); TD.play("chime", 0.5); }  // 미리 듣기 = 브라우저 소리 허용
    TD.keepAwake(soundOn || !!document.fullscreenElement);
    bellFor = 0; schedule(); renderSound();
    TD.track("new_year_sound", { on: soundOn });
  });
  $("#fsBtn").addEventListener("click", function () { TD.toggleFullscreen(root); });
  document.addEventListener("fullscreenchange", function () { TD.keepAwake(soundOn || !!document.fullscreenElement); });
  TD.keys({ KeyF: function () { TD.toggleFullscreen(root); } });

  renderSound();
  tick();
  setInterval(tick, 200);
  sync();
})(window.TD);

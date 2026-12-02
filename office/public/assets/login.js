(function () {
  var e = new URLSearchParams(location.search).get("e");
  var msg = { wrong: "비밀번호가 달라요.", locked: "여러 번 틀려서 15분 동안 잠겼어요." }[e];
  if (msg) {
    var el = document.getElementById("err");
    el.textContent = msg;
    el.hidden = false;
  }
})();

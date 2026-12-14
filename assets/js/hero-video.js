/* Hero-achtergrondvideo.
   Speelt alleen af als de bezoeker geen "minder beweging" heeft ingesteld en geen
   databesparing aan heeft; anders blijft de stilstaande poster staan.
   Pauzeert buiten beeld, en de knop rechtsonder zet hem stil of weer aan. */
(function () {
  var video = document.getElementById("heroVideo");
  var btn = document.getElementById("heroPause");
  if (!video || !btn) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var saveData = navigator.connection && navigator.connection.saveData;
  if (reduce.matches || saveData) return;

  var userPaused = false;
  var inView = true;

  function setBtn(paused) {
    btn.setAttribute("aria-pressed", paused ? "true" : "false");
    btn.setAttribute("aria-label", paused ? "Video afspelen" : "Video pauzeren");
  }

  function play() {
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  function sync() {
    if (userPaused || !inView) video.pause();
    else play();
  }

  btn.hidden = false;
  btn.addEventListener("click", function () {
    userPaused = !userPaused;
    setBtn(userPaused);
    sync();
  });

  reduce.addEventListener && reduce.addEventListener("change", function (e) {
    if (e.matches) { userPaused = true; setBtn(true); sync(); }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      sync();
    }).observe(video);
  }

  sync();
})();

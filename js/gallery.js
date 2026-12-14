/* Auto gallery: drop correctly named .webp files into assets/ and they appear.
   Naming:  <prefix>-1.webp, <prefix>-2.webp, <prefix>-3.webp ...  (no gaps)
   A plain <prefix>.webp (e.g. eye-lashes.webp) counts as number 1.
   Prefixes are set in index.html on each .gallery-grid via data-sources="prefix:Alt text,prefix:Alt text". */
(function () {
  var BATCH = 6, MAX = 60;

  function candidates(prefix, n) {
    return n === 1 ? [prefix + ".webp", prefix + "-1.webp"] : [prefix + "-" + n + ".webp"];
  }

  function tryLoad(urls) {
    return new Promise(function (resolve) {
      (function next(i) {
        if (i >= urls.length) return resolve(null);
        var img = new Image();
        img.onload = function () { resolve(urls[i]); };
        img.onerror = function () { next(i + 1); };
        img.src = "assets/" + urls[i];
      })(0);
    });
  }

  async function findAll(prefix) {
    var found = [];
    for (var start = 1; start <= MAX; start += BATCH) {
      var jobs = [];
      for (var n = start; n < start + BATCH; n++) jobs.push(tryLoad(candidates(prefix, n)));
      var res = await Promise.all(jobs), done = false;
      for (var k = 0; k < res.length; k++) {
        if (res[k] === null) { done = true; break; }
        found.push(res[k]);
      }
      if (done) break;
    }
    return found;
  }

  async function build(grid) {
    var sources = (grid.dataset.sources || "").split(",").map(function (s) {
      var p = s.split(":"); return { prefix: p[0].trim(), alt: (p[1] || "Portfolio photo").trim() };
    }).filter(function (s) { return s.prefix; });
    var lists = await Promise.all(sources.map(function (s) { return findAll(s.prefix); }));
    var frag = document.createDocumentFragment(), total = 0;
    lists.forEach(function (files, i) {
      files.forEach(function (f, j) {
        var img = document.createElement("img");
        img.src = "assets/" + f;
        img.alt = sources[i].alt + " " + (j + 1);
        img.loading = "lazy";
        frag.appendChild(img);
        total++;
      });
    });
    var block = grid.closest(".gallery-block");
    if (total) { grid.textContent = ""; grid.appendChild(frag); if (block) block.hidden = false; }
    /* no files found: keep the HTML fallback; a .gallery-block stays hidden */
  }

  function init() { document.querySelectorAll(".gallery-grid[data-sources]").forEach(build); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

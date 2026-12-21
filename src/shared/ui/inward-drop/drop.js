// Source artwork at 720 x 400, 30 fps. Each lossless WebP sheet is 2 columns by 4 rows.
// No video element, timer-based success, picker or direct upload handler.
const sheetURL = (index) => "/inward/" + index + ".webp";
const artwork = `
<style>
:host{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:40;border-radius:inherit;background:radial-gradient(circle at 50% 42%,#f4f9ff 0%,#ebf4ff 62%,#e6f1fe 100%);container-type:size}
:host([hidden]){display:none}
#stage{position:absolute;inset:0;margin:auto;width:min(100cqw,180cqh);height:min(100cqh,55.555556cqw);container-type:inline-size}
canvas{display:block;width:100%;height:100%;clip-path:inset(2.6% 0.8% 2.6% 0.8%);-webkit-mask-image:linear-gradient(to right,transparent 0%,#000 10%,#000 90%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 5%,#000 95%,transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent 0%,#000 10%,#000 90%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 5%,#000 95%,transparent 100%);mask-composite:intersect}
#name{position:absolute;inset:83% 4% auto;display:flex;align-items:center;justify-content:center;gap:1.1cqw;height:7.5%;font:400 2.65cqw/1 Poppins,Arial,sans-serif;color:#274973;letter-spacing:0}
#file{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#name img{width:3.89cqw;height:auto;flex:none}
#live{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
#message{position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:#19477e;font:500 clamp(12px,3cqw,20px) Poppins,sans-serif;background:radial-gradient(circle at 50% 42%,#f4f9ff 0%,#ebf4ff 62%,#e6f1fe 100%)}
#message:empty{display:none}
</style>
<div id="stage"><canvas width="720" height="400" aria-hidden="true"></canvas>
<div id="name" style="opacity:0"><img alt="" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABwAAAAeCAIAAACwp+nIAAAACXBIWXMAAAAAAAAAAQCEeRdzAAAFcElEQVR4nJ3W+W/TZhjA8f4ZEwzGRMXR0o5BgUlM2imh/bRNWjdApWnHSIOgIMRZsQ3EJHZK7AD1SA8Ko9U2xtiAotGTIGhpoTTplaNNmzRpLh+J/drOYfvZ47iUVgtTmfT54VUUf/P69RvbWbQgz6EiJhaPkRRHCIoKT7CCiBhJokWRESH95ZkDGVGZO876d5TlEppYLMbzDM/NwiLNkwghlCBEeO3LePxsbm43Sw89pn3kJxBJgl/WBFIan5qW0j4JK+CPAyVIjJSYPZAiytzJZYgGJeh1BK73edHNvil0vd+DWh760I2e8YGpOFGAFuMzyyVCejXk2YlnUaKKIqJESXFfHOyU/HFdomB/30pT66rdbXmmTvRSWTta80lbvrEju8z+6onozQllRAWGCDFpJk2JMpqZqR7FInYx2tzat7z41uYjtu1mpvSCYGyMI9N5EZU1SMZ6Mf+Ad2mp7d2j5665EqKsUBz/1CheaLwsVg6++uXBquLmb29DCFdQgpD4hDsOTgKvHHZsOmTP2WPbeNTd5pJdSWDFGJq3prNRXhAw+nmDBaPVj8BLwBGJuyNqmowGaUBry61bzyWMzbCstOeDg2dbnamnRgkvIpsAJy5Ycgx1dTaIcOCnkpO0inyMiEajMETLBXst238M9rFwvOHWC4a+9Qcn/h5TR5MQ5iRGTD1z1B6DEVbdUH6n6GzYBWCXoawZVhhthcdqWhwpIuMGSM6L0lIMDRI42WjJK647b4UgB15K1qNeSjPOqo5IsmB/D3rn1OB7XztfP+Vdufv+iyZ33qGwI8CHJPif0cLvQ1tOubactL716UOMvn16Ov9w5DnDcPewh07Nj3K8yD0+/dyS+vpBCPLgoRKOsOpmwcXAeBTcURhjYDgAQ9MwHISREIwGZVRYDYuK7/XaaSqpr0AycxTXNIAzpZMuCjQMOGncDLKLxsniAOwRGGNhnIGJKCw0ah7Qoj5WrrbA3nOjxdXSjiqxpFIsrZJKa3lUUdl5zwfeGDhDicKa1CJDV48zFJYXEPVHlS8uM2u3mbMN7StKO9fstKwu6cw2tCwvvvGG4cs7HvBEYZKFBUVxS9VatTXFmQ4F5N5xrmsKfh+I5u7uKalXLJOky811O2lc5QlGxei2SmVpkaXHGVhodAr/oDK4VOilIcfUbWoCD8Ckqt0A3TEt6qaVZ45eug/fXJmuuAYHfktkm/rfPE0d/zN55LLw0x/W/jBM4WQp5aMq5fkdlm5XKKQsLPrd1eBrO80F+9rW7b2Vd2A0Z9/QpvKWDXuuv19+5r4fvOx/R9NPJH3z5xab6wYwqvrYZPdk8tqD6as9fvRXX1pvAN18MDEcViaolJdVP6xRFxvuzETxzi3GM0TXGGox6o+mvHQc/+9jAozhHUsfpMdonAMHblIqhZ4ajQoxpJ/+6pLzNVa866T8tDjF0GnsZITy0joGeUKMj4r58OqHk1tr5CWG23ddoYAWFVHmqNkG+CwLRhMhwqcJKCyQNFHDSdMMj9FADDJEZx5eRGKF+DiByit3lxS1Gy9B0yg02uDiaNpI2pzxJYemYQSqHsHmzyZyyx9ZPRQ1u6X0ByxGKU7wxOG2nd1waHiZoatg14WNZT+vL2vUGC9q5ozXGWvXl9W9bPo1f1fz4h2dRfXgI+AX5kdpCbR1IAorQccwdaapvcLcdbiy7Zi5Na097cn4aF3Hkdr2itoOHP/Q1DoUUsUE4CuIft6Pn/sSRARF/wGcL743DIkwwIGVZDYgQj+BIQnwMkynYCoOUT45L4ohHcOnEMtLKMYJiBVJRjMvWEREDJ9AFNHMn6n+FkVkFCVxpP/HGIHPiCVpvKAhSaSvpt75B4CWOAPegsuhAAAAAElFTkSuQmCC"><bdi id="file"></bdi></div>
<div id="message"></div></div><span id="live" role="status"></span>`;

// Hand-checked visible percent for each reference frame starting at frame 200.
// If the server lags, stop on the most recent confirmed frame, then resume.
const levels = [
  0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17,
  19, 20, 21, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 33, 34, 34, 34, 34,
  35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 36, 36, 37, 37, 38, 39,
  40, 40, 41, 42, 43, 45, 46, 47, 48, 49, 50, 52, 53, 54, 55, 57, 58, 59, 60,
  61, 63, 64, 65, 66, 67, 68, 68, 69, 70, 70, 71, 72, 72, 72, 72, 72, 73, 73,
  73, 73, 73, 73, 73, 73, 73, 73, 73, 74, 74, 75, 75, 76, 76, 77, 78, 79, 80,
  81, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 94, 95, 96, 97,
  97, 98, 98, 99, 99, 99, 99, 99,
];
function percent(frame) {
  return frame < 200 ? 0 : (levels[frame - 200] ?? 100);
}

// Keep only a small sliding window decoded. The browser may cache compressed sheets.
function sheets() {
  const cache = new Map();
  function prepare(frame, looping) {
    const i = Math.floor(frame / 8);
    // Prefetch across the drag loop boundary so the next file arrives without a loading pause.
    const wanted = new Set();
    for (let offset = 0; offset <= 3; offset++) {
      const k = looping ? (i + offset) % 9 : i + offset;
      if (k <= 50) wanted.add(k);
    }
    for (const k of cache.keys()) if (!wanted.has(k) && k !== i - 1) cache.delete(k);
    for (const k of wanted) {
      if (cache.has(k)) continue;
      const img = new Image(),
        entry = { img, ready: false, failed: false };
      cache.set(k, entry);
      img.onload = () => {
        entry.ready = true;
      };
      img.onerror = () => {
        entry.failed = true;
      };
      img.src = sheetURL(k);
    }
    return cache.get(i);
  }
  return { prepare, clear: () => cache.clear() };
}
export function mountDrop(host, { upload, onComplete, onError }) {
  const layer = document.createElement("div");
  layer.hidden = true;
  const root = layer.attachShadow({ mode: "open" });
  root.innerHTML = artwork;
  host.append(layer);
  const el = (id) => root.getElementById(id);
  const ctx = root.querySelector("canvas").getContext("2d", { alpha: false });
  const life = new AbortController(),
    cache = sheets();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phase,
    frame,
    depth = 0,
    file,
    progress,
    finished,
    clock,
    last,
    cursor,
    rendered,
    errorTimer,
    waiting = 0;
  const busy = () => ["drop", "upload", "success"].includes(phase);
  function state(s) {
    phase = s;
    layer.dataset.phase = s;
    layer.hidden = s === "idle";
    if (s === "idle") host.removeAttribute("data-drop-active");
    else host.setAttribute("data-drop-active", s);
  }
  function reset() {
    cancelAnimationFrame(frame);
    clearTimeout(errorTimer);
    depth = 0;
    waiting = 0;
    rendered = -1;
    cursor = 0;
    last = 0;
    clock = 0;
    state("idle");
    el("message").textContent =
      el("live").textContent =
      el("file").textContent =
        "";
    el("name").style.opacity = 0;
    ctx.fillStyle = "#e9f4ff";
    ctx.fillRect(0, 0, 720, 400);
    cache.clear();
    file = undefined;
  }
  function paint(n, t) {
    if (n === rendered) return true;
    const entry = cache.prepare(n, phase === "drag");
    if (!entry.ready) {
      waiting ||= t;
      if (entry.failed || t - waiting > 3000) {
        // Never lose a dropped file because a static asset is missing.
        el("message").textContent =
          phase === "success"
            ? "Uploaded successfully..."
            : phase === "drag"
              ? "Release file to upload"
              : "Uploading " + file.name;
        return true;
      }
      return false;
    }
    waiting = 0;
    el("message").textContent = "";
    // The first tile is complete. Transparent pixels on later tiles keep
    // the preceding frame. Rebuild from the first tile after a seek or loop.
    const base = n - (n % 8);
    const first = rendered >= base && rendered < n ? rendered + 1 : base;
    for (let k = first; k <= n; k++) {
      ctx.drawImage(entry.img, (k % 2) * 720, Math.floor((k % 8) / 2) * 400,
        720, 400, 0, 0, 720, 400);
    }
    el("name").style.opacity = Math.min(1, Math.max(0, (n - 174) / 14));
    rendered = n;
    return true;
  }
  function fail(err) {
    if (life.signal.aborted) return;
    cancelAnimationFrame(frame);
    state("error");
    el("message").textContent = el("live").textContent =
      "Upload failed. Drop to retry.";
    errorTimer = setTimeout(reset, 2600);
    onError?.(err);
  }
  function beginUpload() {
    state("upload");
    el("live").textContent = "Uploading " + file.name;
    const f = file;
    const report = (n) => {
      if (phase === "upload" && file === f && Number.isFinite(n))
        progress = Math.max(progress, Math.min(n, 100));
    };
    Promise.resolve()
      .then(() => upload(f, report, life.signal))
      .then(() => {
        if (!life.signal.aborted) {
          progress = 100;
          finished = true;
        }
      }, fail);
  }
  function tick(now) {
    // Advance on the source timebase. Freeze on an unready sheet or network gate.
    const elapsed = last ? Math.min(66, Math.max(0, now - last)) : 0;
    last = now;
    let next = clock + elapsed * 0.03;
    if (phase === "drag") {
      // Loop only the original entrance frames 0–68. On drop, continue from the visible frame.
      next = reduced ? 36 : next % 69;
    } else if (phase === "drop" && next >= 174) {
      beginUpload();
    }
    if (phase === "upload") {
      if (reduced)
        next = finished
          ? 400
          : Math.min(
              355,
              Math.max(188, levels.findLastIndex((x) => x <= progress) + 200),
            );
      while (next >= 200 && percent(Math.floor(next)) > progress)
        next = Math.floor(next) - 1;
      if (!finished) next = Math.min(355, next);
      if (next >= 356 && finished) {
        state("success");
        el("live").textContent = "Uploaded successfully. " + file.name;
      }
    }
    if (phase === "success" && cursor === 400 && next >= 401) {
      const completed = file;
      reset();
      onComplete?.(completed);
      return;
    }
    const n = Math.min(400, Math.floor(next));
    if (paint(n, now)) {
      cursor = n;
      clock = next;
      if (phase === "drag" && reduced) {
        frame = 0;
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function start(f) {
    if (!f || busy()) return;
    if (phase !== "drag") reset();
    cancelAnimationFrame(frame);
    depth = 0;
    last = 0;
    file = f;
    progress = 0;
    finished = false;
    el("file").textContent = file.name;
    el("file").title = file.name;
    state("drop");
    el("live").textContent = "File received. " + file.name;
    if (reduced) beginUpload();
    frame = requestAnimationFrame(tick);
  }
  const hasFiles = (d) =>
    d &&
    (Array.from(d.types || []).includes("Files") ||
      Array.from(d.items || []).some((i) => i.kind === "file") ||
      d.files?.length);
  const listen = (target, type, fn) =>
    target.addEventListener(type, fn, { signal: life.signal, capture: true });
  listen(host, "dragenter", (e) => {
    if (!hasFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    if (busy()) return;
    if (phase !== "drag") {
      reset();
      state("drag");

      el("live").textContent = "Release file to upload";
      frame = requestAnimationFrame(tick);
    }
    depth++;
  });
  listen(host, "dragover", (e) => {
    if (hasFiles(e.dataTransfer) || phase === "drag") {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = busy() ? "none" : "copy";
    }
  });
  listen(host, "dragleave", (e) => {
    if (phase === "drag") {
      e.stopPropagation();
      if (--depth <= 0) reset();
    }
  });
  listen(host, "drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy()) return;
    const files = e.dataTransfer?.files;
    if (files?.length !== 1) {
      reset();
      onError?.(new Error("Select one file at a time"));
      return;
    }
    start(files[0]);
  });
  reset();
  return () => {
    life.abort();
    cancelAnimationFrame(frame);
    clearTimeout(errorTimer);
    cache.clear();
    host.removeAttribute("data-drop-active");
    layer.remove();
  };
}

// Optional transport for an authenticated multipart POST endpoint.
export function postTo(url, field = "file") {
  return (file, report, signal) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest(),
        data = new FormData();
      data.append(field, file, file.name);
      const cancel = () => xhr.abort();
      if (signal.aborted) return reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      xhr.open("POST", url);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) report((100 * e.loaded) / e.total);
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error("HTTP " + xhr.status));
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.onabort = () => reject(signal.reason);
      xhr.onloadend = () => signal.removeEventListener("abort", cancel);
      xhr.send(data);
    });
}

// Generates the same-origin 16:9 Studio Stage HTML that wraps Flowie's live web app iframe.
export function renderStageHtml(cfg) {
  const appLeft = Math.round((cfg.stageWidth - cfg.appWidth) / 2);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0; width: ${cfg.stageWidth}px; height: ${cfg.stageHeight}px; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  body {
    position: relative;
    background: radial-gradient(120% 110% at 50% 0%, #f7f4ec 0%, #ebe6da 100%);
    color: #1f2328;
    transition: background 600ms ease, color 400ms ease;
  }
  body[data-theme="dark"] {
    background: radial-gradient(120% 110% at 50% 0%, #1c212c 0%, #0e1117 100%);
    color: #e6e4df;
  }

  /* ---- Top Narrative Header ---- */
  #header {
    position: absolute; left: ${appLeft}px; right: ${appLeft}px; top: 0; height: ${cfg.appTop}px;
    display: flex; align-items: center; justify-content: space-between; gap: 24px;
    padding: 8px 4px 0; z-index: 20; pointer-events: none;
  }
  .nar { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  #eyebrow {
    font: 600 11.5px/1.2 ui-monospace, "SF Mono", Menlo, monospace;
    letter-spacing: .08em; text-transform: uppercase;
    color: #1e6b8c; transition: color 400ms ease, opacity 220ms ease;
  }
  body[data-theme="dark"] #eyebrow { color: #68bfd2; }
  #headline {
    font: 650 22px/1.25 -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif;
    letter-spacing: -.015em; margin: 0; white-space: nowrap;
    transition: opacity 220ms ease, transform 260ms cubic-bezier(.22,1,.36,1);
  }
  #headline.swap { opacity: 0; transform: translateY(5px); }

  /* 5-segment progress bar */
  #progress { display: flex; gap: 6px; align-items: center; flex: none; }
  #progress .seg {
    width: 34px; height: 3.5px; border-radius: 99px;
    background: rgba(31,35,40,.14); transition: background 320ms ease, width 320ms ease;
  }
  body[data-theme="dark"] #progress .seg { background: rgba(255,255,255,.15); }
  #progress .seg.done { background: rgba(30,107,140,.45); }
  #progress .seg.active { width: 52px; background: #1e6b8c; }
  body[data-theme="dark"] #progress .seg.done { background: rgba(104,191,210,.45); }
  body[data-theme="dark"] #progress .seg.active { background: #68bfd2; }

  /* ---- App Window & Camera ---- */
  #stage-clip {
    position: absolute; left: ${appLeft}px; top: ${cfg.appTop}px;
    width: ${cfg.appWidth}px; height: ${cfg.appHeight}px;
    border-radius: 14px; overflow: hidden;
    box-shadow:
      0 0 0 1px rgba(31,35,40,.11),
      0 18px 46px rgba(31,35,40,.12),
      0 4px 12px rgba(31,35,40,.06);
    transition: box-shadow 500ms ease, transform 620ms cubic-bezier(.22,1,.36,1);
    background: #f8f6f1;
  }
  body[data-theme="dark"] #stage-clip {
    background: #181a1f;
    box-shadow:
      0 0 0 1px rgba(255,255,255,.12),
      0 26px 64px rgba(0,0,0,.55),
      0 6px 16px rgba(0,0,0,.35);
  }
  #camera {
    width: ${cfg.appWidth}px; height: ${cfg.appHeight}px;
    transform-origin: 50% 50%;
    transform: scale(1);
    transition: transform 620ms cubic-bezier(.22,1,.36,1);
  }
  #app {
    display: block; width: ${cfg.appWidth}px; height: ${cfg.appHeight}px; border: 0;
  }

  /* ---- Frosted Keycast Pill ---- */
  #keys {
    position: absolute; right: ${appLeft + 22}px; bottom: ${cfg.stageHeight - cfg.appTop - cfg.appHeight + 22}px;
    display: flex; align-items: center; gap: 8px;
    padding: 8px 14px 8px 10px; border-radius: 12px;
    background: rgba(24,26,31,.86); color: #f4f3ef;
    border: 1px solid rgba(255,255,255,.12);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 10px 28px rgba(0,0,0,.24);
    z-index: 40; pointer-events: none;
    opacity: 0; transform: translateY(6px) scale(.95);
    transition: opacity 180ms ease, transform 220ms cubic-bezier(.22,1,.36,1);
  }
  #keys.show { opacity: 1; transform: translateY(0) scale(1); }
  #keys .caps { display: flex; gap: 5px; }
  #keys kbd {
    font: 600 13.5px/1 ui-monospace, "SF Mono", Menlo, monospace;
    background: rgba(255,255,255,.14); color: #fff;
    border: 1px solid rgba(255,255,255,.16);
    border-radius: 6px; padding: 5px 8px; min-width: 26px; text-align: center;
  }
  #keys .lbl {
    font: 500 13.5px/1 -apple-system, "PingFang SC", sans-serif;
    color: rgba(255,255,255,.88); padding-left: 2px;
  }

  /* ---- Studio Pointer Cursor & Click Ripple ---- */
  #cursor {
    position: absolute; left: 0; top: 0; width: 28px; height: 28px;
    z-index: 50; pointer-events: none; opacity: 0;
    transform: translate(-100px, -100px);
    filter: drop-shadow(0 3px 6px rgba(0,0,0,.28));
    transition: opacity 160ms ease;
  }
  #cursor.show { opacity: 1; }
  #ripple {
    position: absolute; left: 0; top: 0; width: 32px; height: 32px; margin: -16px 0 0 -16px;
    border-radius: 999px; border: 2px solid #1e6b8c; background: rgba(30,107,140,.16);
    z-index: 49; pointer-events: none; opacity: 0; transform: scale(.35);
  }
  body[data-theme="dark"] #ripple { border-color: #68bfd2; background: rgba(104,191,210,.2); }
  #ripple.pop { animation: rip 380ms cubic-bezier(.2,.8,.2,1) forwards; }
  @keyframes rip {
    0% { opacity: .9; transform: scale(.35); }
    100% { opacity: 0; transform: scale(1.45); }
  }

  /* ---- Closing Ecosystem Card ---- */
  #outro {
    position: absolute; inset: 0; z-index: 60; pointer-events: none;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px;
    background: rgba(14,17,23,.82);
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
    opacity: 0; transition: opacity 500ms ease;
    color: #f3f1ec;
  }
  #outro.show { opacity: 1; }
  #outro h1 { margin: 0; font: 700 56px/1.05 -apple-system, "SF Pro Display", sans-serif; letter-spacing: -.03em; }
  #outro .sub { font: 500 22px/1.4 -apple-system, "PingFang SC", sans-serif; color: #b5bcc7; margin-top: -10px; }
  #outro .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: 820px; }
  #outro .chip {
    font: 500 14.5px/1 -apple-system, "PingFang SC", sans-serif;
    padding: 10px 16px; border-radius: 999px;
    background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14); color: #e6e4df;
  }
  #outro .url {
    font: 600 18px/1 ui-monospace, "SF Mono", Menlo, monospace;
    color: #68bfd2; letter-spacing: .02em; margin-top: 6px;
  }
</style>
</head>
<body data-theme="${cfg.theme}">
  <header id="header">
    <div class="nar">
      <div id="eyebrow"></div>
      <h2 id="headline"></h2>
    </div>
    <div id="progress">
      <span class="seg"></span><span class="seg"></span><span class="seg"></span><span class="seg"></span><span class="seg"></span>
    </div>
  </header>
  <div id="stage-clip">
    <div id="camera">
      <iframe id="app" name="app" src="/"></iframe>
    </div>
  </div>
  <div id="keys"><span class="caps"></span><span class="lbl"></span></div>
  <div id="ripple"></div>
  <svg id="cursor" viewBox="0 0 28 28" fill="none">
    <path d="M5.5 3.2L5.5 22.8L10.3 18.2L13.7 25.1L16.7 23.7L13.3 16.8L19.8 16.5L5.5 3.2Z" fill="#181a1f" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>
  <section id="outro">
    <h1 id="outro-title"></h1>
    <div class="sub" id="outro-sub"></div>
    <div class="chips" id="outro-chips"></div>
    <div class="url" id="outro-url"></div>
  </section>
<script>
  let keyTimer = null;
  window.__stage = {
    setChapter(idx, eyebrow, headline) {
      const eb = document.getElementById('eyebrow');
      if (eyebrow != null) eb.textContent = eyebrow;
      document.querySelectorAll('#progress .seg').forEach((s, i) => {
        s.className = 'seg' + (i < idx ? ' done' : i === idx ? ' active' : '');
      });
      if (headline != null) window.__stage.setHeadline(headline);
    },
    setHeadline(text) {
      const el = document.getElementById('headline');
      if (el.textContent === text) return;
      el.classList.add('swap');
      setTimeout(() => { el.textContent = text; el.classList.remove('swap'); }, 170);
    },
    showKeys(keys, label, ms) {
      const box = document.getElementById('keys');
      box.querySelector('.caps').innerHTML = keys.map(k => '<kbd>' + k + '</kbd>').join('');
      const lbl = box.querySelector('.lbl');
      lbl.textContent = label || '';
      lbl.style.display = label ? 'inline' : 'none';
      box.classList.add('show');
      clearTimeout(keyTimer);
      keyTimer = setTimeout(() => box.classList.remove('show'), ms || 1000);
    },
    setCursor(x, y, visible) {
      const c = document.getElementById('cursor');
      c.style.transform = 'translate(' + (x - 5) + 'px,' + (y - 3) + 'px)';
      c.classList.toggle('show', visible);
    },
    ripple(x, y) {
      const r = document.getElementById('ripple');
      r.style.left = x + 'px'; r.style.top = y + 'px';
      r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop');
    },
    zoomTo(ox, oy, scale) {
      const cam = document.getElementById('camera');
      cam.style.transformOrigin = ox + 'px ' + oy + 'px';
      cam.style.transform = 'scale(' + scale + ')';
    },
    resetCamera() {
      const cam = document.getElementById('camera');
      cam.style.transform = 'scale(1)';
    },
    setTheme(theme) {
      document.body.dataset.theme = theme;
    },
    showOutro(data) {
      document.getElementById('outro-title').textContent = data.title;
      document.getElementById('outro-sub').textContent = data.subtitle;
      document.getElementById('outro-chips').innerHTML = data.chips.map(c => '<span class="chip">' + c + '</span>').join('');
      document.getElementById('outro-url').textContent = data.url;
      document.getElementById('outro').classList.add('show');
    }
  };
</script>
</body>
</html>`;
}

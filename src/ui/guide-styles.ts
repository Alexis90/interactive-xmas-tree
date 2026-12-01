/** Styles for the controls guide. Scoped by the `ctg-` / `g-` prefixes inside the element's shadow root. */
export const GUIDE_STYLES = `
.ctg {
  --ctg-gold: #e7c98a;
  --ctg-ivory: #fff9ec;
  --ctg-muted: rgba(255, 249, 236, 0.76);
  position: absolute; left: 24px; bottom: max(24px, env(safe-area-inset-bottom)); z-index: 3;
  max-width: calc(100% - 48px); pointer-events: none;
  font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: var(--ctg-ivory);
  transition: opacity 600ms ease, visibility 0s linear 0s;
}
.ctg.is-hidden { opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 400ms ease, visibility 0s linear 400ms; }
.ctg-card, .ctg-pill { pointer-events: auto; }
:where(.ctg button) { font: inherit; color: inherit; cursor: pointer; }
.ctg button:focus-visible { outline: 2px solid var(--ctg-gold); outline-offset: 2px; }

.ctg-card {
  width: 340px; max-width: 100%; box-sizing: border-box; padding: 14px; border-radius: 18px;
  background: rgba(4, 45, 33, 0.82); border: 1px solid rgba(216, 180, 106, 0.45);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.45);
  display: flex; flex-direction: column; gap: 12px;
}
.ctg.is-collapsed .ctg-card { display: none; }
.ctg:not(.is-collapsed) .ctg-pill { display: none; }

.ctg-head { display: flex; align-items: center; gap: 8px; }
.ctg-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 19px; font-weight: 600; color: var(--ctg-gold); }
.ctg-modes { display: flex; padding: 3px; border-radius: 999px; background: rgba(255, 249, 236, 0.08); }
.ctg-modes[hidden] { display: none; }
.ctg-mode { height: 30px; padding: 0 12px; white-space: nowrap; border: 0; border-radius: 999px; background: transparent; font-size: 12px; font-weight: 500; color: rgba(255, 249, 236, 0.8); }
.ctg-mode[aria-pressed="true"] { background: var(--ctg-gold); color: #041510; }
.ctg-icon-btn { width: 36px; height: 36px; flex-shrink: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--ctg-muted); display: flex; align-items: center; justify-content: center; }
.ctg-icon-btn svg { width: 18px; height: 18px; }
.ctg-icon-btn:hover { color: var(--ctg-ivory); }

.ctg-body { display: flex; flex-direction: column; gap: 12px; }
.ctg-stage {
  height: 152px; border-radius: 12px; display: flex; align-items: center; justify-content: center;
  background: radial-gradient(circle at 50% 45%, rgba(216, 180, 106, 0.16), rgba(255, 249, 236, 0.03) 70%);
}
.ctg-stage svg { width: 140px; height: 140px; display: block; }
.ctg-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ctg-step-title { font-size: 15px; font-weight: 600; }
.ctg-step-desc { font-size: 13px; line-height: 1.45; color: var(--ctg-muted); }

.ctg-nav { display: flex; align-items: center; gap: 8px; }
.ctg-nav[hidden] { display: none; }
.ctg-dots { flex: 1; display: flex; gap: 6px; align-items: center; }
.ctg-dot { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 999px; background: rgba(255, 249, 236, 0.3); transition: width 300ms ease, background 300ms ease; }
.ctg-dot[aria-current="true"] { width: 22px; background: var(--ctg-gold); }
.ctg-nav .ctg-icon-btn { border: 1px solid rgba(255, 249, 236, 0.2); color: var(--ctg-ivory); }
.ctg-nav .ctg-icon-btn svg { width: 16px; height: 16px; }

.ctg-cam { display: flex; align-items: center; gap: 12px; padding-top: 10px; border-top: 1px solid rgba(255, 249, 236, 0.12); }
.ctg-cam[hidden] { display: none; }
.ctg-cam-view {
  width: 72px; height: 54px; flex-shrink: 0; border-radius: 8px; overflow: hidden;
  background: linear-gradient(160deg, #26332e, #0d1714); border: 1px solid rgba(255, 249, 236, 0.22);
}
.ctg-cam-view video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
.ctg-cam-text { display: flex; flex-direction: column; gap: 2px; font-size: 12px; line-height: 1.4; }
.ctg-cam-status { display: flex; align-items: center; gap: 6px; }
.ctg-cam-dot { width: 8px; height: 8px; border-radius: 50%; background: rgba(255, 249, 236, 0.4); }
.ctg-cam.has-hand .ctg-cam-dot { background: #7ed69a; }
.ctg-cam-hint { color: var(--ctg-muted); }

.ctg-pill {
  min-height: 52px; width: fit-content; max-width: 100%; box-sizing: border-box; padding: 8px 20px 8px 8px; display: flex; align-items: center; gap: 10px; text-align: start;
  border-radius: 999px; border: 1px solid rgba(216, 180, 106, 0.5); background: rgba(4, 45, 33, 0.82);
  font-size: 14px; font-weight: 500; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
  -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
}
.ctg-pill-icon { flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; background: var(--ctg-gold); color: #041510; display: flex; align-items: center; justify-content: center; animation: g-glow 2.4s ease-in-out infinite; }
.ctg-pill-icon svg { width: 20px; height: 20px; }

/* Phone / narrow host: full-width card at the bottom, illustration beside the text. */
.ctg.is-compact { left: 12px; right: 12px; bottom: max(16px, env(safe-area-inset-bottom)); max-width: none; }
.ctg.is-compact .ctg-step-title { font-size: 14px; }
.ctg.is-compact .ctg-step-desc { font-size: 12.5px; }
.ctg.is-compact .ctg-pill { min-height: 48px; font-size: 13px; }
.ctg.is-compact .ctg-card { width: auto; padding: 12px; gap: 10px; }
.ctg.is-compact .ctg-body { flex-direction: row; align-items: center; }
.ctg.is-compact .ctg-stage { width: 92px; height: 92px; flex-shrink: 0; }
.ctg.is-compact .ctg-stage svg { width: 86px; height: 86px; }
.ctg.is-compact .ctg-icon-btn { width: 44px; height: 44px; }
.ctg.is-compact .ctg-pill { margin: 0 auto; }

/* ---- illustration rig ---- */
.g-f { transform-box: view-box; }
.g-idx { transform-origin: 45.5px 62px; }
.g-mid { transform-origin: 58.5px 62px; }
.g-ring { transform-origin: 71.5px 62px; }
.g-pky { transform-origin: 83.5px 64px; }
.g-thb { transform-origin: 34.5px 86px; transform: rotate(-38deg); }
.g-spark { transform-origin: 32.5px 46px; opacity: 0; }
.g-anim-pinch .g-idx { animation: g-pinch-idx 2.8s ease-in-out infinite; }
.g-anim-pinch .g-thb { animation: g-pinch-thb 2.8s ease-in-out infinite; }
.g-anim-pinch .g-spark { animation: g-spark 2.8s ease-in-out infinite; }
.g-held .g-idx { transform: rotate(-34deg) scaleY(.55); }
.g-held .g-thb { transform: rotate(-4deg); }
.g-sway { animation: g-sway 3.2s ease-in-out infinite; }
.g-apart-l { animation: g-apart-l 3s ease-in-out infinite; }
.g-apart-r { animation: g-apart-r 3s ease-in-out infinite; }
.g-point .g-mid, .g-point .g-ring, .g-point .g-pky { transform: scaleY(.42); }
.g-point .g-thb { transform: rotate(30deg) scaleY(.75); }
.g-dwell { stroke-dasharray: 75.4; stroke-dashoffset: 75.4; transform-origin: 45.5px 21px; transform: rotate(-90deg); animation: g-dwell 2.6s linear infinite; }
.g-palm .g-idx { animation: g-sp-idx 3s ease-in-out infinite; }
.g-palm .g-mid { animation: g-sp-mid 3s ease-in-out infinite; }
.g-palm .g-ring { animation: g-sp-ring 3s ease-in-out infinite; }
.g-palm .g-pky { animation: g-sp-pky 3s ease-in-out infinite; }
.g-palm .g-thb { animation: g-sp-thb 3s ease-in-out infinite; }
.g-halo { transform-origin: 62px 62px; opacity: 0; animation: g-halo 3s ease-in-out infinite; }
.g-press { opacity: 0; animation: g-press 2.4s ease-in-out infinite; }
.g-ripple { transform-origin: 44px 20px; opacity: 0; animation: g-ripple 2.4s ease-out infinite; }
.g-wheel { animation: g-wheel 1.6s ease-in-out infinite; }
.g-chev-up { animation: g-chev-up 1.6s ease-in-out infinite; }
.g-chev-dn { animation: g-chev-dn 1.6s ease-in-out infinite; }
.g-cursor { animation: g-cursor 3s ease-in-out infinite; }
.g-pop { transform-origin: 50px 50px; animation: g-pop 3s ease-in-out infinite; }
.g-ripple2 { transform-origin: 56px 50px; opacity: 0; animation: g-ripple2 3s ease-out infinite; }
.g-ripple3 { transform-origin: 45.5px 12px; opacity: 0; animation: g-ripple 2.4s ease-out infinite; }
.g-tapmove { animation: g-tap 2.4s ease-in-out infinite; }
.g-trail { animation: g-trail 3.2s ease-in-out infinite; }
.g-tip-a { animation: g-tip-a 2.6s ease-in-out infinite; }
.g-tip-b { animation: g-tip-b 2.6s ease-in-out infinite; }

@keyframes g-pinch-idx { 0%,18% { transform: none; } 40%,68% { transform: rotate(-34deg) scaleY(.55); } 88%,100% { transform: none; } }
@keyframes g-pinch-thb { 0%,18% { transform: rotate(-38deg); } 40%,68% { transform: rotate(-4deg); } 88%,100% { transform: rotate(-38deg); } }
@keyframes g-spark { 0%,38% { opacity: 0; transform: scale(.3); } 46% { opacity: 1; transform: scale(1.25); } 64% { opacity: .8; transform: scale(1); } 76%,100% { opacity: 0; transform: scale(1); } }
@keyframes g-sway { 0%,100% { transform: translateX(-14px); } 50% { transform: translateX(14px); } }
@keyframes g-apart-l { 0%,15%,100% { transform: translateX(4px); } 55%,70% { transform: translateX(-10px); } }
@keyframes g-apart-r { 0%,15%,100% { transform: translateX(-4px); } 55%,70% { transform: translateX(10px); } }
@keyframes g-dwell { 0%,12% { stroke-dashoffset: 75.4; opacity: 1; } 55%,78% { stroke-dashoffset: 0; opacity: 1; } 92%,100% { stroke-dashoffset: 0; opacity: 0; } }
@keyframes g-sp-idx { 0%,12%,100% { transform: scaleY(.8); } 38%,82% { transform: rotate(-12deg); } }
@keyframes g-sp-mid { 0%,12%,100% { transform: scaleY(.8); } 38%,82% { transform: rotate(-3deg); } }
@keyframes g-sp-ring { 0%,12%,100% { transform: scaleY(.8); } 38%,82% { transform: rotate(7deg); } }
@keyframes g-sp-pky { 0%,12%,100% { transform: scaleY(.8); } 38%,82% { transform: rotate(17deg); } }
@keyframes g-sp-thb { 0%,12%,100% { transform: rotate(-30deg); } 38%,82% { transform: rotate(-58deg); } }
@keyframes g-halo { 0%,30%,100% { opacity: 0; transform: scale(.8); } 55%,80% { opacity: .22; transform: scale(1); } }
@keyframes g-press { 0%,30% { opacity: 0; } 36%,56% { opacity: 1; } 62%,100% { opacity: 0; } }
@keyframes g-ripple { 0%,33% { opacity: 0; transform: scale(.4); } 38% { opacity: 1; } 80%,100% { opacity: 0; transform: scale(2.4); } }
@keyframes g-wheel { 0%,100% { transform: translateY(-2px); } 50% { transform: translateY(3px); } }
@keyframes g-chev-up { 0%,40% { opacity: 1; } 50%,100% { opacity: .15; } }
@keyframes g-chev-dn { 0%,45% { opacity: .15; } 55%,95% { opacity: 1; } 100% { opacity: .15; } }
@keyframes g-cursor { 0% { transform: translate(94px,98px); } 35%,72% { transform: translate(56px,50px); } 100% { transform: translate(94px,98px); } }
@keyframes g-pop { 0%,40% { transform: scale(1); } 50%,72% { transform: scale(1.14); } 85%,100% { transform: scale(1); } }
@keyframes g-ripple2 { 0%,36% { opacity: 0; transform: scale(.4); } 40% { opacity: 1; } 70%,100% { opacity: 0; transform: scale(2.2); } }
@keyframes g-tap { 0%,20%,60%,100% { transform: translateY(6px); } 35%,45% { transform: translateY(0); } }
@keyframes g-trail { 0%,100% { opacity: .2; } 25%,75% { opacity: .9; } }
@keyframes g-tip-a { 0%,15%,100% { transform: translate(4px,4px); } 55%,70% { transform: translate(-10px,-10px); } }
@keyframes g-tip-b { 0%,15%,100% { transform: translate(-4px,-4px); } 55%,70% { transform: translate(10px,10px); } }
@keyframes g-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(231,201,138,.55); } 60% { box-shadow: 0 0 0 10px rgba(231,201,138,0); } }

@media (prefers-reduced-motion: reduce) {
  .ctg, .ctg * { animation: none !important; transition: none !important; }
}
`;

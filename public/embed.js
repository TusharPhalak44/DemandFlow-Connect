(function () {
  if (typeof window === "undefined" || window.__demandFlowEmbedLoaded) return;
  window.__demandFlowEmbedLoaded = true;

  var scriptEl = document.currentScript;
  var defaultBaseUrl =
    (scriptEl && scriptEl.src
      ? scriptEl.src.replace(/\/embed\.js(?:\?.*)?$/, "")
      : window.location.origin);

  var activeOverlay = null;
  var activeCallback = null;

  function closePopup() {
    if (activeOverlay && activeOverlay.parentNode) {
      activeOverlay.parentNode.removeChild(activeOverlay);
    }
    activeOverlay = null;
    activeCallback = null;
    document.body.style.overflow = "";
  }

  function openPopup(opts) {
    closePopup();
    var baseUrl = (opts.baseUrl || defaultBaseUrl).replace(/\/+$/, "");
    var slugPath = opts.path || (opts.username + "/" + opts.meetingType);
    var theme = opts.theme ? "&theme=" + encodeURIComponent(opts.theme) : "";
    var iframeUrl = baseUrl + "/meet/" + slugPath + "?embed=true" + theme;

    activeCallback = typeof opts.onBooked === "function" ? opts.onBooked : null;

    var overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Book a meeting with DemandFlow Connect");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:rgba(9,10,15,0.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";

    var frameWrap = document.createElement("div");
    frameWrap.style.cssText =
      "position:relative;width:100%;max-width:960px;height:min(760px,92vh);border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.12);background:#090A0F;box-shadow:0 24px 64px rgba(0,0,0,0.55);";

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close booking modal");
    closeBtn.textContent = "×";
    closeBtn.style.cssText =
      "position:absolute;top:10px;right:12px;z-index:2;width:32px;height:32px;border-radius:999px;border:1px solid rgba(255,255,255,0.18);background:rgba(17,19,27,0.88);color:#F4F5F8;font-size:20px;line-height:1;cursor:pointer;";
    closeBtn.addEventListener("click", closePopup);

    var iframe = document.createElement("iframe");
    iframe.src = iframeUrl;
    iframe.title = "DemandFlow Connect Booking";
    iframe.style.cssText = "width:100%;height:100%;border:0;";

    frameWrap.appendChild(closeBtn);
    frameWrap.appendChild(iframe);
    overlay.appendChild(frameWrap);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closePopup();
    });

    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    activeOverlay = overlay;
  }

  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && activeOverlay) closePopup();
  });

  window.addEventListener("message", function (event) {
    if (
      event.data &&
      event.data.source === "demandflow-connect" &&
      event.data.type === "booked"
    ) {
      if (activeCallback) {
        try {
          activeCallback(event.data.payload);
        } catch (_err) {
          // ignore host callback error
        }
      }
      window.dispatchEvent(
        new CustomEvent("demandflow:booked", { detail: event.data.payload })
      );
    }
  });

  document.addEventListener("click", function (e) {
    var target = e.target && e.target.closest ? e.target.closest("[data-demandflow-book]") : null;
    if (!target) return;
    e.preventDefault();
    var path = target.getAttribute("data-demandflow-book");
    if (!path) return;
    var theme = target.getAttribute("data-demandflow-theme") || "";
    var baseUrl = target.getAttribute("data-demandflow-url") || defaultBaseUrl;
    openPopup({ path: path, theme: theme, baseUrl: baseUrl });
  });

  window.DemandFlowConnect = {
    openPopup: openPopup,
    closePopup: closePopup,
  };
})();

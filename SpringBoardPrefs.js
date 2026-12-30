// @param: switch | hideLabels | Hide Icon Labels | false
// @param: switch | hideDots | Hide Page Dots | false
// @param: slider | dockAlpha | Dock Background Alpha | 0.25 | 0.0-1.0

(() => {
  var hideLabels = (typeof r_pref_bool === "function")
    ? r_pref_bool("hideLabels")
    : (typeof hideLabels !== "undefined" ? hideLabels : false);

  var hideDots = (typeof r_pref_bool === "function")
    ? r_pref_bool("hideDots")
    : (typeof hideDots !== "undefined" ? hideDots : false);

  var dockAlpha = (typeof r_pref_num === "function")
    ? r_pref_num("dockAlpha")
    : (typeof dockAlpha !== "undefined" ? dockAlpha : 0.25);

  var app = r_msg2(r_class("UIApplication"), "sharedApplication");
  var win = app && app !== "0x0" ? r_msg2(app, "keyWindow") : null;
  var rootVC = win && win !== "0x0" ? r_msg2(win, "rootViewController") : null;
  var rootView = rootVC && rootVC !== "0x0" ? r_msg2(rootVC, "view") : null;

  if (!rootView || rootView === "0x0") {
    log("[SpringBoardPrefs] Root view unavailable; saved prefs only.");
    return;
  }

  function walkSubviews(view, depth) {
    if (!view || view === "0x0" || depth > 5) return;
    var subs = r_msg2(view, "subviews");
    var count = subs && subs !== "0x0" ? r_msg2(subs, "count") : 0;

    for (var i = 0; i < count; i++) {
      var sub = r_msg2(subs, "objectAtIndex:", i);
      var desc = String(r_msg2(sub, "description") || "");

      if (hideDots && desc.indexOf("PageControl") !== -1) {
        r_msg2_main(sub, "setHidden:", 1);
      }
      if (hideLabels && desc.indexOf("IconLabel") !== -1) {
        r_msg2_main(sub, "setHidden:", 1);
      }
      if (desc.indexOf("Dock") !== -1 || desc.indexOf("FloatingDock") !== -1) {
        var layer = r_msg2(sub, "layer");
        if (layer && layer !== "0x0") {
          r_msg2_main(layer, "setOpacity:", dockAlpha);
        }
      }
      walkSubviews(sub, depth + 1);
    }
  }

  walkSubviews(rootView, 0);
  log("[SpringBoardPrefs] Applied once: labels=" + hideLabels + ", dots=" + hideDots + ", dockAlpha=" + dockAlpha);
})();

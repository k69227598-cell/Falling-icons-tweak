// @param: switch | enabled | Enable Rainbow Border | true
// @param: slider | thickness | Border Thickness (px) | 4.0 | 1.0-20.0
// @param: slider | speed | Cycle Speed | 1.0 | 0.2-5.0
// @param: slider | cornerRadius | Corner Radius | 47.0 | 0.0-60.0

(() => {
  // Support both QuickLoader (r_pref_*) and RepoTweaks (injected globals)
  var isEnabled = (typeof r_pref_bool === "function")
    ? r_pref_bool("enabled")
    : (typeof enabled !== "undefined" ? enabled : true);

  if (!isEnabled) {
    log("[RainbowBorder] Tweak is disabled.");
    return;
  }

  var borderWidth = (typeof r_pref_num === "function")
    ? r_pref_num("thickness")
    : (typeof thickness !== "undefined" ? thickness : 4.0);

  var cycleSpeed = (typeof r_pref_num === "function")
    ? r_pref_num("speed")
    : (typeof speed !== "undefined" ? speed : 1.0);

  var radius = (typeof r_pref_num === "function")
    ? r_pref_num("cornerRadius")
    : (typeof cornerRadius !== "undefined" ? cornerRadius : 47.0);

  // Locate main SpringBoard window
  function getKeyWindow() {
    var app = r_msg2(r_class("UIApplication"), "sharedApplication");
    var win = r_msg2(app, "keyWindow");
    if (!win || win === "0x0") {
      var windows = r_msg2(app, "windows");
      if (windows && windows !== "0x0" && r_msg2(windows, "count") > 0) {
        win = r_msg2(windows, "objectAtIndex:", 0);
      }
    }
    return win;
  }

  var win = getKeyWindow();
  if (!win || win === "0x0") {
    log("[RainbowBorder] Could not find keyWindow.");
    return;
  }

  var layer = r_msg2(win, "layer");
  if (!layer || layer === "0x0") {
    log("[RainbowBorder] Could not access window layer.");
    return;
  }

  // Convert HSV (hue 0-360) to RGB (0.0-1.0)
  function hsvToRgb(h) {
    var c = 1.0;
    var x = 1.0 - Math.abs(((h / 60.0) % 2) - 1.0);
    var r = 0, g = 0, b = 0;

    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }

    return { r: r, g: g, b: b };
  }

  // Apply initial border width and corner radius
  r_msg2_main(layer, "setBorderWidth:", borderWidth);
  r_msg2_main(layer, "setCornerRadius:", radius);
  r_msg2_main(layer, "setMasksToBounds:", 1);

  log("[RainbowBorder] Active! Thickness=" + borderWidth + ", Speed=" + cycleSpeed);

  var hue = 0;
  var lastWidth = borderWidth;
  var lastRadius = radius;

  // Cycle color every 50ms on a GCD background timer
  setInterval(() => {
    try {
      // Live-update sliders if changed in QuickLoader settings
      if (typeof r_pref_num === "function") {
        var newWidth = r_pref_num("thickness");
        if (newWidth !== lastWidth) {
          lastWidth = newWidth;
          r_msg2_main(layer, "setBorderWidth:", newWidth);
        }
        var newRadius = r_pref_num("cornerRadius");
        if (newRadius !== lastRadius) {
          lastRadius = newRadius;
          r_msg2_main(layer, "setCornerRadius:", newRadius);
        }
        cycleSpeed = r_pref_num("speed");
      }

      hue = (hue + (2.5 * cycleSpeed)) % 360;
      var rgb = hsvToRgb(hue);

      // Build UIColor via CIColor string (safe for 64-bit IPC) and pass CGColor
      var str = r_nsstr(rgb.r.toFixed(3) + " " + rgb.g.toFixed(3) + " " + rgb.b.toFixed(3) + " 1.0");
      var ci = r_msg2(r_class("CIColor"), "colorWithString:", str);
      var ui = r_msg2(r_class("UIColor"), "colorWithCIColor:", ci);
      var cg = r_msg2(ui, "CGColor");

      r_msg2_main(layer, "setBorderColor:", cg);
      r_msg2(str, "release");
    } catch (e) {
      log("[RainbowBorder] Error: " + e);
    }
  }, 50);
})();

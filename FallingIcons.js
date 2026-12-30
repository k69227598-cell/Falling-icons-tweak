// @param: switch | enabled | Enable Gravity Icons | true
// @param: slider | gravityStrength | Gravity Strength | 1.5 | 0.2-5.0
// @param: slider | bounciness | Bounciness (Elasticity) | 0.4 | 0.0-1.0
// @param: switch | enableCollision | Keep Icons Inside Screen | true

(() => {
  // Support both QuickLoader (r_pref_*) and RepoTweaks (injected globals)
  var isEnabled = (typeof r_pref_bool === "function")
    ? r_pref_bool("enabled")
    : (typeof enabled !== "undefined" ? enabled : true);

  if (!isEnabled) {
    log("[FallingIcons] Tweak is disabled.");
    return;
  }

  var gravMag = (typeof r_pref_num === "function")
    ? r_pref_num("gravityStrength")
    : (typeof gravityStrength !== "undefined" ? gravityStrength : 1.5);

  var elasticity = (typeof r_pref_num === "function")
    ? r_pref_num("bounciness")
    : (typeof bounciness !== "undefined" ? bounciness : 0.4);

  var useBounds = (typeof r_pref_bool === "function")
    ? r_pref_bool("enableCollision")
    : (typeof enableCollision !== "undefined" ? enableCollision : true);

  log("[FallingIcons] Initializing (gravity=" + gravMag + ", bounce=" + elasticity + ")...");

  // Helper to safely release NSString allocations
  function safeRelease(ptr) {
    if (ptr && ptr !== "0x0" && r_responds(ptr, "release")) {
      r_msg2(ptr, "release");
    }
  }

  // Locate SpringBoard Home Screen root icon list view
  function findIconListView() {
    var app = r_msg2(r_class("UIApplication"), "sharedApplication");
    var win = r_msg2(app, "keyWindow");
    if (!win || win === "0x0") {
      var windows = r_msg2(app, "windows");
      var count = r_msg2(windows, "count");
      if (count > 0) win = r_msg2(windows, "objectAtIndex:", 0);
    }
    if (!win || win === "0x0") return null;

    var sbIconControllerClass = r_class("SBIconController");
    if (sbIconControllerClass && sbIconControllerClass !== "0x0") {
      var iconCtrl = r_msg2(sbIconControllerClass, "sharedInstance");
      if (iconCtrl && iconCtrl !== "0x0") {
        // Modern iOS (13–17+): rootIconListView / _rootFolderController
        if (r_responds(iconCtrl, "currentRootIconList")) {
          var list = r_msg2(iconCtrl, "currentRootIconList");
          if (list && list !== "0x0") return list;
        }
        if (r_responds(iconCtrl, "rootIconListView")) {
          var rootList = r_msg2(iconCtrl, "rootIconListView");
          if (rootList && rootList !== "0x0") return rootList;
        }
      }
    }
    return r_msg2(win, "rootViewController")
      ? r_msg2(r_msg2(win, "rootViewController"), "view")
      : win;
  }

  // Recursively collect SBIconView instances from a container view
  function collectIconViews(rootView, out) {
    if (!rootView || rootView === "0x0") return;
    if (!r_responds(rootView, "subviews")) return;

    var subviews = r_msg2(rootView, "subviews");
    if (!subviews || subviews === "0x0") return;

    var count = r_msg2(subviews, "count");
    var iconViewClass = r_class("SBIconView");

    for (var i = 0; i < count; i++) {
      var sub = r_msg2(subviews, "objectAtIndex:", i);
      if (!sub || sub === "0x0") continue;

      if (iconViewClass && r_responds(sub, "isKindOfClass:")) {
        if (r_msg2(sub, "isKindOfClass:", iconViewClass)) {
          out.push(sub);
          continue; // Don't recurse inside the icon itself
        }
      }
      collectIconViews(sub, out);
    }
  }

  var iconListView = findIconListView();
  if (!iconListView || iconListView === "0x0") {
    log("[FallingIcons] Could not find Home Screen icon list view.");
    return;
  }

  var icons = [];
  collectIconViews(iconListView, icons);
  log("[FallingIcons] Found " + icons.length + " icon views.");

  if (icons.length === 0) return;

  // Build NSArray of icon views for UIDynamicBehavior
  var nsArray = r_msg2(r_class("NSMutableArray"), "array");
  for (var i = 0; i < icons.length; i++) {
    r_msg2(nsArray, "addObject:", icons[i]);
  }

  // Set up UIKit Dynamics (native C-level physics & collision engine inside SpringBoard)
  var animatorAlloc = r_msg2(r_class("UIDynamicAnimator"), "alloc");
  var animator = r_msg2_main(animatorAlloc, "initWithReferenceView:", iconListView);

  var gravityAlloc = r_msg2(r_class("UIGravityBehavior"), "alloc");
  var gravity = r_msg2_main(gravityAlloc, "initWithItems:", nsArray);
  r_msg2_main(gravity, "setMagnitude:", gravMag);
  r_msg2_main(animator, "addBehavior:", gravity);

  if (useBounds) {
    var collisionAlloc = r_msg2(r_class("UICollisionBehavior"), "alloc");
    var collision = r_msg2_main(collisionAlloc, "initWithItems:", nsArray);
    r_msg2_main(collision, "setTranslatesReferenceBoundsIntoBoundary:", 1);
    r_msg2_main(animator, "addBehavior:", collision);
  }

  var itemBehaviorAlloc = r_msg2(r_class("UIDynamicItemBehavior"), "alloc");
  var itemBehavior = r_msg2_main(itemBehaviorAlloc, "initWithItems:", nsArray);
  r_msg2_main(itemBehavior, "setElasticity:", elasticity);
  r_msg2_main(itemBehavior, "setResistance:", 0.05);
  r_msg2_main(animator, "addBehavior:", itemBehavior);

  // Start CoreMotion accelerometer to update gravity direction as you tilt the phone
  var motionClass = r_class("CMMotionManager");
  var motionMgr = null;
  if (motionClass && motionClass !== "0x0") {
    motionMgr = r_msg2(r_msg2(motionClass, "alloc"), "init");
    if (r_responds(motionMgr, "isDeviceMotionAvailable") && r_msg2(motionMgr, "isDeviceMotionAvailable")) {
      r_msg2(motionMgr, "setDeviceMotionUpdateInterval:", 0.05);
      r_msg2(motionMgr, "startDeviceMotionUpdates");
      log("[FallingIcons] CoreMotion started.");
    } else if (r_responds(motionMgr, "startAccelerometerUpdates")) {
      r_msg2(motionMgr, "startAccelerometerUpdates");
      log("[FallingIcons] Accelerometer fallback started.");
    }
  } else {
    log("[FallingIcons] CMMotionManager not loaded; falling straight down.");
  }

  // Poll device orientation/tilt every 60ms (GCD background timer) and update gravity angle
  var lastAngle = Math.PI / 2; // straight down
  var timerId = setInterval(() => {
    try {
      var app = r_msg2(r_class("UIApplication"), "sharedApplication");
      var orient = r_responds(app, "statusBarOrientation")
        ? r_msg2(app, "statusBarOrientation")
        : 1;

      // Map UIInterfaceOrientation to gravity angle (radians):
      // 1 = Portrait (down), 2 = UpsideDown (up), 3 = LandscapeRight, 4 = LandscapeLeft
      var targetAngle = Math.PI / 2;
      if (orient === 2) targetAngle = -Math.PI / 2;
      else if (orient === 3) targetAngle = 0;
      else if (orient === 4) targetAngle = Math.PI;

      if (targetAngle !== lastAngle) {
        lastAngle = targetAngle;
        r_msg2_main(gravity, "setAngle:", targetAngle);
      }

      // Live-update parameters if changed in Cyanide QuickLoader settings
      if (typeof r_pref_num === "function") {
        var newMag = r_pref_num("gravityStrength");
        if (newMag !== gravMag) {
          gravMag = newMag;
          r_msg2_main(gravity, "setMagnitude:", gravMag);
        }
      }
    } catch (e) {
      log("[FallingIcons] Tick error: " + e);
    }
  }, 60);

  log("[FallingIcons] Active! Tilt or rotate your device to drop the icons.");
})();

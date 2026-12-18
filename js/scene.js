/* Three.js view. Assembled stair, explode slider, orbit. */
(function (global) {
  var G = function () { return global.StairGeometry; };

  function hex(color) {
    return new global.THREE.Color(color);
  }

  function signedArea(pts) {
    var a = 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a;
  }

  function shapeFrom(pts) {
    var copy = pts.map(function (p) { return [p[0], p[1]]; });
    if (signedArea(copy) < 0) copy.reverse();
    var shape = new global.THREE.Shape();
    shape.moveTo(copy[0][0], copy[0][1]);
    for (var i = 1; i < copy.length; i++) shape.lineTo(copy[i][0], copy[i][1]);
    shape.closePath();
    return shape;
  }

  function createScene(canvas) {
    var THREE = global.THREE;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setClearColor(0xf3eee6, 1);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(38, 1, 20, 80000);
    var root = new THREE.Group();
    scene.add(root);

    scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc8b8a4, 0.85));
    var sun = new THREE.DirectionalLight(0xfff4e5, 1.15);
    sun.position.set(2800, 5200, 2400);
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0xd7e4f2, 0.35);
    fill.position.set(-2000, 1800, -1600);
    scene.add(fill);

    var target = new THREE.Vector3(1500, 800, 500);
    var orbit = { theta: 0.85, phi: 1.08, radius: 6200 };
    var dragging = false;
    var mode = "rot";
    var lastX = 0;
    var lastY = 0;
    var model = null;
    var factor = 0;
    var meshes = [];

    function applyCamera() {
      var st = Math.sin(orbit.phi);
      camera.position.set(
        target.x + orbit.radius * st * Math.cos(orbit.theta),
        target.y + orbit.radius * Math.cos(orbit.phi),
        target.z + orbit.radius * st * Math.sin(orbit.theta)
      );
      camera.lookAt(target);
    }

    function resize() {
      var w = canvas.clientWidth || canvas.parentElement.clientWidth || 800;
      var h = canvas.clientHeight || canvas.parentElement.clientHeight || 600;
      if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false);
      }
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    function clearRoot() {
      for (var i = root.children.length - 1; i >= 0; i--) {
        var obj = root.children[i];
        obj.traverse(function (node) {
          if (node.geometry) node.geometry.dispose();
          if (node.material) {
            var mats = Array.isArray(node.material) ? node.material : [node.material];
            mats.forEach(function (m) {
              if (m.map && m.map !== woodMap) m.map.dispose();
              m.dispose();
            });
          }
        });
        root.remove(obj);
      }
      meshes = [];
    }

    var woodMap = null;
    function woodTexture() {
      if (woodMap) return woodMap;
      var sheet = global.document.createElement("canvas");
      sheet.width = 512;
      sheet.height = 512;
      var ctx = sheet.getContext("2d");
      ctx.fillStyle = "#f3e6d0";
      ctx.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 90; i++) {
        var y = (i * 5.6) % 512;
        var dark = i % 7 === 0;
        ctx.strokeStyle = dark ? "rgba(112, 68, 32, 0.55)" : "rgba(150, 98, 52, 0.34)";
        ctx.lineWidth = dark ? 2.2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (var x = 0; x <= 512; x += 24) {
          ctx.lineTo(x, y + Math.sin(x * 0.035 + i) * 3.2);
        }
        ctx.stroke();
      }
      woodMap = new THREE.CanvasTexture(sheet);
      woodMap.wrapS = THREE.RepeatWrapping;
      woodMap.wrapT = THREE.RepeatWrapping;
      woodMap.anisotropy = 4;
      return woodMap;
    }

    function material(color, size) {
      var map = woodTexture().clone();
      map.needsUpdate = true;
      var span = size ? Math.max(size[0], size[1], size[2]) : 800;
      map.repeat.set(Math.max(1, span / 420), Math.max(1, span / 420));
      var tint = hex(color);
      tint.lerp(new THREE.Color("#fff6ea"), 0.62);
      return new THREE.MeshStandardMaterial({
        color: tint,
        map: map,
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(0x000000)
      });
    }

    function addMesh(mesh, explode, partId) {
      mesh.userData.base = mesh.position.clone();
      mesh.userData.explode = new THREE.Vector3(explode[0], explode[1], explode[2]);
      mesh.userData.partId = partId || "";
      root.add(mesh);
      meshes.push(mesh);
    }

    function buildVisual(v) {
      if ((v.partId === "S1" || v.partId === "S2") && model && model.params.showStringers === false) return;
      if (v.kind === "box") {
        var geom = new THREE.BoxGeometry(v.size[0], v.size[1], v.size[2]);
        var mesh = new THREE.Mesh(geom, material(v.color, v.size));
        mesh.position.set(
          v.min[0] + v.size[0] / 2,
          v.min[1] + v.size[1] / 2,
          v.min[2] + v.size[2] / 2
        );
        addMesh(mesh, v.explode, v.partId);
        return;
      }
      if (v.kind === "extrude") {
        if (v.plane === "xy") {
          var geomE = new THREE.ExtrudeGeometry(shapeFrom(v.points), { depth: v.thick, bevelEnabled: false });
          geomE.translate(0, 0, v.z0);
          var meshU = new THREE.Mesh(geomE, material(v.color, [800, 400, v.thick]));
          addMesh(meshU, v.explode, v.partId);
        } else {
          /* Lower stringers: profile points are [z, y], thickness along +X from x0.
             ExtrudeGeometry is XY + depth Z. Flip shape X then rotateY(+90°) so
             world (x,y,z) = (extrude, y, point[0]) with a right-handed matrix. */
          var zy = v.points.map(function (p) { return [-p[0], p[1]]; });
          var geomL = new THREE.ExtrudeGeometry(shapeFrom(zy), { depth: v.thick, bevelEnabled: false });
          geomL.rotateY(Math.PI / 2);
          var meshL = new THREE.Mesh(geomL, material(v.color, [800, 400, v.thick]));
          meshL.position.set(v.x0, 0, 0);
          addMesh(meshL, v.explode, v.partId);
        }
        return;
      }
      if (v.kind === "rail") {
        var from = new THREE.Vector3(v.from[0], v.from[1], v.from[2]);
        var to = new THREE.Vector3(v.to[0], v.to[1], v.to[2]);
        var len = from.distanceTo(to);
        var geomR = new THREE.BoxGeometry(len, v.height, v.width);
        var meshR = new THREE.Mesh(geomR, material(v.color, [len, v.height, v.width]));
        var dir = to.clone().sub(from).normalize();
        var side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
        if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
        side.normalize();
        var up = new THREE.Vector3().crossVectors(side, dir).normalize();
        var basisR = new THREE.Matrix4().makeBasis(dir, up, side);
        meshR.quaternion.setFromRotationMatrix(basisR);
        meshR.position.copy(from).add(to).multiplyScalar(0.5);
        addMesh(meshR, v.explode, v.partId);
      }
    }

    function roomOn(params, key) {
      if (params.showRoom === false) return false;
      return params[key] !== false;
    }

    function buildRoom(m) {
      var p = m.params;
      if (!p.showRoom && p.showFloor === undefined) return;
      var wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e1d8, roughness: 1, side: THREE.DoubleSide });
      var floorMat = new THREE.MeshStandardMaterial({ color: 0xd5d0c8, roughness: 1 });
      if (roomOn(p, "showFloor")) {
        var floor = new THREE.Mesh(new THREE.BoxGeometry(m.room.wallX, 16, m.room.wallZ), floorMat);
        floor.position.set(m.room.wallX / 2, -8, m.room.wallZ / 2);
        addMesh(floor, [0, 0, 0], "floor");
      }
      if (roomOn(p, "showLongWall")) {
        var longWall = new THREE.Mesh(new THREE.BoxGeometry(m.room.wallX, p.totalRise, 18), wallMat);
        longWall.position.set(m.room.wallX / 2, p.totalRise / 2, -9);
        addMesh(longWall, [0, 0, 0], "longWall");
      }
      if (roomOn(p, "showWindowWall")) {
        var winWall = new THREE.Mesh(new THREE.BoxGeometry(18, p.totalRise, m.room.wallZ), wallMat);
        winWall.position.set(-9, p.totalRise / 2, m.room.wallZ / 2);
        addMesh(winWall, [0, 0, 0], "windowWall");
      }
      if (roomOn(p, "showLoft")) {
        var slab = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(400, m.room.wallX - p.wallLength), p.floorThickness, m.room.wallZ),
          new THREE.MeshStandardMaterial({ color: 0xcbbfa8, roughness: 0.9 })
        );
        slab.position.set(
          p.wallLength + (m.room.wallX - p.wallLength) / 2,
          p.totalRise - p.floorThickness / 2,
          m.room.wallZ / 2
        );
        addMesh(slab, [0, 0, 0], "loft");
      }
    }

    function applyExplode() {
      for (var i = 0; i < meshes.length; i++) {
        var mesh = meshes[i];
        mesh.position.copy(mesh.userData.base).addScaledVector(mesh.userData.explode, factor);
      }
    }

    function setModel(next) {
      model = next;
      clearRoot();
      if (!model || model.error) {
        applyCamera();
        return;
      }
      buildRoom(model);
      for (var i = 0; i < model.visuals.length; i++) buildVisual(model.visuals[i]);
      target.set(model.params.wallLength * 0.42, model.landingHeight * 0.8, model.zFirst * 0.35);
      applyExplode();
      applyCamera();
    }

    function setExplode(value) {
      factor = value;
      applyExplode();
    }

    function highlightMatch(key, id) {
      if (!key || !id) return false;
      if (key === "width" || key === "treadThickness" || key === "nosing" || key === "riserSeat") return id === "T1" || id === "T2" || id === "R1" || id === "R2" || id === "L7";
      if (key === "stringerThick" || key === "stringerWidth") return id === "S1" || id === "S2";
      if (key === "landingLength" || key === "landingWidth" || key === "risersToLanding" || key === "landingHeight" || key === "landingLock") return id.charAt(0) === "L" || id === "T2";
      if (key === "handrailHeight" || key === "balusterSize" || key === "maxGap") return id === "H1" || id === "B1" || id === "N1" || id === "N2";
      if (key === "floorThickness") return id === "loft";
      if (key === "totalRise" || key === "wallLength" || key === "totalRisers") return id === "S1" || id === "S2" || id === "T1" || id === "T2";
      return false;
    }

    function setHighlight(key) {
      for (var i = 0; i < meshes.length; i++) {
        var mesh = meshes[i];
        if (!mesh.material || !mesh.material.emissive) continue;
        var on = highlightMatch(key, mesh.userData.partId);
        mesh.material.emissive.set(on ? 0xc2410c : 0x000000);
        mesh.material.emissiveIntensity = on ? 0.45 : 0;
      }
    }

    function capture() {
      var sec = canvas.parentElement;
      var wasHidden = sec && sec.hidden;
      if (wasHidden) sec.hidden = false;
      resize();
      renderer.render(scene, camera);
      var src = renderer.domElement;
      var maxW = 1400;
      var scale = Math.min(1, maxW / Math.max(1, src.width));
      var out = global.document.createElement("canvas");
      out.width = Math.max(1, Math.round(src.width * scale));
      out.height = Math.max(1, Math.round(src.height * scale));
      out.getContext("2d").drawImage(src, 0, 0, out.width, out.height);
      var url = out.toDataURL("image/jpeg", 0.82);
      if (wasHidden) sec.hidden = true;
      return url;
    }

    function resetView() {
      orbit.theta = 0.85;
      orbit.phi = 1.08;
      orbit.radius = 6200;
      applyCamera();
    }

    canvas.addEventListener("pointerdown", function (ev) {
      dragging = true;
      mode = ev.button === 2 || ev.shiftKey ? "pan" : "rot";
      lastX = ev.clientX;
      lastY = ev.clientY;
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointerup", function () { dragging = false; });
    canvas.addEventListener("pointerleave", function () { dragging = false; });
    canvas.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    canvas.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      var dx = ev.clientX - lastX;
      var dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (mode === "rot") {
        orbit.theta -= dx * 0.008;
        orbit.phi = Math.max(0.15, Math.min(1.45, orbit.phi + dy * 0.008));
      } else {
        var right = new THREE.Vector3();
        var up = new THREE.Vector3();
        camera.updateMatrixWorld();
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        var pan = orbit.radius * 0.0011;
        target.addScaledVector(right, -dx * pan);
        target.addScaledVector(up, dy * pan);
      }
      applyCamera();
    });
    canvas.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      orbit.radius = Math.max(1500, Math.min(18000, orbit.radius * (ev.deltaY > 0 ? 1.08 : 0.92)));
      applyCamera();
    }, { passive: false });
    canvas.addEventListener("dblclick", resetView);

    function frame() {
      resize();
      renderer.render(scene, camera);
      global.requestAnimationFrame(frame);
    }
    applyCamera();
    frame();

    return {
      setModel: setModel,
      setExplode: setExplode,
      setHighlight: setHighlight,
      capture: capture,
      resize: resize,
      resetView: resetView
    };
  }

  global.StairScene = { create: createScene, _G: G };
})(typeof self !== "undefined" ? self : this);

// Name: Vector
// ID: jwVector
// Description: 2D vector values: create, combine, rotate and use them for positions.
// By: jwklong, DogeisCut
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jwVector
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("Vector must run unsandboxed.");

  const { BlockType, ArgumentType, TargetType, Cast } = Scratch;
  const vm = Scratch.vm;
  // PenguinMod-only: LEAF shape doesn't exist here, falls back to SQUARE
  const shape = (name) => Scratch.BlockShape?.[name] ?? Scratch.BlockShape?.SQUARE;

  // PenguinMod saves custom values in variables as { customType: true, typeId, serialized }.
  // MistWarp/TurboWarp have no serializer registry, so: provide registerSerializer if missing, write that format via
  // toJSON when the project is saved, and turn saved values back into objects after a project loads.
  const pmTypes = (() => {
    const runtime = Scratch.vm.runtime;
    if (runtime.pmTypesShim) return runtime.pmTypesShim;
    const native = typeof runtime.registerSerializer === "function";
    if (!runtime.serializers) runtime.serializers = {};
    const isSaved = (v) => v && typeof v === "object" && v.customType === true && typeof v.typeId === "string";
    const reviveValue = (v) => {
      if (isSaved(v) && runtime.serializers[v.typeId]) return runtime.serializers[v.typeId].deserialize(v.serialized);
      if (Array.isArray(v) && v.some(isSaved)) return v.map(reviveValue);
      return v;
    };
    const revive = () => {
      for (const target of runtime.targets) {
        for (const variable of Object.values(target.variables)) variable.value = reviveValue(variable.value);
      }
    };
    if (!native) {
      runtime.registerSerializer = (id, serialize, deserialize) => {
        runtime.serializers[id] = { serialize, deserialize };
        revive();
      };
      runtime.on("PROJECT_LOADED", revive);
    }
    const shim = {
      native,
      // call on each custom value class: class.prototype gets toJSON writing PenguinMod's format
      saveable(Class) {
        const plain = Class.prototype.toJSON;
        if (native || (plain && "plain" in plain)) return;
        Class.prototype.toJSON = function () {
          const serializer = runtime.serializers[this.customId];
          return serializer ? { customType: true, typeId: this.customId, serialized: serializer.serialize(this) } : String(this);
        };
        // what JSON.stringify gives in PenguinMod: the class's own toJSON, if it has one
        Class.prototype.toJSON.plain = plain;
      },
    };
    return (runtime.pmTypesShim = shim);
  })();

  // MistWarp/TurboWarp validate projects on load and turn object variable values into "[object Object]"
  // (sb3fix), so the object format above never survives a reload there. So while saving, custom values are
  // written as that same JSON inside a string, and such strings become objects again after a project loads.
  // Guarded separately from the shim so it installs whichever port loads first.
  (() => {
    const runtime = Scratch.vm.runtime;
    if (pmTypes.native || runtime.pmTypesStringSave) return;
    runtime.pmTypesStringSave = true;
    const prefix = '{"customType":true,"typeId":"';
    const encode = (v) => {
      if (Array.isArray(v)) {
        const out = v.map(encode);
        return out.some((x, i) => x !== v[i]) ? out : v;
      }
      const serializer = v && typeof v === "object" && runtime.serializers[v.customId];
      return serializer ? JSON.stringify({ customType: true, typeId: v.customId, serialized: serializer.serialize(v) }) : v;
    };
    const decode = (v) => {
      if (Array.isArray(v)) {
        const out = v.map(decode);
        return out.some((x, i) => x !== v[i]) ? out : v;
      }
      if (typeof v === "string" && v.startsWith(prefix)) {
        try {
          const saved = JSON.parse(v);
          if (runtime.serializers[saved.typeId]) return runtime.serializers[saved.typeId].deserialize(saved.serialized);
        } catch {}
      }
      return v;
    };
    const eachVariable = (fn) => {
      for (const target of runtime.targets) for (const variable of Object.values(target.variables)) fn(variable);
    };
    const toJSON = Scratch.vm.toJSON;
    Scratch.vm.toJSON = function (...args) {
      const changed = [];
      eachVariable((variable) => {
        const encoded = encode(variable.value);
        if (encoded !== variable.value) changed.push([variable, variable.value]);
        variable.value = encoded;
      });
      try {
        return toJSON.apply(this, args);
      } finally {
        for (const [variable, value] of changed) variable.value = value;
      }
    };
    const revive = () => eachVariable((variable) => { variable.value = decode(variable.value); });
    runtime.on("PROJECT_LOADED", revive);
    const register = runtime.registerSerializer;
    runtime.registerSerializer = function (...args) {
      const result = register.apply(this, args);
      revive();
      return result;
    };
  })();

  // Show custom values as their text in reporter bubbles and monitors, like PenguinMod, instead of as JSON.
  (() => {
    const runtime = Scratch.vm.runtime;
    if (pmTypes.native || runtime.pmTypesReport) return;
    runtime.pmTypesReport = true;
    const isCustom = (value) => value && typeof value === "object" && runtime.serializers[value.customId];
    const { visualReport, requestUpdateMonitor } = runtime;
    runtime.visualReport = function (...args) {
      const last = args.length - 1;
      if (isCustom(args[last])) args[last] = String(args[last]);
      return visualReport.apply(this, args);
    };
    runtime.requestUpdateMonitor = function (monitor) {
      const isMap = typeof monitor.get === "function";
      const value = isMap ? monitor.get("value") : monitor.value;
      if (isCustom(value)) monitor = isMap ? monitor.set("value", String(value)) : { ...monitor, value: String(value) };
      return requestUpdateMonitor.call(this, monitor);
    };
  })();

  /**
   * @param {number} x
   * @returns {string}
   */
  function formatNumber(x) {
    if (x >= 1e6) {
      return x.toExponential(4);
    } else {
      x = Math.floor(x * 1000) / 1000;
      return x.toFixed(Math.min(3, (String(x).split(".")[1] || "").length));
    }
  }

  function span(text) {
    let el = document.createElement("span");
    el.innerHTML = text;
    el.style.display = "hidden";
    el.style.whiteSpace = "nowrap";
    el.style.width = "100%";
    el.style.textAlign = "center";
    return el;
  }

  class VectorType {
    customId = "jwVector";

    constructor(x = 0, y = 0) {
      this.x = isNaN(x) ? 0 : x;
      this.y = isNaN(y) ? 0 : y;
    }

    static toVector(x) {
      if (x instanceof VectorType) return x;
      if (x instanceof Array && x.length == 2) return new VectorType(x[0], x[1]);
      if (String(x).split(",")) return new VectorType(Cast.toNumber(String(x).split(",")[0]), Cast.toNumber(String(x).split(",")[1]));
      return new VectorType(0, 0);
    }

    jwArrayHandler() {
      return "Vector";
    }

    toString() {
      return `${this.x},${this.y}`;
    }
    toMonitorContent = () => span(this.toString());

    toReporterContent() {
      let root = document.createElement("div");
      root.style.display = "flex";
      root.style.width = "200px";
      root.style.overflow = "hidden";
      let details = document.createElement("div");
      details.style.display = "flex";
      details.style.flexDirection = "column";
      details.style.justifyContent = "center";
      details.style.width = "100px";
      details.appendChild(span(`<b>X:</b> ${formatNumber(this.x)}`));
      details.appendChild(span(`<b>Y:</b> ${formatNumber(this.y)}`));
      root.appendChild(details);
      let angle = document.createElement("div");
      angle.style.width = "100px";
      let circle = document.createElement("div");
      circle.style.width = "84px";
      circle.style.height = "84px";
      circle.style.margin = "8px";
      circle.style.border = "4px solid black";
      circle.style.borderRadius = "100%";
      circle.style.boxSizing = "border-box";
      circle.style.transform = `rotate(${this.angle}deg)`;
      let line = document.createElement("div");
      line.style.width = "8px";
      line.style.height = "50%";
      line.style.background = "black";
      line.style.position = "absolute";
      line.style.left = "calc(50% - 4px)";
      circle.appendChild(line);
      angle.appendChild(circle);
      root.appendChild(angle);
      return root;
    }

    /** @returns {number} */
    get magnitude() {
      return Math.hypot(this.x, this.y);
    }

    /** @returns {number} */
    get angle() {
      return Math.atan2(this.x, this.y) * (180 / Math.PI);
    }

    toJSON() {
      return {
        x: this.x,
        y: this.y,
      };
    }
  }

  const Vector = {
    Type: VectorType,
    Block: {
      blockType: BlockType.REPORTER,
      blockShape: shape("LEAF"),
      forceOutputType: "Vector",
      disableMonitor: true,
    },
    // PenguinMod-only: typed leaf-shaped input; a text input here ("x,y" or a vector reporter)
    Argument: {
      type: ArgumentType.STRING,
      exemptFromNormalization: true,
    },
  };

  class Extension {
    constructor() {
      vm.jwVector = Vector;
      this.stretches = new WeakMap();
      vm.runtime.registerSerializer(
        "jwVector",
        (v) => [v.x, v.y],
        (v) => new Vector.Type(v[0], v[1])
      );
      pmTypes.saveable(VectorType);
    }

    getInfo() {
      return {
        id: "jwVector",
        name: "Vector",
        color1: "#6babff",
        menuIconURI:
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMCAyMCIgeG1sbnM6Yng9Imh0dHBzOi8vYm94eS1zdmcuY29tIj4KICA8ZWxsaXBzZSBzdHlsZT0ic3Ryb2tlLXdpZHRoOiAycHg7IHBhaW50LW9yZGVyOiBzdHJva2U7IGZpbGw6IHJnYigxMDcsIDE3MSwgMjU1KTsgc3Ryb2tlOiByZ2IoNjksIDEyNiwgMjA0KTsiIGN4PSIxMCIgY3k9IjEwIiByeD0iOSIgcnk9IjkiPjwvZWxsaXBzZT4KICA8cGF0aCBkPSJNIDQuMzUyIDEzLjc2NiBDIDQuMzUyIDE0LjgwNSA1LjE5NCAxNS42NDggNi4yMzUgMTUuNjQ4IEwgMTAgMTUuNjQ4IEMgMTEuMDM5IDE1LjY0OCAxMS44ODIgMTQuODA1IDExLjg4MiAxMy43NjYgTCAxMS44ODIgMTAgQyAxMS44ODIgOC45NTkgMTEuMDM5IDguMTE4IDEwIDguMTE4IEwgNi4yMzUgOC4xMTggQyA1LjE5NCA4LjExOCA0LjM1MiA4Ljk1OSA0LjM1MiAxMCBMIDQuMzUyIDEzLjc2NiBNIDguMTE3IDEzLjc2NiBDIDYuNjY4IDEzLjc2NiA1Ljc2MiAxMi4xOTUgNi40ODcgMTAuOTQyIEMgNi44MjIgMTAuMzU4IDcuNDQzIDEwIDguMTE3IDEwIEMgOS41NjcgMTAgMTAuNDcyIDExLjU2OSA5Ljc0NyAxMi44MjQgQyA5LjQxMSAxMy40MDYgOC43ODkgMTMuNzY2IDguMTE3IDEzLjc2NiBNIDcuMTc2IDkuMDU5IEwgOS4wNTggOS4wNTkgTCA5LjA1OCA1LjI5NCBDIDkuMDU4IDQuNTY5IDguMjczIDQuMTE2IDcuNjQ3IDQuNDc5IEMgNy4zNTUgNC42NDYgNy4xNzYgNC45NTcgNy4xNzYgNS4yOTQgTCA3LjE3NiA5LjA1OSBaIE0gMTAuOTQxIDEwLjk0MiBMIDEwLjk0MSAxMi44MjQgTCAxNC43MDYgMTIuODI0IEMgMTUuNDMxIDEyLjgyNCAxNS44ODMgMTIuMDM5IDE1LjUyMSAxMS40MTIgQyAxNS4zNTIgMTEuMTIxIDE1LjA0MSAxMC45NDIgMTQuNzA2IDEwLjk0MiBMIDEwLjk0MSAxMC45NDIgWiIgc3R5bGU9ImZpbGw6IHJnYigyNTUsIDI1NSwgMjU1KTsiPjwvcGF0aD4KPC9zdmc+",
        blocks: [
          {
            opcode: "newVector",
            text: "new vector x: [X] y: [Y]",
            arguments: {
              X: { type: ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
            },
            ...Vector.Block,
          },
          {
            opcode: "newVectorFromMagnitude",
            text: "new vector magnitude: [X] angle: [Y]",
            arguments: {
              X: { type: ArgumentType.NUMBER, defaultValue: 1 },
              Y: { type: ArgumentType.ANGLE, defaultValue: 0 },
            },
            ...Vector.Block,
          },
          "---",
          {
            opcode: "vectorX",
            text: "[VECTOR] x",
            blockType: BlockType.REPORTER,
            arguments: { VECTOR: Vector.Argument },
          },
          {
            opcode: "vectorY",
            text: "[VECTOR] y",
            blockType: BlockType.REPORTER,
            arguments: { VECTOR: Vector.Argument },
          },
          "---",
          {
            opcode: "add",
            text: "[X] + [Y]",
            arguments: { X: Vector.Argument, Y: Vector.Argument },
            ...Vector.Block,
          },
          {
            opcode: "subtract",
            text: "[X] - [Y]",
            arguments: { X: Vector.Argument, Y: Vector.Argument },
            ...Vector.Block,
          },
          {
            opcode: "multiplyA",
            text: "[X] * [Y]",
            arguments: {
              X: Vector.Argument,
              Y: { type: ArgumentType.NUMBER, defaultValue: 1 },
            },
            ...Vector.Block,
          },
          {
            opcode: "multiplyB",
            text: "[X] * [Y]",
            arguments: { X: Vector.Argument, Y: Vector.Argument },
            ...Vector.Block,
          },
          {
            opcode: "divideA",
            text: "[X] / [Y]",
            arguments: {
              X: Vector.Argument,
              Y: { type: ArgumentType.NUMBER, defaultValue: 1 },
            },
            ...Vector.Block,
          },
          {
            opcode: "divideB",
            text: "[X] / [Y]",
            arguments: { X: Vector.Argument, Y: Vector.Argument },
            ...Vector.Block,
          },
          "---",
          {
            opcode: "magnitude",
            text: "magnitude of [VECTOR]",
            blockType: BlockType.REPORTER,
            arguments: { VECTOR: Vector.Argument },
          },
          {
            opcode: "angle",
            text: "angle of [VECTOR]",
            blockType: BlockType.REPORTER,
            arguments: { VECTOR: Vector.Argument },
          },
          {
            opcode: "normalize",
            text: "normalize [VECTOR]",
            arguments: { VECTOR: Vector.Argument },
            ...Vector.Block,
          },
          {
            opcode: "absolute",
            text: "absolute [VECTOR]",
            arguments: { VECTOR: Vector.Argument },
            ...Vector.Block,
          },
          {
            opcode: "rotate",
            text: "rotate [VECTOR] by [ANGLE]",
            arguments: {
              VECTOR: Vector.Argument,
              ANGLE: { type: ArgumentType.ANGLE, defaultValue: 90 },
            },
            ...Vector.Block,
          },
          {
            opcode: "round",
            text: "[ROUNDING] of [VECTOR]",
            arguments: {
              ROUNDING: { menu: "roundingFunctions" },
              VECTOR: Vector.Argument,
            },
            ...Vector.Block,
          },
          "---",
          {
            opcode: "getPos",
            text: "position",
            extensions: ["colours_motion"],
            filter: [TargetType.SPRITE],
            ...Vector.Block,
          },
          {
            opcode: "setPos",
            text: "set position to [VECTOR]",
            arguments: { VECTOR: Vector.Argument },
            extensions: ["colours_motion"],
            filter: [TargetType.SPRITE],
          },
          "---",
          {
            opcode: "getStretch",
            text: "stretch",
            extensions: ["colours_looks"],
            filter: [TargetType.SPRITE],
            ...Vector.Block,
          },
          {
            opcode: "setStretch",
            text: "set stretch to [VECTOR]",
            arguments: { VECTOR: Vector.Argument },
            extensions: ["colours_looks"],
            filter: [TargetType.SPRITE],
          },
          "---",
          {
            opcode: "getMouse",
            text: "mouse position",
            extensions: ["colours_sensing"],
            ...Vector.Block,
          },
        ],
        menus: {
          roundingFunctions: {
            acceptReporters: false,
            items: [
              { text: "round", value: "round" },
              { text: "ceil", value: "ceil" },
              { text: "floor", value: "floor" },
            ],
          },
        },
      };
    }

    newVector(args) {
      const X = Cast.toNumber(args.X);
      const Y = Cast.toNumber(args.Y);
      return new VectorType(X, Y);
    }

    newVectorFromMagnitude(args) {
      return this.rotate({ VECTOR: new VectorType(0, Cast.toNumber(args.X)), ANGLE: args.Y });
    }

    vectorX(args) {
      return VectorType.toVector(args.VECTOR).x;
    }

    vectorY(args) {
      return VectorType.toVector(args.VECTOR).y;
    }

    add(args) {
      const X = VectorType.toVector(args.X);
      const Y = VectorType.toVector(args.Y);
      return new VectorType(X.x + Y.x, X.y + Y.y);
    }

    subtract(args) {
      const X = VectorType.toVector(args.X);
      const Y = VectorType.toVector(args.Y);
      return new VectorType(X.x - Y.x, X.y - Y.y);
    }

    multiplyA(args) {
      const X = VectorType.toVector(args.X);
      const Y = Cast.toNumber(args.Y);
      return new VectorType(X.x * Y, X.y * Y);
    }

    multiplyB(args) {
      const X = VectorType.toVector(args.X);
      const Y = VectorType.toVector(args.Y);
      return new VectorType(X.x * Y.x, X.y * Y.y);
    }

    divideA(args) {
      const X = VectorType.toVector(args.X);
      const Y = Cast.toNumber(args.Y);
      return new VectorType(X.x / Y, X.y / Y);
    }

    divideB(args) {
      const X = VectorType.toVector(args.X);
      const Y = VectorType.toVector(args.Y);
      return new VectorType(X.x / Y.x, X.y / Y.y);
    }

    magnitude(args) {
      return VectorType.toVector(args.VECTOR).magnitude;
    }

    angle(args) {
      return VectorType.toVector(args.VECTOR).angle;
    }

    normalize(args) {
      const v = VectorType.toVector(args.VECTOR);
      return new VectorType(v.x / v.magnitude, v.y / v.magnitude);
    }

    absolute(args) {
      const v = VectorType.toVector(args.VECTOR);
      return new VectorType(Math.abs(v.x), Math.abs(v.y));
    }

    rotate(args) {
      const v = VectorType.toVector(args.VECTOR);
      const ANGLE = (Cast.toNumber(args.ANGLE) / 180) * -Math.PI;
      const cos = Math.cos(ANGLE);
      const sin = Math.sin(ANGLE);
      return new VectorType(v.x * cos - v.y * sin, v.x * sin + v.y * cos);
    }

    round(args) {
      const v = VectorType.toVector(args.VECTOR);
      const r = Cast.toString(args.ROUNDING);
      switch (r) {
        case "floor":
          return new VectorType(Math.floor(v.x), Math.floor(v.y));
        case "ceil":
          return new VectorType(Math.ceil(v.x), Math.ceil(v.y));
      }
      return new VectorType(Math.round(v.x), Math.round(v.y));
    }

    getPos({}, util) {
      return new Vector.Type(util.target.x, util.target.y);
    }

    setPos({ VECTOR }, util) {
      VECTOR = Vector.Type.toVector(VECTOR);
      util.target.setXY(VECTOR.x, VECTOR.y);
    }

    // clones and duplicated sprites keep the stretch of the sprite they came from, like in PenguinMod
    _rememberStretch(target, stretch) {
      if (!this.stretches.has(target)) {
        const { makeClone, duplicate } = target;
        const copyTo = (copy) => {
          if (copy) this._rememberStretch(copy, this.stretches.get(target));
          return copy;
        };
        target.makeClone = (...args) => copyTo(makeClone.apply(target, args));
        target.duplicate = (...args) => duplicate.apply(target, args).then(copyTo);
      }
      this.stretches.set(target, stretch);
    }

    getStretch({}, util) {
      // PenguinMod-only: sprite stretch. Elsewhere it is remembered but doesn't change how the sprite looks
      return new Vector.Type(...(util.target.stretch ?? this.stretches.get(util.target) ?? [100, 100]));
    }

    setStretch({ VECTOR }, util) {
      VECTOR = Vector.Type.toVector(VECTOR);
      if (typeof util.target.setStretch === "function") util.target.setStretch(VECTOR.x, VECTOR.y);
      else this._rememberStretch(util.target, [VECTOR.x, VECTOR.y]);
    }

    getMouse({}, util) {
      return new Vector.Type(vm.runtime.ioDevices.mouse.getScratchX(), vm.runtime.ioDevices.mouse.getScratchY());
    }
  }

  // PenguinMod converts every input to the type its block declares before running it. Other editors pass
  // inputs as they are, so do the same conversion here. Blocks in "raw" are compiled in PenguinMod, which skips it.
  const matchPenguinModInputs = (extension, raw = []) => {
    const types = { Boolean: "boolean", angle: "number", number: "number", note: "number", string: "string", color: "string", matrix: "string" };
    const { blocks, menus = {} } = extension.getInfo();
    const names = new Set(blocks.filter((block) => block && block.opcode).map((block) => block.func || block.opcode));
    for (const name of names) {
      const run = extension[name];
      if (typeof run !== "function") continue;
      extension[name] = function (args, util, block, ...rest) {
        if (block && block.arguments && !raw.includes(block.opcode)) {
          for (const [key, input] of Object.entries(block.arguments)) {
            const type = types[input.type];
            if (!type || typeof args[key] === type || input.exemptFromNormalization || menus[input.menu]?.variableType) continue;
            args[key] = Scratch.Cast[{ boolean: "toBoolean", number: "toNumber", string: "toString" }[type]](args[key]);
          }
        }
        return run.call(this, args, util, block, ...rest);
      };
    }
    return extension;
  };

  Scratch.extensions.register(matchPenguinModInputs(new Extension()));
})(Scratch);

// Name: Dates
// ID: jwDate
// Description: Date values: now, unix epoch and parsing dates.
// By: jwklong
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jwDate
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("Dates must run unsandboxed.");

  const { BlockType, ArgumentType, Cast } = Scratch;
  const vm = Scratch.vm;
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

  function span(text) {
      let el = document.createElement('span')
      el.innerHTML = text
      el.style.display = 'hidden'
      el.style.whiteSpace = 'nowrap'
      el.style.width = '100%'
      el.style.textAlign = 'center'
      return el
  }

  class DateType {
      customId = "jwDate"

      date = new Date(0)

      constructor(date = new Date(0)) {
          this.date = date
      }

      static from(x) {
          if (x instanceof DateType) return new DateType(x.date)
          if (x instanceof Date) return new DateType(x)
          if (typeof x == 'number' || Number(x) == x) return new DateType(new Date(Number(x)))
          if (typeof x == 'string') return new DateType(new Date(x))
          return new DateType()
      }

      jwArrayHandler() {
          return this.date.toLocaleDateString()
      }

      toString() {
          return this.date.toLocaleString()
      }
      toMonitorContent = () => span(this.toString())

      toReporterContent() {
          let root = document.createElement('div')
          root.style.display = 'flex'
          root.style.flexDirection = 'column'
          root.style.justifyContent = 'center'

          root.appendChild(span(this.date.toLocaleDateString()))
          root.appendChild(span(this.date.toLocaleTimeString()))

          return root
      }
  }

  const jwDate = {
      Type: DateType,
      Block: {
          blockType: BlockType.REPORTER,
          blockShape: shape("TICKET"), // PenguinMod-only shape, SQUARE here
          forceOutputType: "jwDate",
          disableMonitor: true
      },
      // PenguinMod-only: typed ticket-shaped input; a text input here
      Argument: {
          type: ArgumentType.STRING
      }
  }

  class Extension {
      constructor() {
          vm.jwDate = jwDate
          vm.runtime.registerSerializer(
              "jwDate",
              v => v.date.valueOf(),
              v => jwDate.Type.from(v)
          )
          pmTypes.saveable(DateType)
      }

      getInfo() {
          return {
              id: "jwDate",
              name: "Dates",
              color1: "#ff788a",
              blocks: [
                  {
                      opcode: 'now',
                      text: 'now',
                      ...jwDate.Block
                  },
                  {
                      opcode: 'epoch',
                      text: 'unix epoch',
                      ...jwDate.Block
                  },
                  {
                      opcode: 'parse',
                      text: 'parse [INPUT]',
                      arguments: {
                          INPUT: {
                              type: ArgumentType.STRING, // was ArgumentType.String (undefined) in PenguinMod
                              defaultValue: "1/1/1970 01:23",
                              exemptFromNormalization: true
                          }
                      },
                      ...jwDate.Block
                  }
              ],
              menus: {}
          }
      }

      now() {
          return jwDate.Type.from(Date.now())
      }

      epoch() {
          return jwDate.Type.from(0)
      }

      parse({INPUT}) {
          return jwDate.Type.from(INPUT)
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

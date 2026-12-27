// Name: Labels
// ID: jwProto
// Description: Label blocks and placeholders for organising scripts.
// By: RedMan13, jwklong, JeremyGamer13
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jw_proto
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("Labels must run unsandboxed.");
  const { BlockType, ArgumentType } = Scratch;
  const formatMessage = (m) => (typeof m === "string" ? m : m.default);

  class jwProto {
    constructor() {
      this.runtime = Scratch.vm.runtime;
      // PenguinMod-only: PM also registered a compiled version of labelFunction; the JS version below does the same.
    }

    getInfo() {
      return {
        autoLoad: true,
        id: "jwProto",
        name: "Labels",
        color1: "#969696",
        color2: "#6e6e6e",
        blocks: [
          {
            opcode: "labelHat",
            text: formatMessage({ id: "jwProto.blocks.labelHat", default: "// [LABEL]", description: "Label for some unused blocks." }),
            disableMonitor: true,
            blockType: BlockType.HAT,
            arguments: { LABEL: { type: ArgumentType.STRING, defaultValue: "label" } },
          },
          {
            opcode: "labelFunction",
            text: formatMessage({ id: "jwProto.blocks.labelFunction", default: "// [LABEL]", description: "Label for some blocks." }),
            blockType: BlockType.COMMAND,
            branchCount: 1,
            arguments: { LABEL: { type: ArgumentType.STRING, defaultValue: "label" } },
          },
          {
            opcode: "labelCommand",
            text: formatMessage({ id: "jwProto.blocks.labelCommand", default: "// [LABEL]", description: "Label for labeling." }),
            disableMonitor: true,
            blockType: BlockType.COMMAND,
            arguments: { LABEL: { type: ArgumentType.STRING, defaultValue: "label" } },
          },
          {
            opcode: "labelReporter",
            text: formatMessage({ id: "jwProto.blocks.labelReporter", default: "[VALUE] // [LABEL]", description: "Label for a value." }),
            disableMonitor: true,
            blockType: BlockType.REPORTER,
            arguments: {
              LABEL: { type: ArgumentType.STRING, defaultValue: "label" },
              VALUE: { type: ArgumentType.STRING, defaultValue: "value" },
            },
          },
          {
            opcode: "labelBoolean",
            text: formatMessage({ id: "jwProto.blocks.labelBoolean", default: "[VALUE] // [LABEL]", description: "Label for a boolean." }),
            disableMonitor: true,
            blockType: BlockType.BOOLEAN,
            arguments: {
              LABEL: { type: ArgumentType.STRING, defaultValue: "label" },
              VALUE: { type: ArgumentType.BOOLEAN },
            },
          },
          { blockType: BlockType.LABEL, text: "Placeholders" },
          {
            opcode: "placeholderCommand",
            text: formatMessage({ id: "jwProto.blocks.placeholderCommand", default: "...", description: "Placeholder for stack blocks." }),
            blockType: BlockType.COMMAND,
          },
          {
            opcode: "placeholderReporter",
            text: formatMessage({ id: "jwProto.blocks.placeholderReporter", default: "...", description: "Placeholder for a value." }),
            disableMonitor: true,
            allowDropAnywhere: true,
            blockType: BlockType.REPORTER,
          },
          {
            opcode: "placeholderBoolean",
            text: formatMessage({ id: "jwProto.blocks.placeholderBoolean", default: "...", description: "Placeholder for a boolean." }),
            disableMonitor: true,
            blockType: BlockType.BOOLEAN,
          },
        ],
      };
    }

    labelHat() {
      return false;
    }
    labelFunction(_, util) {
      util.startBranch(1, false);
    }
    labelCommand() {
      return;
    }
    labelReporter(args) {
      return args.VALUE;
    }
    labelBoolean(args) {
      return args.VALUE;
    }
    placeholderCommand() {
      return;
    }
    placeholderReporter() {
      return "";
    }
    placeholderBoolean() {
      return false;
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

  Scratch.extensions.register(matchPenguinModInputs(new jwProto()));
})(Scratch);

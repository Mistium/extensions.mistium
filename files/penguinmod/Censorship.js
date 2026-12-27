// Name: Censorship
// ID: profanityAPI
// Description: Remove profanity from text using the PurgoMalum API.
// By: TheShovel
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/theshovel_profanity
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("Censorship must run unsandboxed.");

  const BlockType = Scratch.BlockType;
  const ArgumentType = Scratch.ArgumentType;
  const Cast = Scratch.Cast;
  const scratchFetch = (...args) => (Scratch.fetch ? Scratch.fetch(...args) : fetch(...args));

  class profanityAPI {
    getInfo() {
      return {
        id: "profanityAPI",
        name: "Censorship",
        blocks: [
          {
            opcode: "checkProfanity",
            blockType: BlockType.REPORTER,
            disableMonitor: false,
            text: "remove profanity from [TEXT]",
            arguments: {
              TEXT: {
                type: ArgumentType.STRING,
                defaultValue: "Hello, I love pizza!",
              },
            },
          },
        ],
      };
    }

    checkProfanity({ TEXT }) {
      const text = encodeURIComponent(Cast.toString(TEXT));
      return scratchFetch(`https://www.purgomalum.com/service/plain?text=${text}`)
        .then((r) => r.text())
        .catch(() => "");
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

  Scratch.extensions.register(matchPenguinModInputs(new profanityAPI()));
})(Scratch);

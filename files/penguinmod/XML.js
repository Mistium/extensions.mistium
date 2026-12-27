// Name: XML
// ID: jwXml
// Description: Generate and read XML.
// By: jwklong
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jw_xml
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("XML must run unsandboxed.");
  const BlockType = Scratch.BlockType;
  const ArgumentType = Scratch.ArgumentType;

  // Elements in this document never run scripts, load images or fire event handlers, unlike ones made in the page
  const inertDocument = document.implementation.createHTMLDocument("");

  class Extension {
      getInfo() {
          return {
              id: "jwXml",
              name: "XML",
              color1: "#ffbb3d",
              color2: "#cc9837",
              blocks: [
                  {
                      opcode: 'createNewXML',
                      text: "generate xml [ROOT] with:",
                      arguments: {
                          ROOT: {
                              type: ArgumentType.STRING,
                              defaultValue: "root"
                          }
                      },
                      blockType: BlockType.CONDITIONAL
                  },
                  {
                      opcode: 'addText',
                      text: "add text [TEXT]",
                      arguments: {
                          TEXT: {
                              type: ArgumentType.STRING,
                              defaultValue: "foo"
                          }
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'addChild',
                      text: "add child [CHILD]",
                      arguments: {
                          CHILD: {}
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'addAttribute',
                      text: "add attribute [ATT] as [TEXT]",
                      arguments: {
                          ATT: {
                              type: ArgumentType.STRING,
                              defaultValue: "foo"
                          },
                          TEXT: {
                              type: ArgumentType.STRING,
                              defaultValue: "bar"
                          }
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'generated',
                      text: "xml generated",
                      blockType: BlockType.REPORTER
                  },
                  {
                      opcode: 'clear',
                      text: "clear (ADVANCED)",
                      blockType: BlockType.COMMAND
                  },
                  "---",
                  {
                      opcode: 'getChild',
                      text: "get child [NUM] from [XML]",
                      arguments: {
                          NUM: {
                              type: ArgumentType.NUMBER,
                              defaultValue: 1
                          }
                      },
                      blockType: BlockType.REPORTER
                  },
                  {
                      opcode: 'getNamed',
                      text: "get element [STR] from [XML]",
                      arguments: {
                          STR: {
                              type: ArgumentType.STRING,
                              defaultValue: "element"
                          }
                      },
                      blockType: BlockType.REPORTER
                  },
                  {
                      opcode: 'getAttr',
                      text: "get attribute [ATT] from [XML]",
                      arguments: {
                          ATT: {
                              type: ArgumentType.STRING,
                              defaultValue: "attribute"
                          }
                      },
                      blockType: BlockType.REPORTER
                  }
              ]
          };
      }

      xmlsInGeneration = []

      _XMLToString(xml) {
          return xml.outerHTML
      }

      _StringToXML(str) {
          return new DOMParser().parseFromString(str, 'application/xml').firstChild;
      }

      createNewXML({ROOT}, util) {
          this.xmlsInGeneration.unshift(inertDocument.createElement(ROOT))
          util.startBranch(1, false)
      }

      addText({TEXT}) {
          this.xmlsInGeneration[0].append(TEXT)
      }

      addChild({CHILD}) {
          CHILD = this._StringToXML(CHILD)
          this.xmlsInGeneration[0].appendChild(CHILD)
      }

      addAttribute({ATT, TEXT}) {
          this.xmlsInGeneration[0].setAttribute(ATT, TEXT)
      }

      generated() {
          try {
              return this._XMLToString(this.xmlsInGeneration[0])
          } catch {
              return ""
          }
      }

      clear() {
          this.xmlsInGeneration.shift()
      }

      getChild({NUM, XML}) {
          try {
              NUM -= 1
              XML = this._StringToXML(XML)
              return ((typeof XML.childNodes[NUM]) !== 'string' ? this._XMLToString(XML.childNodes[NUM]) : XML.childNodes[NUM]) || ""
          } catch {
              return ""
          }
      }

      getNamed({STR, XML}) {
          try {
              XML = this._StringToXML(XML)
              return this._XMLToString(Array.from(XML.children).find((el) => el.localName == STR)) || ""
          } catch {
              return ""
          }
      }

      getAttr({ATT, XML}) {
          try {
              XML = this._StringToXML(XML)
              return XML.getAttribute(ATT) || ""
          } catch {
              return ""
          }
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

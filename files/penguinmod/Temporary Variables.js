// Name: Temporary Variables
// ID: tempVars
// Description: Variables that only exist in the current thread.
// By: RedMan13, JeremyGamer13
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/gsa_tempVars
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("Temporary Variables must run unsandboxed.");
  const BlockType = Scratch.BlockType;
  const ArgumentType = Scratch.ArgumentType;
  const Cast = Scratch.Cast;

  /**
   * Class
   * @constructor
   */
  class tempVars {
      constructor() {
          /**
           * The runtime instantiating this block package.
           * @type {runtime}
           */
          this.runtime = Scratch.vm.runtime;
      }

      getThreadVars (thread) {
          if (!thread.tempVars) {
              thread.tempVars = Object.create(null);
          }
          return thread.tempVars;
      }

      /**
       * @returns {object} metadata for this extension and its blocks.
       */
      getInfo () {
          return {
              id: 'tempVars',
              name: 'Temporary Variables',
              color1: '#0069c2',
              color2: '#0060B4',
              color3: '#0060B4',
              blocks: [
                  {
                      opcode: 'setVariable',
                      text: 'set [name] to [value]',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          },
                          value: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Value'
                          }
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'changeVariable',
                      text: 'change [name] by [value]',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          },
                          value: {
                              type: ArgumentType.NUMBER,
                              defaultValue: '1'
                          }
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'getVariable',
                      text: 'get [name]',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          }
                      },
                      allowDropAnywhere: true,
                      blockType: BlockType.REPORTER
                  },
                  '---',
                  {
                      opcode: 'deleteVariable',
                      text: 'delete [name]',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          }
                      },
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'deleteAllVariables',
                      text: 'delete all variables',
                      blockType: BlockType.COMMAND
                  },
                  {
                      opcode: 'variableExists',
                      text: 'variable [name] exists?',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          }
                      },
                      disableMonitor: true,
                      blockType: BlockType.BOOLEAN
                  },
                  {
                      opcode: 'allVariables',
                      text: 'current variables',
                      arguments: {
                          name: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          }
                      },
                      disableMonitor: true,
                      blockType: BlockType.REPORTER
                  },
                  '---',
                  {
                      opcode: 'forEachTempVar',
                      text: 'for each [NAME] in [REPEAT]',
                      branchCount: 1,
                      blockType: BlockType.LOOP,
                      arguments: {
                          NAME: {
                              type: ArgumentType.STRING,
                              defaultValue: 'Variable'
                          },
                          REPEAT: {
                              type: ArgumentType.NUMBER,
                              defaultValue: 10
                          }
                      }
                  }
              ]
          };
      }
      /**
       * This function is used for any compiled blocks in the extension if they exist.
       * Data in this function is given to the IR & JS generators.
       * Data must be valid otherwise errors may occur.
       * @returns {object} functions that create data for compiled blocks.
       * @deprecated nolonger in use as all of this is now inside the compiler
       */
      getCompileInfoOld() {
          return {
              ir: {
                  forEachTempVar: (generator, block) => {
                      generator.analyzeLoop();
                      return {
                          kind: 'stack',
                          name: generator.descendInputOfBlock(block, 'NAME'),
                          repeat: generator.descendInputOfBlock(block, 'REPEAT'),
                          do: generator.descendSubstack(block, 'SUBSTACK')
                      };
                  }
              },
              js: {
                  forEachTempVar: (node, compiler, imports) => {
                      const index = compiler.localVariables.next();
                      const name = compiler.localVariables.next();
                      const inputName = compiler.descendInput(node.name).asString();
                      const realName = `('threadVar_' + ${inputName})`;
                      compiler.source += `var ${index} = 0; `;
                      compiler.source += `var ${name} = ${realName}; `;
                      compiler.source += `while (${index} < ${compiler.descendInput(node.repeat).asNumber()}) { `;
                      compiler.source += `${index}++; `;
                      compiler.source += `if (!thread.tempVars) { `;
                      compiler.source += `thread.tempVars = {}; `;
                      compiler.source += `}\n`;
                      compiler.source += `thread.tempVars[${name}] = ${index};\n`;
                      compiler.descendStack(node.do, new imports.Frame(true));
                      compiler.yieldLoop();
                      compiler.source += '}\n';
                  }
              }
          }
      }

      setVariable (args, util) {
          const tempVars = this.getThreadVars(util.thread);
          const name = `threadVar_${args.name}`;
          tempVars[name] = args.value;
      }

      changeVariable (args, util) {
          const tempVars = this.getThreadVars(util.thread);
          const name = `threadVar_${args.name}`;
          const oldNum = Number(tempVars[name]);
          const newNum = oldNum + args.value;
          if (!oldNum) {
              tempVars[name] = Number(args.value);
              return;
          }
          tempVars[name] = newNum;
      }

      getVariable (args, util) {
          const tempVars = this.getThreadVars(util.thread);
          const name = `threadVar_${args.name}`;
          const value = tempVars[name];
          if (!value) return '';
          return value;
      }

      deleteVariable (args, util) {
          const tempVars = this.getThreadVars(util.thread);
          const name = `threadVar_${args.name}`;
          if (!(name in tempVars)) return;
          delete tempVars[name];
      }
    
      deleteAllVariables (_, util) {
          // resets the vars
          util.thread.tempVars = Object.create(null);
      }
    
      variableExists (args, util) {
          const tempVars = this.getThreadVars(util.thread);
          const name = `threadVar_${args.name}`;
          return (name in tempVars);
      }

      allVariables (_, util) {
          const tempVars = this.getThreadVars(util.thread);
          const keys = Object.keys(tempVars);
          const mapped = keys.map(name => name.replace('threadVar_', ''));
          return JSON.stringify(mapped);
      }

      forEachTempVar (args, util) {
          // compiled blocks need an interpreter version
          // for edge activated hats
          const count = Cast.toNumber(args.REPEAT);
          const name = Cast.toString(args.NAME);
          // Initialize loop
          if (typeof util.stackFrame.loopCounter === 'undefined') {
              util.stackFrame.loopCounter = count;
          }
          // Only execute once per frame.
          // When the branch finishes, `repeat` will be executed again and
          // the second branch will be taken, yielding for the rest of the frame.
          // Decrease counter
          util.stackFrame.loopCounter--;
          // If we still have some left, start the branch.
          if (util.stackFrame.loopCounter >= 0) {
              const i = (count - (util.stackFrame.loopCounter)) - 1;
              this.setVariable({ name: name, value: i + 1 }, util);
              util.startBranch(1, true);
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

  Scratch.extensions.register(matchPenguinModInputs(new tempVars()));
})(Scratch);

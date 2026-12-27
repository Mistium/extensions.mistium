// Name: Permissions
// ID: JgPermissionBlocks
// Description: Deprecated PenguinMod project permission requests.
// By: JeremyGamer13
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jg_permissions
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
"use strict";
if (!Scratch.extensions.unsandboxed) throw new Error("Permissions must run unsandboxed.");

const { BlockType, ArgumentType, Cast } = Scratch;
const formatMessage = (m) => typeof m === "string" ? m : m.default;

// PenguinMod-only: PenguinMod's (deprecated) project permission manager. Nothing is gated by these permissions
// outside PenguinMod, so this keeps its permission list for the menus and grants every request.
const ProjectPermissionManager = {
    permissions: {
        javascript: true,
        camera: true,
        allWebsites: true,
        cameraPictures: true,
        scratchSignIn: true,

        limitedWebsites: {}
    },
    RequestPermission: () => true,
    RequestAllPermissions: () => true
};

/**
 * Class for Permission blocks
 * @constructor
 */
class JgPermissionBlocks {
    constructor() {
        const runtime = Scratch.vm.runtime;
        /**
         * The runtime instantiating this block package.
         * @type {Runtime}
         */
        this.runtime = runtime;
    }

    /**
     * @returns {object} metadata for this extension and its blocks.
     */
    getInfo() {
        return {
            id: 'JgPermissionBlocks',
            name: 'Permissions',
            color1: '#00C4FF',
            color2: '#0093FF',
            blocks: [
                {
                    blockType: BlockType.LABEL,
                    text: "This extension is deprecated."
                },
                // tw says deleting menu elements is unsafe
                // blocks below this are hidden
                { hideFromPalette: true, opcode: 'requestPermission', text: 'request [PERMISSION] permission', disableMonitor: false, blockType: BlockType.BOOLEAN, arguments: { PERMISSION: { type: ArgumentType.STRING, menu: 'permissions', defaultValue: "javascript" } } },
                { hideFromPalette: true, opcode: 'requestPermission2', text: 'request [PERMISSION] permission', disableMonitor: false, blockType: BlockType.BOOLEAN, arguments: { PERMISSION: { type: ArgumentType.STRING, menu: 'permissions2' } } },
                { hideFromPalette: true, opcode: 'requestAllPermission', text: 'request all permissions', disableMonitor: false, blockType: BlockType.BOOLEAN },
                { hideFromPalette: true, opcode: 'requestSitePermission', text: 'request permission to show [URL]', disableMonitor: false, blockType: BlockType.BOOLEAN, arguments: { URL: { type: ArgumentType.STRING, defaultValue: "https://www.example.com" } } },
            ],
            menus: {
                // tw says deleting menu elements is unsafe
                // menus below this are hidden
                permissions: "fetchPermissionsList",
                permissions2: "fetchPermissionsList2"
            }
        };
    }

    fetchPermissionsList() {
        return Object.getOwnPropertyNames(ProjectPermissionManager.permissions).filter(name => typeof ProjectPermissionManager.permissions[name] === "boolean").map(permissionName => ({
            text: permissionName,
            value: permissionName
        }));
    }

    fetchPermissionsList2() {
        // tw says deleting menu elements is unsafe
        return Object.getOwnPropertyNames(ProjectPermissionManager.permissions).filter(name => typeof ProjectPermissionManager.permissions[name] === "boolean").filter(name => name !== "javascript").map(permissionName => ({
            text: permissionName,
            value: permissionName
        }));
    }

    requestPermission(args) {
        const permission = args.PERMISSION;
        if (ProjectPermissionManager.permissions[permission] == true) return true;
        return ProjectPermissionManager.RequestPermission(permission);
    }
    requestPermission2(args) {
        // tw says deleting menu elements is unsafe
        const permission = args.PERMISSION;
        if (ProjectPermissionManager.permissions[permission] == true) return true;
        return ProjectPermissionManager.RequestPermission(permission);
    }
    requestAllPermission() {
        return ProjectPermissionManager.RequestAllPermissions();
    }
    requestSitePermission(args) {
        const site = args.URL;
        if (ProjectPermissionManager.permissions.limitedWebsites[site] == true) return true;
        return ProjectPermissionManager.RequestPermission("limitedWebsite", site);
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

Scratch.extensions.register(matchPenguinModInputs(new JgPermissionBlocks()));
})(Scratch);

// Name: XML
// ID: jwXML
// Description: Create, edit and parse XML nodes.
// By: jwklong
// Credits: fast-xml-parser by NaturalIntelligence
// Needs: Array (jwArray)
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/jwXML
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
(function (Scratch) {
  "use strict";
  if (!Scratch.extensions.unsandboxed) throw new Error("XML must run unsandboxed.");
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

  // fast-xml-parser (MIT), https://github.com/NaturalIntelligence/fast-xml-parser/blob/master/lib/fxparser.min.js
  // bundled as in PenguinMod; its UMD wrapper writes to the local `module`.
  const fxp = (() => {
    const module = { exports: {} };
    const exports = module.exports;
    !function(t,e){"object"==typeof exports&&"object"==typeof module?module.exports=e():"function"==typeof define&&define.amd?define([],e):"object"==typeof exports?exports.XMLParser=e():t.XMLParser=e()}(this,(()=>(()=>{"use strict";var t={d:(e,r)=>{for(var n in r)t.o(r,n)&&!t.o(e,n)&&Object.defineProperty(e,n,{enumerable:!0,get:r[n]})},o:(t,e)=>Object.prototype.hasOwnProperty.call(t,e),r:t=>{"undefined"!=typeof Symbol&&Symbol.toStringTag&&Object.defineProperty(t,Symbol.toStringTag,{value:"Module"}),Object.defineProperty(t,"__esModule",{value:!0})}},e={};t.r(e),t.d(e,{default:()=>J});var r={preserveOrder:!1,attributeNamePrefix:"@_",attributesGroupName:!1,textNodeName:"#text",ignoreAttributes:!0,removeNSPrefix:!1,allowBooleanAttributes:!1,parseTagValue:!0,parseAttributeValue:!1,trimValues:!0,cdataPropName:!1,numberParseOptions:{hex:!0,leadingZeros:!0,eNotation:!0},tagValueProcessor:function(t,e){return e},attributeValueProcessor:function(t,e){return e},stopNodes:[],alwaysCreateTextNode:!1,isArray:function(){return!1},commentPropName:!1,unpairedTags:[],processEntities:!0,htmlEntities:!1,ignoreDeclaration:!1,ignorePiTags:!1,transformTagName:!1,transformAttributeName:!1,updateTag:function(t,e,r){return t},captureMetaData:!1},n=":A-Za-z_\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD",i=new RegExp("^["+n+"]["+n+"\\-.\\d\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$");function a(t,e){for(var r=[],n=e.exec(t);n;){var i=[];i.startIndex=e.lastIndex-n[0].length;for(var a=n.length,o=0;o<a;o++)i.push(n[o]);r.push(i),n=e.exec(t)}return r}var o,s=function(t){return!(null==i.exec(t))};o="function"!=typeof Symbol?"@@xmlMetadata":Symbol("XML Node Metadata");var l=function(){function t(t){this.tagname=t,this.child=[],this[":@"]={}}var e=t.prototype;return e.add=function(t,e){var r;"__proto__"===t&&(t="#__proto__"),this.child.push(((r={})[t]=e,r))},e.addChild=function(t,e){var r,n;"__proto__"===t.tagname&&(t.tagname="#__proto__"),t[":@"]&&Object.keys(t[":@"]).length>0?this.child.push(((r={})[t.tagname]=t.child,r[":@"]=t[":@"],r)):this.child.push(((n={})[t.tagname]=t.child,n)),void 0!==e&&(this.child[this.child.length-1][o]={startIndex:e})},t.getMetaDataSymbol=function(){return o},t}(),u=function(){function t(t){this.suppressValidationErr=!t}var e=t.prototype;return e.readDocType=function(t,e){var r={};if("O"!==t[e+3]||"C"!==t[e+4]||"T"!==t[e+5]||"Y"!==t[e+6]||"P"!==t[e+7]||"E"!==t[e+8])throw new Error("Invalid Tag instead of DOCTYPE");e+=9;for(var n=1,i=!1,a=!1;e<t.length;e++)if("<"!==t[e]||a)if(">"===t[e]){if(a?"-"===t[e-1]&&"-"===t[e-2]&&(a=!1,n--):n--,0===n)break}else"["===t[e]?i=!0:t[e];else{if(i&&d(t,"!ENTITY",e)){e+=7;var o,s=void 0,l=this.readEntityExp(t,e+1,this.suppressValidationErr);o=l[0],s=l[1],e=l[2],-1===s.indexOf("&")&&(r[o]={regx:RegExp("&"+o+";","g"),val:s})}else if(i&&d(t,"!ELEMENT",e))e+=8,e=this.readElementExp(t,e+1).index;else if(i&&d(t,"!ATTLIST",e))e+=8;else if(i&&d(t,"!NOTATION",e))e+=9,e=this.readNotationExp(t,e+1,this.suppressValidationErr).index;else{if(!d(t,"!--",e))throw new Error("Invalid DOCTYPE");a=!0}n++}if(0!==n)throw new Error("Unclosed DOCTYPE");return{entities:r,i:e}},e.readEntityExp=function(t,e){e=f(t,e);for(var r="";e<t.length&&!/\s/.test(t[e])&&'"'!==t[e]&&"'"!==t[e];)r+=t[e],e++;if(h(r),e=f(t,e),!this.suppressValidationErr){if("SYSTEM"===t.substring(e,e+6).toUpperCase())throw new Error("External entities are not supported");if("%"===t[e])throw new Error("Parameter entities are not supported")}var n=this.readIdentifierVal(t,e,"entity");return e=n[0],[r,n[1],--e]},e.readNotationExp=function(t,e){e=f(t,e);for(var r="";e<t.length&&!/\s/.test(t[e]);)r+=t[e],e++;!this.suppressValidationErr&&h(r),e=f(t,e);var n=t.substring(e,e+6).toUpperCase();if(!this.suppressValidationErr&&"SYSTEM"!==n&&"PUBLIC"!==n)throw new Error('Expected SYSTEM or PUBLIC, found "'+n+'"');e+=n.length,e=f(t,e);var i=null,a=null;if("PUBLIC"===n){var o=this.readIdentifierVal(t,e,"publicIdentifier");if(e=o[0],i=o[1],'"'===t[e=f(t,e)]||"'"===t[e]){var s=this.readIdentifierVal(t,e,"systemIdentifier");e=s[0],a=s[1]}}else if("SYSTEM"===n){var l=this.readIdentifierVal(t,e,"systemIdentifier");if(e=l[0],a=l[1],!this.suppressValidationErr&&!a)throw new Error("Missing mandatory system identifier for SYSTEM notation")}return{notationName:r,publicIdentifier:i,systemIdentifier:a,index:--e}},e.readIdentifierVal=function(t,e,r){var n="",i=t[e];if('"'!==i&&"'"!==i)throw new Error('Expected quoted string, found "'+i+'"');for(e++;e<t.length&&t[e]!==i;)n+=t[e],e++;if(t[e]!==i)throw new Error("Unterminated "+r+" value");return[++e,n]},e.readElementExp=function(t,e){e=f(t,e);for(var r="";e<t.length&&!/\s/.test(t[e]);)r+=t[e],e++;if(!this.suppressValidationErr&&!s(r))throw new Error('Invalid element name: "'+r+'"');var n="";if("E"===t[e=f(t,e)]&&d(t,"MPTY",e))e+=4;else if("A"===t[e]&&d(t,"NY",e))e+=2;else if("("===t[e]){for(e++;e<t.length&&")"!==t[e];)n+=t[e],e++;if(")"!==t[e])throw new Error("Unterminated content model")}else if(!this.suppressValidationErr)throw new Error('Invalid Element Expression, found "'+t[e]+'"');return{elementName:r,contentModel:n.trim(),index:e}},e.readAttlistExp=function(t,e){e=f(t,e);for(var r="";e<t.length&&!/\s/.test(t[e]);)r+=t[e],e++;h(r),e=f(t,e);for(var n="";e<t.length&&!/\s/.test(t[e]);)n+=t[e],e++;if(!h(n))throw new Error('Invalid attribute name: "'+n+'"');e=f(t,e);var i="";if("NOTATION"===t.substring(e,e+8).toUpperCase()){if(i="NOTATION","("!==t[e=f(t,e+=8)])throw new Error("Expected '(', found \""+t[e]+'"');e++;for(var a=[];e<t.length&&")"!==t[e];){for(var o="";e<t.length&&"|"!==t[e]&&")"!==t[e];)o+=t[e],e++;if(!h(o=o.trim()))throw new Error('Invalid notation name: "'+o+'"');a.push(o),"|"===t[e]&&(e++,e=f(t,e))}if(")"!==t[e])throw new Error("Unterminated list of notations");e++,i+=" ("+a.join("|")+")"}else{for(;e<t.length&&!/\s/.test(t[e]);)i+=t[e],e++;if(!this.suppressValidationErr&&!["CDATA","ID","IDREF","IDREFS","ENTITY","ENTITIES","NMTOKEN","NMTOKENS"].includes(i.toUpperCase()))throw new Error('Invalid attribute type: "'+i+'"')}e=f(t,e);var s="";if("#REQUIRED"===t.substring(e,e+8).toUpperCase())s="#REQUIRED",e+=8;else if("#IMPLIED"===t.substring(e,e+7).toUpperCase())s="#IMPLIED",e+=7;else{var l=this.readIdentifierVal(t,e,"ATTLIST");e=l[0],s=l[1]}return{elementName:r,attributeName:n,attributeType:i,defaultValue:s,index:e}},t}(),f=function(t,e){for(;e<t.length&&/\s/.test(t[e]);)e++;return e};function d(t,e,r){for(var n=0;n<e.length;n++)if(e[n]!==t[r+n+1])return!1;return!0}function h(t){if(s(t))return t;throw new Error("Invalid entity name "+t)}const g=/^[-+]?0x[a-fA-F0-9]+$/,p=/^([\-\+])?(0*)([0-9]*(\.[0-9]*)?)$/,c={hex:!0,leadingZeros:!0,decimalPoint:".",eNotation:!0};const v=/^([-+])?(0*)(\d*(\.\d*)?[eE][-\+]?\d+)$/;function m(t,e){(null==e||e>t.length)&&(e=t.length);for(var r=0,n=Array(e);r<e;r++)n[r]=t[r];return n}var x=function(t){var e;this.options=t,this.currentNode=null,this.tagsNodeStack=[],this.docTypeEntities={},this.lastEntities={apos:{regex:/&(apos|#39|#x27);/g,val:"'"},gt:{regex:/&(gt|#62|#x3E);/g,val:">"},lt:{regex:/&(lt|#60|#x3C);/g,val:"<"},quot:{regex:/&(quot|#34|#x22);/g,val:'"'}},this.ampEntity={regex:/&(amp|#38|#x26);/g,val:"&"},this.htmlEntities={space:{regex:/&(nbsp|#160);/g,val:" "},cent:{regex:/&(cent|#162);/g,val:"¢"},pound:{regex:/&(pound|#163);/g,val:"£"},yen:{regex:/&(yen|#165);/g,val:"¥"},euro:{regex:/&(euro|#8364);/g,val:"€"},copyright:{regex:/&(copy|#169);/g,val:"©"},reg:{regex:/&(reg|#174);/g,val:"®"},inr:{regex:/&(inr|#8377);/g,val:"₹"},num_dec:{regex:/&#([0-9]{1,7});/g,val:function(t,e){return String.fromCodePoint(Number.parseInt(e,10))}},num_hex:{regex:/&#x([0-9a-fA-F]{1,6});/g,val:function(t,e){return String.fromCodePoint(Number.parseInt(e,16))}}},this.addExternalEntities=b,this.parseXml=I,this.parseTextData=E,this.resolveNameSpace=N,this.buildAttributesMap=T,this.isItStopNode=S,this.replaceEntitiesValue=A,this.readStopNodeData=D,this.saveTextToParentTag=O,this.addChild=w,this.ignoreAttributesFn="function"==typeof(e=this.options.ignoreAttributes)?e:Array.isArray(e)?function(t){for(var r,n=function(t,e){var r="undefined"!=typeof Symbol&&t[Symbol.iterator]||t["@@iterator"];if(r)return(r=r.call(t)).next.bind(r);if(Array.isArray(t)||(r=function(t,e){if(t){if("string"==typeof t)return m(t,e);var r={}.toString.call(t).slice(8,-1);return"Object"===r&&t.constructor&&(r=t.constructor.name),"Map"===r||"Set"===r?Array.from(t):"Arguments"===r||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?m(t,e):void 0}}(t))||e&&t&&"number"==typeof t.length){r&&(t=r);var n=0;return function(){return n>=t.length?{done:!0}:{done:!1,value:t[n++]}}}throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.")}(e);!(r=n()).done;){var i=r.value;if("string"==typeof i&&t===i)return!0;if(i instanceof RegExp&&i.test(t))return!0}}:function(){return!1}};function b(t){for(var e=Object.keys(t),r=0;r<e.length;r++){var n=e[r];this.lastEntities[n]={regex:new RegExp("&"+n+";","g"),val:t[n]}}}function E(t,e,r,n,i,a,o){if(void 0!==t&&(this.options.trimValues&&!n&&(t=t.trim()),t.length>0)){o||(t=this.replaceEntitiesValue(t));var s=this.options.tagValueProcessor(e,t,r,i,a);return null==s?t:typeof s!=typeof t||s!==t?s:this.options.trimValues||t.trim()===t?M(t,this.options.parseTagValue,this.options.numberParseOptions):t}}function N(t){if(this.options.removeNSPrefix){var e=t.split(":"),r="/"===t.charAt(0)?"/":"";if("xmlns"===e[0])return"";2===e.length&&(t=r+e[1])}return t}var y=new RegExp("([^\\s=]+)\\s*(=\\s*(['\"])([\\s\\S]*?)\\3)?","gm");function T(t,e,r){if(!0!==this.options.ignoreAttributes&&"string"==typeof t){for(var n=a(t,y),i=n.length,o={},s=0;s<i;s++){var l=this.resolveNameSpace(n[s][1]);if(!this.ignoreAttributesFn(l,e)){var u=n[s][4],f=this.options.attributeNamePrefix+l;if(l.length)if(this.options.transformAttributeName&&(f=this.options.transformAttributeName(f)),"__proto__"===f&&(f="#__proto__"),void 0!==u){this.options.trimValues&&(u=u.trim()),u=this.replaceEntitiesValue(u);var d=this.options.attributeValueProcessor(l,u,e);o[f]=null==d?u:typeof d!=typeof u||d!==u?d:M(u,this.options.parseAttributeValue,this.options.numberParseOptions)}else this.options.allowBooleanAttributes&&(o[f]=!0)}}if(!Object.keys(o).length)return;if(this.options.attributesGroupName){var h={};return h[this.options.attributesGroupName]=o,h}return o}}var I=function(t){t=t.replace(/\r\n?/g,"\n");for(var e=new l("!xml"),r=e,n="",i="",a=new u(this.options.processEntities),o=0;o<t.length;o++)if("<"===t[o])if("/"===t[o+1]){var s=P(t,">",o,"Closing Tag is not closed."),f=t.substring(o+2,s).trim();if(this.options.removeNSPrefix){var d=f.indexOf(":");-1!==d&&(f=f.substr(d+1))}this.options.transformTagName&&(f=this.options.transformTagName(f)),r&&(n=this.saveTextToParentTag(n,r,i));var h=i.substring(i.lastIndexOf(".")+1);if(f&&-1!==this.options.unpairedTags.indexOf(f))throw new Error("Unpaired tag can not be used as closing tag: </"+f+">");var g=0;h&&-1!==this.options.unpairedTags.indexOf(h)?(g=i.lastIndexOf(".",i.lastIndexOf(".")-1),this.tagsNodeStack.pop()):g=i.lastIndexOf("."),i=i.substring(0,g),r=this.tagsNodeStack.pop(),n="",o=s}else if("?"===t[o+1]){var p=C(t,o,!1,"?>");if(!p)throw new Error("Pi Tag is not closed.");if(n=this.saveTextToParentTag(n,r,i),this.options.ignoreDeclaration&&"?xml"===p.tagName||this.options.ignorePiTags);else{var c=new l(p.tagName);c.add(this.options.textNodeName,""),p.tagName!==p.tagExp&&p.attrExpPresent&&(c[":@"]=this.buildAttributesMap(p.tagExp,i,p.tagName)),this.addChild(r,c,i,o)}o=p.closeIndex+1}else if("!--"===t.substr(o+1,3)){var v=P(t,"--\x3e",o+4,"Comment is not closed.");if(this.options.commentPropName){var m,x=t.substring(o+4,v-2);n=this.saveTextToParentTag(n,r,i),r.add(this.options.commentPropName,[(m={},m[this.options.textNodeName]=x,m)])}o=v}else if("!D"===t.substr(o+1,2)){var b=a.readDocType(t,o);this.docTypeEntities=b.entities,o=b.i}else if("!["===t.substr(o+1,2)){var E=P(t,"]]>",o,"CDATA is not closed.")-2,N=t.substring(o+9,E);n=this.saveTextToParentTag(n,r,i);var y,T=this.parseTextData(N,r.tagname,i,!0,!1,!0,!0);null==T&&(T=""),this.options.cdataPropName?r.add(this.options.cdataPropName,[(y={},y[this.options.textNodeName]=N,y)]):r.add(this.options.textNodeName,T),o=E+2}else{var I=C(t,o,this.options.removeNSPrefix),w=I.tagName,A=I.rawTagName,O=I.tagExp,S=I.attrExpPresent,D=I.closeIndex;this.options.transformTagName&&(w=this.options.transformTagName(w)),r&&n&&"!xml"!==r.tagname&&(n=this.saveTextToParentTag(n,r,i,!1));var M=r;M&&-1!==this.options.unpairedTags.indexOf(M.tagname)&&(r=this.tagsNodeStack.pop(),i=i.substring(0,i.lastIndexOf("."))),w!==e.tagname&&(i+=i?"."+w:w);var V=o;if(this.isItStopNode(this.options.stopNodes,i,w)){var F="";if(O.length>0&&O.lastIndexOf("/")===O.length-1)"/"===w[w.length-1]?(w=w.substr(0,w.length-1),i=i.substr(0,i.length-1),O=w):O=O.substr(0,O.length-1),o=I.closeIndex;else if(-1!==this.options.unpairedTags.indexOf(w))o=I.closeIndex;else{var _=this.readStopNodeData(t,A,D+1);if(!_)throw new Error("Unexpected end of "+A);o=_.i,F=_.tagContent}var k=new l(w);w!==O&&S&&(k[":@"]=this.buildAttributesMap(O,i,w)),F&&(F=this.parseTextData(F,w,i,!0,S,!0,!0)),i=i.substr(0,i.lastIndexOf(".")),k.add(this.options.textNodeName,F),this.addChild(r,k,i,V)}else{if(O.length>0&&O.lastIndexOf("/")===O.length-1){"/"===w[w.length-1]?(w=w.substr(0,w.length-1),i=i.substr(0,i.length-1),O=w):O=O.substr(0,O.length-1),this.options.transformTagName&&(w=this.options.transformTagName(w));var j=new l(w);w!==O&&S&&(j[":@"]=this.buildAttributesMap(O,i,w)),this.addChild(r,j,i,V),i=i.substr(0,i.lastIndexOf("."))}else{var U=new l(w);this.tagsNodeStack.push(r),w!==O&&S&&(U[":@"]=this.buildAttributesMap(O,i,w)),this.addChild(r,U,i,V),r=U}n="",o=D}}else n+=t[o];return e.child};function w(t,e,r,n){this.options.captureMetaData||(n=void 0);var i=this.options.updateTag(e.tagname,r,e[":@"]);!1===i||("string"==typeof i?(e.tagname=i,t.addChild(e,n)):t.addChild(e,n))}var A=function(t){if(this.options.processEntities){for(var e in this.docTypeEntities){var r=this.docTypeEntities[e];t=t.replace(r.regx,r.val)}for(var n in this.lastEntities){var i=this.lastEntities[n];t=t.replace(i.regex,i.val)}if(this.options.htmlEntities)for(var a in this.htmlEntities){var o=this.htmlEntities[a];t=t.replace(o.regex,o.val)}t=t.replace(this.ampEntity.regex,this.ampEntity.val)}return t};function O(t,e,r,n){return t&&(void 0===n&&(n=0===e.child.length),void 0!==(t=this.parseTextData(t,e.tagname,r,!1,!!e[":@"]&&0!==Object.keys(e[":@"]).length,n))&&""!==t&&e.add(this.options.textNodeName,t),t=""),t}function S(t,e,r){var n="*."+r;for(var i in t){var a=t[i];if(n===a||e===a)return!0}return!1}function P(t,e,r,n){var i=t.indexOf(e,r);if(-1===i)throw new Error(n);return i+e.length-1}function C(t,e,r,n){void 0===n&&(n=">");var i=function(t,e,r){var n;void 0===r&&(r=">");for(var i="",a=e;a<t.length;a++){var o=t[a];if(n)o===n&&(n="");else if('"'===o||"'"===o)n=o;else if(o===r[0]){if(!r[1])return{data:i,index:a};if(t[a+1]===r[1])return{data:i,index:a}}else"\t"===o&&(o=" ");i+=o}}(t,e+1,n);if(i){var a=i.data,o=i.index,s=a.search(/\s/),l=a,u=!0;-1!==s&&(l=a.substring(0,s),a=a.substring(s+1).trimStart());var f=l;if(r){var d=l.indexOf(":");-1!==d&&(u=(l=l.substr(d+1))!==i.data.substr(d+1))}return{tagName:l,tagExp:a,closeIndex:o,attrExpPresent:u,rawTagName:f}}}function D(t,e,r){for(var n=r,i=1;r<t.length;r++)if("<"===t[r])if("/"===t[r+1]){var a=P(t,">",r,e+" is not closed");if(t.substring(r+2,a).trim()===e&&0==--i)return{tagContent:t.substring(n,r),i:a};r=a}else if("?"===t[r+1])r=P(t,"?>",r+1,"StopNode is not closed.");else if("!--"===t.substr(r+1,3))r=P(t,"--\x3e",r+3,"StopNode is not closed.");else if("!["===t.substr(r+1,2))r=P(t,"]]>",r,"StopNode is not closed.")-2;else{var o=C(t,r,">");o&&((o&&o.tagName)===e&&"/"!==o.tagExp[o.tagExp.length-1]&&i++,r=o.closeIndex)}}function M(t,e,r){if(e&&"string"==typeof t){var n=t.trim();return"true"===n||"false"!==n&&function(t,e={}){if(e=Object.assign({},c,e),!t||"string"!=typeof t)return t;let r=t.trim();if(void 0!==e.skipLike&&e.skipLike.test(r))return t;if("0"===t)return 0;if(e.hex&&g.test(r))return function(t){if(parseInt)return parseInt(t,16);if(Number.parseInt)return Number.parseInt(t,16);if(window&&window.parseInt)return window.parseInt(t,16);throw new Error("parseInt, Number.parseInt, window.parseInt are not supported")}(r);if(-1!==r.search(/.+[eE].+/))return function(t,e,r){if(!r.eNotation)return t;const n=e.match(v);if(n){let i=n[1]||"";const a=-1===n[3].indexOf("e")?"E":"e",o=n[2],s=i?t[o.length+1]===a:t[o.length]===a;return o.length>1&&s?t:1!==o.length||!n[3].startsWith(`.${a}`)&&n[3][0]!==a?r.leadingZeros&&!s?(e=(n[1]||"")+n[3],Number(e)):t:Number(e)}return t}(t,r,e);{const i=p.exec(r);if(i){const a=i[1]||"",o=i[2];let s=(n=i[3])&&-1!==n.indexOf(".")?("."===(n=n.replace(/0+$/,""))?n="0":"."===n[0]?n="0"+n:"."===n[n.length-1]&&(n=n.substring(0,n.length-1)),n):n;const l=a?"."===t[o.length+1]:"."===t[o.length];if(!e.leadingZeros&&(o.length>1||1===o.length&&!l))return t;{const n=Number(r),i=String(n);if(0===n||-0===n)return n;if(-1!==i.search(/[eE]/))return e.eNotation?n:t;if(-1!==r.indexOf("."))return"0"===i||i===s||i===`${a}${s}`?n:t;let l=o?s:r;return o?l===i||a+l===i?n:t:l===i||l===a+i?n:t}}return t}var n}(t,r)}return void 0!==t?t:""}var V=l.getMetaDataSymbol();function F(t,e){return _(t,e)}function _(t,e,r){for(var n,i={},a=0;a<t.length;a++){var o,s=t[a],l=k(s);if(o=void 0===r?l:r+"."+l,l===e.textNodeName)void 0===n?n=s[l]:n+=""+s[l];else{if(void 0===l)continue;if(s[l]){var u=_(s[l],e,o),f=U(u,e);void 0!==s[V]&&(u[V]=s[V]),s[":@"]?j(u,s[":@"],o,e):1!==Object.keys(u).length||void 0===u[e.textNodeName]||e.alwaysCreateTextNode?0===Object.keys(u).length&&(e.alwaysCreateTextNode?u[e.textNodeName]="":u=""):u=u[e.textNodeName],void 0!==i[l]&&i.hasOwnProperty(l)?(Array.isArray(i[l])||(i[l]=[i[l]]),i[l].push(u)):e.isArray(l,o,f)?i[l]=[u]:i[l]=u}}}return"string"==typeof n?n.length>0&&(i[e.textNodeName]=n):void 0!==n&&(i[e.textNodeName]=n),i}function k(t){for(var e=Object.keys(t),r=0;r<e.length;r++){var n=e[r];if(":@"!==n)return n}}function j(t,e,r,n){if(e)for(var i=Object.keys(e),a=i.length,o=0;o<a;o++){var s=i[o];n.isArray(s,r+"."+s,!0,!0)?t[s]=[e[s]]:t[s]=e[s]}}function U(t,e){var r=e.textNodeName,n=Object.keys(t).length;return 0===n||!(1!==n||!t[r]&&"boolean"!=typeof t[r]&&0!==t[r])}var L={allowBooleanAttributes:!1,unpairedTags:[]};function Y(t){return" "===t||"\t"===t||"\n"===t||"\r"===t}function R(t,e){for(var r=e;e<t.length;e++)if("?"!=t[e]&&" "!=t[e]);else{var n=t.substr(r,e-r);if(e>5&&"xml"===n)return G("InvalidXml","XML declaration allowed only at the start of the document.",Q(t,e));if("?"==t[e]&&">"==t[e+1]){e++;break}}return e}function X(t,e){if(t.length>e+5&&"-"===t[e+1]&&"-"===t[e+2]){for(e+=3;e<t.length;e++)if("-"===t[e]&&"-"===t[e+1]&&">"===t[e+2]){e+=2;break}}else if(t.length>e+8&&"D"===t[e+1]&&"O"===t[e+2]&&"C"===t[e+3]&&"T"===t[e+4]&&"Y"===t[e+5]&&"P"===t[e+6]&&"E"===t[e+7]){var r=1;for(e+=8;e<t.length;e++)if("<"===t[e])r++;else if(">"===t[e]&&0==--r)break}else if(t.length>e+9&&"["===t[e+1]&&"C"===t[e+2]&&"D"===t[e+3]&&"A"===t[e+4]&&"T"===t[e+5]&&"A"===t[e+6]&&"["===t[e+7])for(e+=8;e<t.length;e++)if("]"===t[e]&&"]"===t[e+1]&&">"===t[e+2]){e+=2;break}return e}function B(t,e){for(var r="",n="",i=!1;e<t.length;e++){if('"'===t[e]||"'"===t[e])""===n?n=t[e]:n!==t[e]||(n="");else if(">"===t[e]&&""===n){i=!0;break}r+=t[e]}return""===n&&{value:r,index:e,tagClosed:i}}var $=new RegExp("(\\s*)([^\\s=]+)(\\s*=)?(\\s*(['\"])(([\\s\\S])*?)\\5)?","g");function Z(t,e){for(var r=a(t,$),n={},i=0;i<r.length;i++){if(0===r[i][1].length)return G("InvalidAttr","Attribute '"+r[i][2]+"' has no space in starting.",z(r[i]));if(void 0!==r[i][3]&&void 0===r[i][4])return G("InvalidAttr","Attribute '"+r[i][2]+"' is without value.",z(r[i]));if(void 0===r[i][3]&&!e.allowBooleanAttributes)return G("InvalidAttr","boolean attribute '"+r[i][2]+"' is not allowed.",z(r[i]));var o=r[i][2];if(!K(o))return G("InvalidAttr","Attribute '"+o+"' is an invalid name.",z(r[i]));if(n.hasOwnProperty(o))return G("InvalidAttr","Attribute '"+o+"' is repeated.",z(r[i]));n[o]=1}return!0}function q(t,e){if(";"===t[++e])return-1;if("#"===t[e])return function(t,e){var r=/\d/;for("x"===t[e]&&(e++,r=/[\da-fA-F]/);e<t.length;e++){if(";"===t[e])return e;if(!t[e].match(r))break}return-1}(t,++e);for(var r=0;e<t.length;e++,r++)if(!(t[e].match(/\w/)&&r<20)){if(";"===t[e])break;return-1}return e}function G(t,e,r){return{err:{code:t,msg:e,line:r.line||r,col:r.col}}}function K(t){return s(t)}function Q(t,e){var r=t.substring(0,e).split(/\r?\n/);return{line:r.length,col:r[r.length-1].length+1}}function z(t){return t.startIndex+t[1].length}var J=function(){function t(t){this.externalEntities={},this.options=function(t){return Object.assign({},r,t)}(t)}var e=t.prototype;return e.parse=function(t,e){if("string"!=typeof t&&t.toString)t=t.toString();else if("string"!=typeof t)throw new Error("XML data is accepted in String or Bytes[] form.");if(e){!0===e&&(e={});var r=function(t,e){e=Object.assign({},L,e);var r=[],n=!1,i=!1;"\ufeff"===t[0]&&(t=t.substr(1));for(var a=0;a<t.length;a++)if("<"===t[a]&&"?"===t[a+1]){if((a=R(t,a+=2)).err)return a}else{if("<"!==t[a]){if(Y(t[a]))continue;return G("InvalidChar","char '"+t[a]+"' is not expected.",Q(t,a))}var o=a;if("!"===t[++a]){a=X(t,a);continue}var l=!1;"/"===t[a]&&(l=!0,a++);for(var u="";a<t.length&&">"!==t[a]&&" "!==t[a]&&"\t"!==t[a]&&"\n"!==t[a]&&"\r"!==t[a];a++)u+=t[a];if("/"===(u=u.trim())[u.length-1]&&(u=u.substring(0,u.length-1),a--),!s(u))return G("InvalidTag",0===u.trim().length?"Invalid space after '<'.":"Tag '"+u+"' is an invalid name.",Q(t,a));var f=B(t,a);if(!1===f)return G("InvalidAttr","Attributes for '"+u+"' have open quote.",Q(t,a));var d=f.value;if(a=f.index,"/"===d[d.length-1]){var h=a-d.length,g=Z(d=d.substring(0,d.length-1),e);if(!0!==g)return G(g.err.code,g.err.msg,Q(t,h+g.err.line));n=!0}else if(l){if(!f.tagClosed)return G("InvalidTag","Closing tag '"+u+"' doesn't have proper closing.",Q(t,a));if(d.trim().length>0)return G("InvalidTag","Closing tag '"+u+"' can't have attributes or invalid starting.",Q(t,o));if(0===r.length)return G("InvalidTag","Closing tag '"+u+"' has not been opened.",Q(t,o));var p=r.pop();if(u!==p.tagName){var c=Q(t,p.tagStartPos);return G("InvalidTag","Expected closing tag '"+p.tagName+"' (opened in line "+c.line+", col "+c.col+") instead of closing tag '"+u+"'.",Q(t,o))}0==r.length&&(i=!0)}else{var v=Z(d,e);if(!0!==v)return G(v.err.code,v.err.msg,Q(t,a-d.length+v.err.line));if(!0===i)return G("InvalidXml","Multiple possible root nodes found.",Q(t,a));-1!==e.unpairedTags.indexOf(u)||r.push({tagName:u,tagStartPos:o}),n=!0}for(a++;a<t.length;a++)if("<"===t[a]){if("!"===t[a+1]){a=X(t,++a);continue}if("?"!==t[a+1])break;if((a=R(t,++a)).err)return a}else if("&"===t[a]){var m=q(t,a);if(-1==m)return G("InvalidChar","char '&' is not expected.",Q(t,a));a=m}else if(!0===i&&!Y(t[a]))return G("InvalidXml","Extra text at the end",Q(t,a));"<"===t[a]&&a--}return n?1==r.length?G("InvalidTag","Unclosed tag '"+r[0].tagName+"'.",Q(t,r[0].tagStartPos)):!(r.length>0)||G("InvalidXml","Invalid '"+JSON.stringify(r.map((function(t){return t.tagName})),null,4).replace(/\r?\n/g,"")+"' found.",{line:1,col:1}):G("InvalidXml","Start tag expected.",1)}(t,e);if(!0!==r)throw Error(r.err.msg+":"+r.err.line+":"+r.err.col)}var n=new x(this.options);n.addExternalEntities(this.externalEntities);var i=n.parseXml(t);return this.options.preserveOrder||void 0===i?i:F(i,this.options)},e.addEntity=function(t,e){if(-1!==e.indexOf("&"))throw new Error("Entity value can't have '&'");if(-1!==t.indexOf("&")||-1!==t.indexOf(";"))throw new Error("An entity must be set without '&' and ';'. Eg. use '#xD' for '&#xD;'");if("&"===e)throw new Error("An entity with value '&' is not permitted");this.externalEntities[t]=e},t.getMetaDataSymbol=function(){return l.getMetaDataSymbol()},t}();return e})()));
    return module.exports;
  })();

  // Needs: jwArray. Read lazily so this works whichever extension loads first.
  const getArray = () => vm.jwArray;
  const arrayBlock = () => vm.jwArray?.Block ?? { blockType: BlockType.REPORTER, disableMonitor: true };
  const arrayArgument = () => vm.jwArray?.Argument ?? { type: ArgumentType.STRING, defaultValue: "" };

  function span(text) {
    let el = document.createElement("span");
    el.innerText = text;
    el.style.width = "100%";
    return el;
  }

  class XMLType {
    customId = "jwXML";

    /** @type {Array<string | XMLType>} */
    children;

    /** @type {Object<string, string>} */
    attributes;

    /** @type {string} */
    name;

    constructor(name, children = [], attributes = {}) {
      this.name = XMLType.safeName(name);

      this.children = children;
      this.attributes = attributes;
    }

    static toXML(v) {
      if (v instanceof XMLType) return new XMLType(v.name, [...v.children], { ...v.attributes });
      if (v === null || v === undefined) return new XMLType();

      let parsed = XMLType.stringToMultiple(Cast.toString(v)).filter((v) => v instanceof XMLType);
      if (parsed.length > 0) return parsed[0];

      return new XMLType("node", [Cast.toString(v)]);
    }

    static stringToMultiple(v) {
      let parsed = new fxp.default({
        ignoreAttributes: false,
        attributeNamePrefix: "",
        allowBooleanAttributes: true,
        textNodeName: "#text",
        preserveOrder: true,
        ignoreDeclaration: true,
        ignorePiTags: true,
      }).parse(`${v}`);

      let parse = (v) => {
        let output = [];
        for (let item of v) {
          if (item["#text"]) {
            output.push(item["#text"]);
            continue;
          }

          let attributes = {};
          if (item[":@"]) {
            for (let [attr, value] of Object.entries(item[":@"])) {
              attributes[attr] = Cast.toString(value);
            }
          }

          let name;
          for (let key of Object.keys(item)) {
            if (key !== "#text" && key !== ":@") {
              name = key;
              break;
            }
          }

          let children = parse(item[name]);

          output.push(new XMLType(name, children, attributes));
        }
        return output;
      };

      return parse(parsed);
    }

    static forXML(v) {
      if (v instanceof XMLType) return v;
      return Cast.toString(v);
    }

    static safeName(name) {
      name ??= "node";
      return /^[A-z_][A-z0-9_\-:]*$/.exec(name) ? name : "node";
    }

    static safeText(text) {
      return [
        ["&", "&amp;"],
        ["<", "&lt;"],
        [">", "&gt;"],
        ['"', "&quot;"],
        ["'", "&apos;"],
        ["\r\n", "&#10;"],
        ["\n", "&#10;"],
        ["\t", "&#9;"],
      ].reduce((a, b) => a.replaceAll(b[0], b[1]), text);
    }

    static safeDisplayText(text) {
      return ["\r", "\n", "\t"].reduce((a, b) => a.replaceAll(b, ""), text);
    }

    jwArrayHandler() {
      return XMLType.safeText(`<${this.name} />`);
    }

    toString(pretty = false, depth = 0) {
      let output = "\t".repeat(pretty ? depth : 0) + `<${this.name}`;

      for (let [attr, value] of Object.entries(this.attributes)) {
        output += ` ${attr}="${XMLType.safeText(value)}"`;
      }

      if (this.children.length === 0) {
        output += " />";
      } else {
        output += ">" + (pretty ? "\n" : "");
        for (let child of this.children) {
          output +=
            (child instanceof XMLType
              ? child.toString(pretty, depth + 1)
              : "\t".repeat(pretty ? depth + 1 : 0) + XMLType.safeText(child)) + (pretty ? "\n" : "");
        }
        output += "\t".repeat(pretty ? depth : 0) + `</${this.name}>`;
      }

      return output;
    }

    toMonitorContent = () => span(this.toString());

    toReporterContent() {
      const childrenLimit = 50;

      let output = `<${this.name}`;

      for (let [attr, value] of Object.entries(this.attributes)) {
        output += ` ${attr}="${XMLType.safeText(value)}"`;
      }

      if (this.children.length === 0) {
        output += " />";
      } else {
        output += ">\n";

        for (let child of this.children.slice(0, childrenLimit)) {
          output += "\t";
          if (child instanceof XMLType) {
            output += `<${child.name}`;
            for (let [attr, value] of Object.entries(child.attributes)) {
              output += ` ${attr}="${XMLType.safeText(value)}"`;
            }
            if (child.children.length === 0) {
              output += " />";
            } else {
              output += `>...</${child.name}>`;
            }
          } else {
            output += `"${XMLType.safeDisplayText(child)}"`;
          }
          output += "\n";
        }

        if (this.children.length > childrenLimit) {
          output += `\t... (${this.children.length - childrenLimit} nodes)\n`;
        }

        output += `</${this.name}>`;
      }

      return span(output);
    }

    serialize() {
      return {
        name: this.name,
        children: this.children.map((v) => (v instanceof XMLType ? v.serialize() : v)),
        attributes: this.attributes,
      };
    }

    static deserialize(data) {
      return new XMLType(
        data.name,
        data.children.map((v) => (typeof v === "object" && v !== null ? XMLType.deserialize(v) : v)),
        data.attributes
      );
    }
  }
  pmTypes.saveable(XMLType);

  let XML = {
    Type: XMLType,
    Block: {
      blockType: BlockType.REPORTER,
      blockShape: shape("INDENTED"),
      forceOutputType: "jwXML",
      disableMonitor: true,
    },
    Argument: {
      // PenguinMod-only: INDENTED shape + "jwXML" check; a plain text input elsewhere.
      type: ArgumentType.STRING,
      defaultValue: "",
      shape: shape("INDENTED"),
      check: ["jwXML"],
      exemptFromNormalization: true,
    },
    fxp,
  };

  class Extension {
    constructor() {
      vm.jwXML = XML;
      vm.runtime.registerSerializer(
        "jwXML",
        (v) => v.serialize(),
        (v) => XML.Type.deserialize(v)
      );
    }

    getInfo() {
      return {
        id: "jwXML",
        name: "XML",
        color1: "#8dd941",
        menuIconURI:
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMCAyMCI+CiAgPGVsbGlwc2Ugc3R5bGU9InN0cm9rZTogcmdiKDExMiwgMTczLCA1Mik7IGZpbGw6IHJnYigxNDEsIDIxNywgNjUpOyIgY3g9IjEwIiBjeT0iMTAiIHJ4PSI5LjUiIHJ5PSI5LjUiPjwvZWxsaXBzZT4KICA8cGF0aCBkPSJNIDguMjg3IDYuMjE0IEwgNC41IDEzLjc4NiBNIDEyLjA3MyA2LjIxNCBMIDE1Ljg2IDEwIEwgMTIuMDczIDEzLjc4NiIgc3Ryb2tlPSIjZmZmIiBmaWxsPSJub25lIiBzdHlsZT0ic3Ryb2tlLWxpbmVjYXA6IHJvdW5kOyBzdHJva2UtbGluZWpvaW46IHJvdW5kOyBzdHJva2Utd2lkdGg6IDJweDsiPjwvcGF0aD4KPC9zdmc+",
        blocks: [
          {
            opcode: "newNode",
            text: "new node [NAME]",
            arguments: { NAME: { type: ArgumentType.STRING, defaultValue: "name" } },
            ...XML.Block,
          },
          {
            opcode: "parse",
            text: "parse [INPUT] as node",
            arguments: { INPUT: { type: ArgumentType.STRING, defaultValue: "<name />", exemptFromNormalization: true } },
            ...XML.Block,
          },
          {
            opcode: "parseMultiple",
            text: "parse [INPUT] as nodes",
            arguments: { INPUT: { type: ArgumentType.STRING, defaultValue: "<one /><two />", exemptFromNormalization: true } },
            ...arrayBlock(),
          },
          "---",
          {
            opcode: "getName",
            text: "name of [NODE]",
            blockType: BlockType.REPORTER,
            arguments: { NODE: XML.Argument },
          },
          {
            opcode: "setName",
            text: "set name of [NODE] to [NAME]",
            arguments: { NODE: XML.Argument, NAME: { type: ArgumentType.STRING, defaultValue: "name" } },
            ...XML.Block,
          },
          "---",
          {
            opcode: "appendChild",
            text: "append [CHILD] to [NODE]",
            arguments: {
              CHILD: { type: ArgumentType.STRING, defaultValue: "text / node", exemptFromNormalization: true },
              NODE: XML.Argument,
            },
            ...XML.Block,
          },
          {
            opcode: "removeChildren",
            text: "remove children of [NODE]",
            arguments: { NODE: XML.Argument },
            ...XML.Block,
          },
          {
            opcode: "getChildren",
            text: "children of [NODE]",
            arguments: { NODE: XML.Argument },
            ...arrayBlock(),
          },
          {
            opcode: "setChildren",
            text: "set children of [NODE] to [CHILDREN]",
            arguments: { NODE: XML.Argument, CHILDREN: arrayArgument() },
            ...XML.Block,
          },
          "---",
          {
            opcode: "getAttribute",
            text: "attribute [ATTRIBUTE] of [NODE]",
            blockType: BlockType.REPORTER,
            arguments: { ATTRIBUTE: { type: ArgumentType.STRING, defaultValue: "name" }, NODE: XML.Argument },
          },
          {
            opcode: "setAttribute",
            text: "set attribute [ATTRIBUTE] of [NODE] to [VALUE]",
            arguments: {
              ATTRIBUTE: { type: ArgumentType.STRING, defaultValue: "name" },
              NODE: XML.Argument,
              VALUE: { type: ArgumentType.STRING, defaultValue: "value" },
            },
            ...XML.Block,
          },
          {
            opcode: "removeAttribute",
            text: "remove attribute [ATTRIBUTE] of [NODE]",
            arguments: { ATTRIBUTE: { type: ArgumentType.STRING, defaultValue: "name" }, NODE: XML.Argument },
            ...XML.Block,
          },
          {
            opcode: "removeAttributes",
            text: "remove all attributes of [NODE]",
            arguments: { NODE: XML.Argument },
            ...XML.Block,
          },
          {
            opcode: "hasAttribute",
            text: "[NODE] has attribute [ATTRIBUTE]",
            blockType: BlockType.BOOLEAN,
            arguments: { NODE: XML.Argument, ATTRIBUTE: { type: ArgumentType.STRING, defaultValue: "name" } },
          },
          {
            opcode: "getAttributes",
            text: "attributes of [NODE]",
            arguments: { NODE: XML.Argument },
            ...arrayBlock(),
          },
          "---",
          {
            opcode: "toString",
            text: "stringify [NODE] [FORMAT]",
            blockType: BlockType.REPORTER,
            arguments: { NODE: XML.Argument, FORMAT: { menu: "stringifyFormat", defaultValue: "compact" } },
          },
          "---",
          {
            opcode: "validName",
            text: "is [NAME] valid name",
            blockType: BlockType.BOOLEAN,
            arguments: { NAME: { type: ArgumentType.STRING, defaultValue: "name" } },
          },
          {
            opcode: "toStringSafe",
            text: "make [TEXT] XML safe",
            blockType: BlockType.REPORTER,
            arguments: { TEXT: { type: ArgumentType.STRING, defaultValue: "<unsafe>" } },
          },
          {
            opcode: "filterArray",
            text: "elements named [NAME] in [INPUT]",
            blockType: BlockType.REPORTER,
            arguments: { NAME: { type: ArgumentType.STRING, defaultValue: "name" }, INPUT: arrayArgument() },
            ...arrayBlock(),
          },
        ],
        menus: {
          stringifyFormat: {
            acceptReporters: false,
            items: ["compact", "pretty"],
          },
        },
      };
    }

    newNode({ NAME }) {
      NAME = Cast.toString(NAME);

      return new XML.Type(XML.Type.safeName(NAME));
    }

    parse({ INPUT }) {
      return XML.Type.toXML(INPUT);
    }

    parseMultiple({ INPUT }) {
      const jwArray = getArray();
      if (!jwArray) return ""; // Needs jwArray
      if (INPUT instanceof XML.Type) return new jwArray.Type([INPUT], true);
      if (INPUT instanceof jwArray.Type) return new jwArray.Type(INPUT.array.map((v) => XML.Type.toXML(v)), true);

      return new jwArray.Type(XML.Type.stringToMultiple(Cast.toString(INPUT)), true);
    }

    getName({ NODE }) {
      NODE = XML.Type.toXML(NODE);

      return NODE.name;
    }

    setName({ NODE, NAME }) {
      NODE = XML.Type.toXML(NODE);
      NAME = Cast.toString(NAME);

      NODE.name = XML.Type.safeName(NAME);
      return NODE;
    }

    appendChild({ NODE, CHILD }) {
      NODE = XML.Type.toXML(NODE);
      CHILD = XML.Type.forXML(CHILD);

      NODE.children.push(CHILD);
      return NODE;
    }

    removeChildren({ NODE }) {
      NODE = XML.Type.toXML(NODE);

      NODE.children = [];
      return NODE;
    }

    getChildren({ NODE }) {
      const jwArray = getArray();
      if (!jwArray) return ""; // Needs jwArray
      NODE = XML.Type.toXML(NODE);

      return new jwArray.Type(NODE.children, true);
    }

    setChildren({ NODE, CHILDREN }) {
      const jwArray = getArray();
      if (!jwArray) return ""; // Needs jwArray
      NODE = XML.Type.toXML(NODE);
      CHILDREN = jwArray.Type.toArray(CHILDREN).array.map((v) => XML.Type.forXML(v));

      NODE.children = CHILDREN;
      return NODE;
    }

    getAttribute({ NODE, ATTRIBUTE }) {
      NODE = XML.Type.toXML(NODE);
      ATTRIBUTE = Cast.toString(ATTRIBUTE);

      return NODE.attributes[ATTRIBUTE] === undefined ? "" : NODE.attributes[ATTRIBUTE];
    }

    setAttribute({ NODE, ATTRIBUTE, VALUE }) {
      NODE = XML.Type.toXML(NODE);
      ATTRIBUTE = Cast.toString(ATTRIBUTE);
      VALUE = Cast.toString(VALUE);

      if (this.validName({ NAME: ATTRIBUTE })) {
        NODE.attributes[ATTRIBUTE] = VALUE;
      }

      return NODE;
    }

    removeAttribute({ NODE, ATTRIBUTE }) {
      NODE = XML.Type.toXML(NODE);
      ATTRIBUTE = Cast.toString(ATTRIBUTE);

      delete NODE.attributes[ATTRIBUTE];
      return NODE;
    }

    removeAttributes({ NODE }) {
      NODE = XML.Type.toXML(NODE);

      NODE.attributes = {};
      return NODE;
    }

    hasAttribute({ NODE, ATTRIBUTE }) {
      NODE = XML.Type.toXML(NODE);
      ATTRIBUTE = Cast.toString(ATTRIBUTE);

      return NODE.attributes[ATTRIBUTE] !== undefined;
    }

    getAttributes({ NODE }) {
      const jwArray = getArray();
      if (!jwArray) return ""; // Needs jwArray
      NODE = XML.Type.toXML(NODE);

      return new jwArray.Type(Object.keys(NODE.attributes), true);
    }

    toString({ NODE, FORMAT }) {
      NODE = XML.Type.toXML(NODE);

      return NODE.toString(FORMAT === "pretty");
    }

    validName({ NAME }) {
      NAME = Cast.toString(NAME);

      return XML.Type.safeName(NAME) === NAME;
    }

    toStringSafe({ TEXT }) {
      TEXT = Cast.toString(TEXT);

      return XML.Type.safeText(TEXT);
    }

    filterArray({ NAME, INPUT }) {
      const jwArray = getArray();
      if (!jwArray) return ""; // Needs jwArray
      NAME = Cast.toString(NAME);
      INPUT = jwArray.Type.toArray(INPUT);

      if (!this.validName({ NAME })) return new jwArray.Type([], true);
      INPUT.array = INPUT.array.filter((v) => v instanceof XML.Type && v.name === NAME);

      return INPUT;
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

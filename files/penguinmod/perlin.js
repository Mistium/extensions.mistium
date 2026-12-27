// Name: Perlin Noise
// ID: iygPerlin
// Description: Seeded random, Perlin and simplex noise.
// By: Ianyourgod
// Credits: noise code from p5.js, mersenne-twister, simplex-noise by Jonas Wagner
// Original: https://github.com/PenguinMod/PenguinMod-Vm/tree/b57dd370602d2d7b800df7811f8144154e372141/src/extensions/iyg_perlin_noise
// Ported to work outside PenguinMod by Mistium
// License: MPL-2.0
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.

(function (Scratch) {
    'use strict';

    /*
    * Mersenne Twister JS
    * https://en.wikipedia.org/wiki/Mersenne_Twister
    */
    class MersenneTwister {
        constructor(seed = Date.now()) {
            this.N = 624;
            this.M = 397;
            this.MATRIX_A = 0x9908b0df;
            this.UPPER_MASK = 0x80000000;
            this.LOWER_MASK = 0x7fffffff;
            this.mt = new Array(this.N);
            this.mti = this.N + 1;

            this.init_seed(seed);
        }

        init_seed(seed) {
            this.mt[0] = seed >>> 0;
            for (this.mti = 1; this.mti < this.N; this.mti++) {
                const s = this.mt[this.mti - 1] ^ (this.mt[this.mti - 1] >>> 30);
                this.mt[this.mti] =
                    (((((s & 0xffff0000) >>> 16) * 1812433253) << 16) +
                        (s & 0x0000ffff) * 1812433253 +
                        this.mti) >>>
                    0;
            }
        }

        random_incl() {
            let y;
            const mag01 = [0x0, this.MATRIX_A];

            if (this.mti >= this.N) {
                let kk;
                for (kk = 0; kk < this.N - this.M; kk++) {
                    y =
                        (this.mt[kk] & this.UPPER_MASK) |
                        (this.mt[kk + 1] & this.LOWER_MASK);
                    this.mt[kk] =
                        this.mt[kk + this.M] ^ (y >>> 1) ^ mag01[y & 1];
                }
                for (; kk < this.N - 1; kk++) {
                    y =
                        (this.mt[kk] & this.UPPER_MASK) |
                        (this.mt[kk + 1] & this.LOWER_MASK);
                    this.mt[kk] =
                        this.mt[kk + (this.M - this.N)] ^
                        (y >>> 1) ^
                        mag01[y & 1];
                }
                y =
                    (this.mt[this.N - 1] & this.UPPER_MASK) |
                    (this.mt[0] & this.LOWER_MASK);
                this.mt[this.N - 1] =
                    this.mt[this.M - 1] ^ (y >>> 1) ^ mag01[y & 1];
                this.mti = 0;
            }

            y = this.mt[this.mti++];
            y ^= y >>> 11;
            y ^= (y << 7) & 0x9d2c5680;
            y ^= (y << 15) & 0xefc60000;
            y ^= y >>> 18;

            // Scaled to 0-1 with both ends included, like the mersenne-twister package PenguinMod uses
            return (y >>> 0) * (1.0 / 4294967295.0);
        }
    }

    const SimplexNoise = function () { "use strict"; var r = .5 * (Math.sqrt(3) - 1), e = (3 - Math.sqrt(3)) / 6, t = 1 / 6, a = (Math.sqrt(5) - 1) / 4, o = (5 - Math.sqrt(5)) / 20; function i(r) { var e; e = "function" == typeof r ? r : r ? function () { var r = 0, e = 0, t = 0, a = 1, o = (i = 4022871197, function (r) { r = r.toString(); for (var e = 0; e < r.length; e++) { var t = .02519603282416938 * (i += r.charCodeAt(e)); t -= i = t >>> 0, i = (t *= i) >>> 0, i += 4294967296 * (t -= i) } return 2.3283064365386963e-10 * (i >>> 0) }); var i; r = o(" "), e = o(" "), t = o(" "); for (var n = 0; n < arguments.length; n++)(r -= o(arguments[n])) < 0 && (r += 1), (e -= o(arguments[n])) < 0 && (e += 1), (t -= o(arguments[n])) < 0 && (t += 1); return o = null, function () { var o = 2091639 * r + 2.3283064365386963e-10 * a; return r = e, e = t, t = o - (a = 0 | o) } }(r) : Math.random, this.p = n(e), this.perm = new Uint8Array(512), this.permMod12 = new Uint8Array(512); for (var t = 0; t < 512; t++)this.perm[t] = this.p[255 & t], this.permMod12[t] = this.perm[t] % 12 } function n(r) { var e, t = new Uint8Array(256); for (e = 0; e < 256; e++)t[e] = e; for (e = 0; e < 255; e++) { var a = e + ~~(r() * (256 - e)), o = t[e]; t[e] = t[a], t[a] = o } return t } i.prototype = { grad3: new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]), grad4: new Float32Array([0, 1, 1, 1, 0, 1, 1, -1, 0, 1, -1, 1, 0, 1, -1, -1, 0, -1, 1, 1, 0, -1, 1, -1, 0, -1, -1, 1, 0, -1, -1, -1, 1, 0, 1, 1, 1, 0, 1, -1, 1, 0, -1, 1, 1, 0, -1, -1, -1, 0, 1, 1, -1, 0, 1, -1, -1, 0, -1, 1, -1, 0, -1, -1, 1, 1, 0, 1, 1, 1, 0, -1, 1, -1, 0, 1, 1, -1, 0, -1, -1, 1, 0, 1, -1, 1, 0, -1, -1, -1, 0, 1, -1, -1, 0, -1, 1, 1, 1, 0, 1, 1, -1, 0, 1, -1, 1, 0, 1, -1, -1, 0, -1, 1, 1, 0, -1, 1, -1, 0, -1, -1, 1, 0, -1, -1, -1, 0]), noise2D: function (t, a) { var o, i, n = this.permMod12, f = this.perm, s = this.grad3, v = 0, h = 0, l = 0, u = (t + a) * r, d = Math.floor(t + u), p = Math.floor(a + u), M = (d + p) * e, m = t - (d - M), c = a - (p - M); m > c ? (o = 1, i = 0) : (o = 0, i = 1); var y = m - o + e, w = c - i + e, g = m - 1 + 2 * e, A = c - 1 + 2 * e, x = 255 & d, q = 255 & p, D = .5 - m * m - c * c; if (D >= 0) { var S = 3 * n[x + f[q]]; v = (D *= D) * D * (s[S] * m + s[S + 1] * c) } var U = .5 - y * y - w * w; if (U >= 0) { var b = 3 * n[x + o + f[q + i]]; h = (U *= U) * U * (s[b] * y + s[b + 1] * w) } var F = .5 - g * g - A * A; if (F >= 0) { var N = 3 * n[x + 1 + f[q + 1]]; l = (F *= F) * F * (s[N] * g + s[N + 1] * A) } return 70 * (v + h + l) }, noise3D: function (r, e, a) { var o, i, n, f, s, v, h, l, u, d, p = this.permMod12, M = this.perm, m = this.grad3, c = (r + e + a) * (1 / 3), y = Math.floor(r + c), w = Math.floor(e + c), g = Math.floor(a + c), A = (y + w + g) * t, x = r - (y - A), q = e - (w - A), D = a - (g - A); x >= q ? q >= D ? (s = 1, v = 0, h = 0, l = 1, u = 1, d = 0) : x >= D ? (s = 1, v = 0, h = 0, l = 1, u = 0, d = 1) : (s = 0, v = 0, h = 1, l = 1, u = 0, d = 1) : q < D ? (s = 0, v = 0, h = 1, l = 0, u = 1, d = 1) : x < D ? (s = 0, v = 1, h = 0, l = 0, u = 1, d = 1) : (s = 0, v = 1, h = 0, l = 1, u = 1, d = 0); var S = x - s + t, U = q - v + t, b = D - h + t, F = x - l + 2 * t, N = q - u + 2 * t, C = D - d + 2 * t, P = x - 1 + .5, T = q - 1 + .5, _ = D - 1 + .5, j = 255 & y, k = 255 & w, z = 255 & g, B = .6 - x * x - q * q - D * D; if (B < 0) o = 0; else { var E = 3 * p[j + M[k + M[z]]]; o = (B *= B) * B * (m[E] * x + m[E + 1] * q + m[E + 2] * D) } var G = .6 - S * S - U * U - b * b; if (G < 0) i = 0; else { var H = 3 * p[j + s + M[k + v + M[z + h]]]; i = (G *= G) * G * (m[H] * S + m[H + 1] * U + m[H + 2] * b) } var I = .6 - F * F - N * N - C * C; if (I < 0) n = 0; else { var J = 3 * p[j + l + M[k + u + M[z + d]]]; n = (I *= I) * I * (m[J] * F + m[J + 1] * N + m[J + 2] * C) } var K = .6 - P * P - T * T - _ * _; if (K < 0) f = 0; else { var L = 3 * p[j + 1 + M[k + 1 + M[z + 1]]]; f = (K *= K) * K * (m[L] * P + m[L + 1] * T + m[L + 2] * _) } return 32 * (o + i + n + f) }, noise4D: function (r, e, t, i) { var n, f, s, v, h, l, u, d, p, M, m, c, y, w, g, A, x, q = this.perm, D = this.grad4, S = (r + e + t + i) * a, U = Math.floor(r + S), b = Math.floor(e + S), F = Math.floor(t + S), N = Math.floor(i + S), C = (U + b + F + N) * o, P = r - (U - C), T = e - (b - C), _ = t - (F - C), j = i - (N - C), k = 0, z = 0, B = 0, E = 0; P > T ? k++ : z++, P > _ ? k++ : B++, P > j ? k++ : E++, T > _ ? z++ : B++, T > j ? z++ : E++, _ > j ? B++ : E++; var G = P - (l = k >= 3 ? 1 : 0) + o, H = T - (u = z >= 3 ? 1 : 0) + o, I = _ - (d = B >= 3 ? 1 : 0) + o, J = j - (p = E >= 3 ? 1 : 0) + o, K = P - (M = k >= 2 ? 1 : 0) + 2 * o, L = T - (m = z >= 2 ? 1 : 0) + 2 * o, O = _ - (c = B >= 2 ? 1 : 0) + 2 * o, Q = j - (y = E >= 2 ? 1 : 0) + 2 * o, R = P - (w = k >= 1 ? 1 : 0) + 3 * o, V = T - (g = z >= 1 ? 1 : 0) + 3 * o, W = _ - (A = B >= 1 ? 1 : 0) + 3 * o, X = j - (x = E >= 1 ? 1 : 0) + 3 * o, Y = P - 1 + 4 * o, Z = T - 1 + 4 * o, $ = _ - 1 + 4 * o, rr = j - 1 + 4 * o, er = 255 & U, tr = 255 & b, ar = 255 & F, or = 255 & N, ir = .6 - P * P - T * T - _ * _ - j * j; if (ir < 0) n = 0; else { var nr = q[er + q[tr + q[ar + q[or]]]] % 32 * 4; n = (ir *= ir) * ir * (D[nr] * P + D[nr + 1] * T + D[nr + 2] * _ + D[nr + 3] * j) } var fr = .6 - G * G - H * H - I * I - J * J; if (fr < 0) f = 0; else { var sr = q[er + l + q[tr + u + q[ar + d + q[or + p]]]] % 32 * 4; f = (fr *= fr) * fr * (D[sr] * G + D[sr + 1] * H + D[sr + 2] * I + D[sr + 3] * J) } var vr = .6 - K * K - L * L - O * O - Q * Q; if (vr < 0) s = 0; else { var hr = q[er + M + q[tr + m + q[ar + c + q[or + y]]]] % 32 * 4; s = (vr *= vr) * vr * (D[hr] * K + D[hr + 1] * L + D[hr + 2] * O + D[hr + 3] * Q) } var lr = .6 - R * R - V * V - W * W - X * X; if (lr < 0) v = 0; else { var ur = q[er + w + q[tr + g + q[ar + A + q[or + x]]]] % 32 * 4; v = (lr *= lr) * lr * (D[ur] * R + D[ur + 1] * V + D[ur + 2] * W + D[ur + 3] * X) } var dr = .6 - Y * Y - Z * Z - $ * $ - rr * rr; if (dr < 0) h = 0; else { var pr = q[er + 1 + q[tr + 1 + q[ar + 1 + q[or + 1]]]] % 32 * 4; h = (dr *= dr) * dr * (D[pr] * Y + D[pr + 1] * Z + D[pr + 2] * $ + D[pr + 3] * rr) } return 27 * (n + f + s + v + h) } }, i._buildPermutationTable = n, "undefined" != typeof define && define.amd && define(function () { return i }), "undefined" != typeof exports ? exports.SimplexNoise = i : "undefined" != typeof window && (window.SimplexNoise = i), "undefined" != typeof module && (module.exports = i); return i }();

    const BlockType = Scratch.BlockType;
    const ArgumentType = Scratch.ArgumentType;

    class iygPerlin {
        constructor(runtime) {
            this.runtime = runtime;
            this.noise;
            this.seed = 123;
            this.size = 50;
            this.generator = new MersenneTwister(this.seed);
            this.dumbRand = this.dumbSeedRandom.bind(this);
            this.goodRand = this.goodSeedRandom.bind(this);
        }

        getInfo() {
            return {
                id: 'iygPerlin',
                name: 'Perlin Noise',
                color1: '#525252',
                color2: '#636363',
                blocks: [
                    // Hidden
                    {
                        opcode: 'GetNoise',
                        blockType: BlockType.REPORTER,
                        text: 'Get perlin noise with seed [SEED] and octave [OCTAVE] at x [X], y [Y], and z [Z]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            OCTAVE: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 4
                            },
                            X: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Y: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Z: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            }
                        },
                        hideFromPalette: true
                    },
                    // Hidden
                    {
                        opcode: 'GetRandomNoise',
                        blockType: BlockType.REPORTER,
                        text: 'Get noise with seed [SEED] at x [X], y [Y], and z [Z]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            X: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Y: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Z: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            }
                        },
                        hideFromPalette: true
                    },
                    // Hidden
                    {
                        opcode: 'GeneratePerlinNoise',
                        blockType: BlockType.COMMAND,
                        text: 'Pre-generate perlin noise with seed [SEED] and octave [OCTAVE]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            OCTAVE: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 4
                            }
                        },
                        hideFromPalette: true
                    },
                    // Hidden
                    {
                        opcode: 'GenerateRandomNoise',
                        blockType: BlockType.COMMAND,
                        hideFromPalette: true,
                        text: 'Pre-generate seeded noise.',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            SIZE: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 50
                            }
                        },
                    },
                    {
                        opcode: 'getSimplexNoise',
                        blockType: BlockType.REPORTER,
                        text: 'Get simplex noise with seed [SEED] at x [X], y [Y], and z [Z]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            X: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Y: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Z: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            }
                        }
                    },

                    // End of hidden stuff

                    {
                        opcode: 'GetNoiseV2',
                        blockType: BlockType.REPORTER,
                        text: 'Get perlin noise with seed [SEED] and octave [OCTAVE] at x [X], y [Y], and z [Z]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            OCTAVE: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 4
                            },
                            X: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Y: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Z: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            }
                        },
                    },
                    {
                        opcode: 'GetRandomNoiseV2',
                        blockType: BlockType.REPORTER,
                        text: 'Get random noise with seed [SEED] at x [X], y [Y], and z [Z]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            X: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Y: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            },
                            Z: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 0
                            }
                        }
                    },
                    {
                        opcode: 'GeneratePerlinNoiseV2',
                        blockType: BlockType.COMMAND,
                        text: 'Pre-generate perlin noise with seed [SEED] and octave [OCTAVE]',
                        arguments: {
                            SEED: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 123
                            },
                            OCTAVE: {
                                type: ArgumentType.NUMBER,
                                defaultValue: 4
                            }
                        }
                    },
                ]
            };
        }

        goodSeedRandom() {
            this.generator.init_seed(this.seed);
            let result = this.generator.random_incl();
            this.seed = result * 4294967296;
            return result;
        }

        dumbSeedRandom() {
            this.generator.init_seed(this.seed);
            let result = this.generator.random_incl();
            this.seed = (1664525 * this.seed + 1013904223) % 4294967296;
            return result;
        }

        GeneratePerlinNoise(args, util) {
            args.X = 0;
            args.Y = 0;
            args.Z = 0;
            this.GetNoise(args, util);
        }

        GenerateRandomNoise(args, util) {
            let seed = args.SEED;
            let size = args.SIZE;

            if (this.noise == null || seed != this.seed) {
                this.noise = new Array(size);
                this.seed = seed;
                for (let i = 0; i < size; i++) {
                    this.noise[i] = new Array(size);
                    for (let j = 0; j < size; j++) {
                        this.noise[i][j] = new Array(size);
                        for (let k = 0; k < size; k++) {
                            this.noise[i][j][k] = this.dumbSeedRandom();
                        }
                    }
                }
                this.seed = seed;
                this.prev_seed = seed;
                this.size = size;
            }

            if (size > this.size && seed == this.seed) {
                this.seed = this.prev_seed;
                for (let i = this.size; i < size + 1; i++) {
                    this.noise[i] = new Array(size);
                    for (let j = this.size; j < size + 1; j++) {
                        this.noise[i][j] = new Array(size);
                        for (let k = this.size; k < size + 1; k++) {
                            this.noise[i][j][k] = this.dumbSeedRandom();
                        }
                    }
                }
            }
        }

        GetRandomNoise(args, util) {
            let seed = Scratch.Cast.toNumber(args.SEED);
            let x = Scratch.Cast.toNumber(args.X);
            let y = Scratch.Cast.toNumber(args.Y);
            let z = Scratch.Cast.toNumber(args.Z);
            let pre_seed = this.seed;
            this.seed = seed + x + y * 1000 + z * 10000;
            let result = this.dumbSeedRandom();
            this.seed = pre_seed;
            return result;
        }

        generatePerlin(seed, perlin_octaves, rand, x, y, z) {
            let perlin_amp_falloff = 0.5;
            const scaled_cosine = i => 0.5 * (1.0 - Math.cos(i * Math.PI));
            const PERLIN_SIZE = 4095;
            const PERLIN_YWRAPB = 4;
            const PERLIN_YWRAP = 1 << PERLIN_YWRAPB;
            const PERLIN_ZWRAPB = 8;
            const PERLIN_ZWRAP = 1 << PERLIN_ZWRAPB;

            // V1 and V2 use different generators, so the cached table must match both seed and generator
            if (this.perlin == null || seed != this.seed || this.perlinRand !== rand) {
                this.perlinRand = rand;
                this.perlin = new Array(PERLIN_SIZE + 1);
                this.seed = seed;
                for (let i = 0; i < PERLIN_SIZE + 1; i++) {
                    this.perlin[i] = rand();
                }
                this.seed = seed;
            }


            if (x < 0) {
                x = -x;
            }
            if (y < 0) {
                y = -y;
            }
            if (z < 0) {
                z = -z;
            }

            let xi = Math.floor(x),
                yi = Math.floor(y),
                zi = Math.floor(z);
            let xf = x - xi;
            let yf = y - yi;
            let zf = z - zi;
            let rxf, ryf;

            let r = 0;
            let ampl = 0.5;

            let n1, n2, n3;

            for (let o = 0; o < perlin_octaves; o++) {
                let of = xi + (yi << PERLIN_YWRAPB) + (zi << PERLIN_ZWRAPB);

                rxf = scaled_cosine(xf);
                ryf = scaled_cosine(yf);

                n1 = this.perlin[of & PERLIN_SIZE];
                n1 += rxf * (this.perlin[(of + 1) & PERLIN_SIZE] - n1);
                n2 = this.perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
                n2 += rxf * (this.perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n2);
                n1 += ryf * (n2 - n1);

                of += PERLIN_ZWRAP;
                n2 = this.perlin[of & PERLIN_SIZE];
                n2 += rxf * (this.perlin[(of + 1) & PERLIN_SIZE] - n2);
                n3 = this.perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
                n3 += rxf * (this.perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n3);
                n2 += ryf * (n3 - n2);

                n1 += scaled_cosine(zf) * (n2 - n1);

                r += n1 * ampl;
                ampl *= perlin_amp_falloff;
                xi <<= 1;
                xf *= 2;
                yi <<= 1;
                yf *= 2;
                zi <<= 1;
                zf *= 2;

                if (xf >= 1.0) {
                    xi++;
                    xf--;
                }
                if (yf >= 1.0) {
                    yi++;
                    yf--;
                }
                if (zf >= 1.0) {
                    zi++;
                    zf--;
                }
            }
            return r % 1.0;
        }

        GetNoise(args, util) {
            let seed = Scratch.Cast.toNumber(args.SEED);
            let perlin_octaves = ((args.OCTAVE === Infinity) ? 4 : Scratch.Cast.toNumber(args.OCTAVE));
            let x = Scratch.Cast.toNumber(args.X) + .5;
            let y = Scratch.Cast.toNumber(args.Y) + .5;
            let z = Scratch.Cast.toNumber(args.Z) + .5;

            return this.generatePerlin(seed, perlin_octaves, this.dumbRand, x, y, z);
        }

        // ----- V2 -----
        GetNoiseV2(args, util) {
            let seed = Scratch.Cast.toNumber(args.SEED);
            let perlin_octaves = ((args.OCTAVE === Infinity) ? 4 : Scratch.Cast.toNumber(args.OCTAVE));
            let x = Scratch.Cast.toNumber(args.X) + .5;
            let y = Scratch.Cast.toNumber(args.Y) + .5;
            let z = Scratch.Cast.toNumber(args.Z) + .5;

            return this.generatePerlin(seed, perlin_octaves, this.goodRand, x, y, z);
        }

        // ----- V2 -----
        GetRandomNoiseV2(args, util) {
            let seed = Scratch.Cast.toNumber(args.SEED);
            let x = Scratch.Cast.toNumber(args.X);
            let y = Scratch.Cast.toNumber(args.Y);
            let z = Scratch.Cast.toNumber(args.Z);
            let pre_seed = this.seed;
            this.seed = seed + (x * 743) + (y * 942) + (z * 645);
            let result = this.goodSeedRandom.bind(this)();
            this.seed = pre_seed;
            return result;
        }

        // ----- V2 -----
        GeneratePerlinNoiseV2(args, util) {
            args.X = 0;
            args.Y = 0;
            args.Z = 0;
            this.GetNoiseV2(args, util);
        }

        getSimplexNoise(args) {
            const seed = Scratch.Cast.toNumber(args.SEED);
            const x = Scratch.Cast.toNumber(args.X);
            const y = Scratch.Cast.toNumber(args.Y);
            const z = Scratch.Cast.toNumber(args.Z);
            if (this.simplex == null || this.simplexSeed !== seed) {
                const generator = new MersenneTwister(seed);
                this.simplex = new SimplexNoise(generator.random_incl.bind(generator));
                this.simplexSeed = seed;
            }
            return this.simplex.noise3D(x, y, z);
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

    Scratch.extensions.register(matchPenguinModInputs(new iygPerlin()));
})(Scratch);
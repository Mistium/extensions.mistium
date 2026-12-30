import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import vm from 'node:vm';

const script = new vm.Script(readFileSync(new URL('../featured/DiscordBot.js', import.meta.url), 'utf8'));
const response = (status, data, after) => ({
  status, ok: status >= 200 && status < 300,
  headers: { get: name => name === 'retry-after' ? after : null },
  json: async () => {
    if (data === undefined) throw new Error('No JSON');
    return data;
  }
});

function setup(t, reply) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  const runtime = new EventEmitter();
  let bot;
  const calls = [];
  script.runInNewContext({
    AbortController, Date, setTimeout, clearTimeout, clearInterval,
    Scratch: {
      Cast: { toString: String }, vm: { runtime },
      extensions: { register: extension => { bot = extension; } }
    },
    fetch: async (url, options) => {
      calls.push({ url, ...options, time: Date.now() - 1000 });
      return reply(calls.length, options);
    }
  });
  bot.setToken({ TOKEN: 'test' });
  return {
    bot, calls, runtime,
    send: content => bot._apiRequest('/channels/1/messages', { method: 'POST', body: { content } }),
    tick: async (ms = 0) => {
      t.mock.timers.tick(ms);
      await new Promise(resolve => setImmediate(resolve));
    }
  };
}

test('concurrent messages respect the longer cooldown, preserve order and pace sends', async t => {
  const { calls, tick, send } = setup(t, n => n === 1
    ? response(429, { retry_after: 0.25 }, '1') : response(200, { id: n }));
  const pending = Promise.all([send('first'), send('second')]);
  await tick();
  await tick(1099);
  assert.equal(calls.length, 1);
  await tick(1);
  await tick(250);
  assert.deepEqual(await pending, [{ id: 2 }, { id: 3 }]);
  assert.deepEqual(calls.map(c => [c.time, JSON.parse(c.body).content]),
    [[0, 'first'], [1100, 'first'], [1350, 'second']]);
});

test('malformed 429 backs off and stops after one retry, including reads', async t => {
  const { calls, bot, tick } = setup(t, () => response(429));
  const done = assert.rejects(bot._apiRequest('/users/@me'), /rate limit/);
  await tick();
  await tick(1100);
  await done;
  await tick(30000);
  assert.deepEqual(calls.map(c => c.time), [0, 1100]);
});

test('a burst cannot create an unbounded backlog or bypass a long cooldown', async t => {
  const { calls, send, tick } = setup(t, () => response(429, { retry_after: 60 }));
  const pending = Promise.allSettled(Array.from({ length: 100 }, (_, i) => send(i)));
  await tick();
  const results = await pending;
  assert.equal(results.filter(r => /queue full/.test(r.reason)).length, 90);
  assert.equal(results.filter(r => /expired/.test(r.reason)).length, 10);
  await assert.rejects(send('late'), /expired/);
  assert.equal(calls.length, 1);
});

for (const action of ['PROJECT_STOP_ALL', 'RUNTIME_DISPOSED', 'disconnect', 'token']) {
  test(action + ' invalidates a retry and a queued message', async t => {
    const { calls, tick, bot, send, runtime } = setup(t, n => n === 1
      ? response(429, { retry_after: 1 }) : response(200, {}));
    const done = Promise.all([assert.rejects(send('first'), /cancelled/),
      assert.rejects(send('second'), /cancelled/)]);
    await tick();
    if (action === 'token') bot.setToken({ TOKEN: 'replacement' });
    else if (action === 'disconnect') bot.disconnectFromDiscord();
    else runtime.emit(action);
    const next = send('new');
    await tick();
    assert.equal(calls.length, action === 'token' ? 2 : 1);
    await tick(1100);
    await Promise.all([done, next]);
    assert.deepEqual(calls.map(c => JSON.parse(c.body).content), ['first', 'new']);
  });
}

test('ambiguous failures never replay a message or poison the queue', async t => {
  const { send, tick, calls, bot } = setup(t, n => {
    if (n === 1) throw new Error('network');
    return response(n === 2 ? 502 : 204);
  });
  await assert.rejects(send('first'), /network/);
  const next = assert.rejects(send('second'), { status: 502 });
  await tick();
  await tick(250);
  await next;
  assert.equal((await bot._apiRequest('/channels/1/messages/1', { method: 'DELETE' })).success, true);
  assert.equal(calls.length, 3);
});

test('timeout aborts a hung send and expires the backlog', async t => {
  const { send, tick, calls } = setup(t, (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  const done = Promise.all([assert.rejects(send('first'), /aborted/),
    assert.rejects(send('second'), /expired/)]);
  await tick();
  await tick(15000);
  await done;
  assert.equal(calls.length, 1);
});

test('a token change aborts in-flight requests before a pending preflight can finish', async t => {
  const { bot, send, calls, tick } = setup(t, (n, { signal }) => {
    if (n > 2) return response(200, {});
    return new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  });
  const old = bot.rest;
  const done = Promise.all([assert.rejects(send('old'), /aborted/),
    assert.rejects(bot._apiRequest('/users/@me'), /aborted/)]);
  await tick();
  bot.setToken({ TOKEN: 'replacement' });
  assert.equal(calls.length, 2);
  assert.ok(calls.every(c => c.signal.aborted));
  await done;
  assert.equal(old.controllers.size, 0);
  await send('new');
  assert.equal(calls[2].headers.Authorization, 'Bot replacement');
  assert.equal(bot.rest.controllers.size, 0);
});

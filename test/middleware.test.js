const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { app } = require('../server');

test('serves images, reports missing images, and logs requests', async (t) => {
    const name = `test-${process.pid}-${Date.now()}.svg`;
    const imagePath = path.join(__dirname, '..', 'public', 'images', name);
    const image = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
    fs.writeFileSync(imagePath, image, { flag: 'wx' });
    t.after(() => fs.unlinkSync(imagePath));

    const messages = [];
    t.mock.method(console, 'log', message => messages.push(message));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;

    const found = await fetch(`${base}/images/${name}`);
    assert.equal(found.status, 200);
    assert.match(found.headers.get('content-type'), /image\/svg\+xml/);
    assert.equal(await found.text(), image);

    const missing = await fetch(`${base}/images/missing-${name}`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: 'Image not found' });
    assert.ok(messages.includes(`GET /images/${name} 200`));
    assert.ok(messages.includes(`GET /images/missing-${name} 404`));
});

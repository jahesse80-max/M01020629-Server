const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const { MongoClient, ObjectId } = require('mongodb');

test('order and lesson update routes validate and handle database results', async (t) => {
    const previousUri = process.env.MONGODB_URI;
    process.env.MONGODB_URI = 'mongodb://localhost:27017/';
    t.after(() => {
        if (previousUri === undefined) delete process.env.MONGODB_URI;
        else process.env.MONGODB_URI = previousUri;
    });

    let order;
    let update;
    let matched = 1;
    let fail = false;
    const id = '0123456789abcdef01234567';
    t.mock.method(MongoClient.prototype, 'connect', async function() { return this; });
    t.mock.method(MongoClient.prototype, 'db', function() {
        return {
            collection(name) {
                if (name === 'orders') {
                    return {
                        async insertOne(document) {
                            if (fail) throw new Error('Database unavailable');
                            order = document;
                            return { insertedId: new ObjectId(id) };
                        }
                    };
                }
                assert.equal(name, 'Lessons');
                return {
                    async updateOne(filter, changes) {
                        if (fail) throw new Error('Database unavailable');
                        update = { filter, changes };
                        return { matchedCount: matched, modifiedCount: matched };
                    }
                };
            }
        };
    });
    t.mock.method(console, 'error', () => {});

    const { app } = require('../server');
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const send = (path, method, body) => fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const validOrder = { name: 'Jane Smith', phone: '07123456789', items: [{ id, quantity: 2 }] };

    const created = await send('/orders', 'POST', validOrder);
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { id });
    assert.deepEqual(order, validOrder);
    assert.equal((await send('/orders', 'POST', { ...validOrder, phone: 'abc' })).status, 400);
    assert.equal((await send('/orders', 'POST', { ...validOrder, items: [{ id, quantity: 0 }] })).status, 400);

    const updated = await send(`/lessons/${id}`, 'PUT', { Space: 3, Subject: 'Art' });
    assert.equal(updated.status, 200);
    assert.equal(update.filter._id.toHexString(), id);
    assert.deepEqual(update.changes, { $set: { Space: 3, Subject: 'Art' } });
    assert.equal((await send('/lessons/invalid', 'PUT', { Space: 3 })).status, 400);
    assert.equal((await send(`/lessons/${id}`, 'PUT', { _id: id })).status, 400);
    matched = 0;
    assert.equal((await send(`/lessons/${id}`, 'PUT', { Space: 3 })).status, 404);
    fail = true;
    assert.equal((await send('/orders', 'POST', validOrder)).status, 500);
    assert.equal((await send(`/lessons/${id}`, 'PUT', { Space: 3 })).status, 500);
});

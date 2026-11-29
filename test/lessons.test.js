const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const { MongoClient } = require('mongodb');

test('GET /lessons returns lessons and reports database errors', async (t) => {
    const previousUri = process.env.MONGODB_URI;
    process.env.MONGODB_URI = 'mongodb://localhost:27017/';
    t.after(() => {
        if (previousUri === undefined) delete process.env.MONGODB_URI;
        else process.env.MONGODB_URI = previousUri;
    });

    const lessons = [{ Subject: 'Art', Location: 'London', Price: '50', Space: 5 }];
    let fail = false;
    t.mock.method(MongoClient.prototype, 'connect', async function() { return this; });
    t.mock.method(MongoClient.prototype, 'db', function() {
        return {
            collection(name) {
                assert.equal(name, 'Lessons');
                return {
                    find(filter) {
                        assert.deepEqual(filter, {});
                        return {
                            async toArray() {
                                if (fail) throw new Error('Database unavailable');
                                return lessons;
                            }
                        };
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
    const url = `http://127.0.0.1:${server.address().port}/lessons`;

    const success = await fetch(url);
    assert.equal(success.status, 200);
    assert.deepEqual(await success.json(), lessons);

    fail = true;
    const failure = await fetch(url);
    assert.equal(failure.status, 500);
    assert.deepEqual(await failure.json(), { error: 'Failed to retrieve lessons' });
});

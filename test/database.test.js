const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const serverPath = path.resolve(__dirname, '..', 'server.js');
const mongodbPath = require.resolve('mongodb');

function runTest(config, code, direct = false) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mongo-config-test-'));
    try {
        if (config !== null) {
            fs.writeFileSync(path.join(directory, 'config.env'), config);
        }
        const env = { ...process.env, DOTENV_CONFIG_QUIET: 'true' };
        for (const name of Object.keys(env)) {
            if (name.startsWith('MONGODB_')) delete env[name];
        }
        const script = `
            const assert = require('node:assert/strict');
            const { MongoClient } = require(${JSON.stringify(mongodbPath)});
            require(${JSON.stringify(require.resolve('express'))}).application.listen = function () {
                return { close() {} };
            };
            MongoClient.prototype.connect = async function () { return this; };
            MongoClient.prototype.db = function (name) { return { client: this, name }; };
            ${direct ? '' : `const { connectToDatabase } = require(${JSON.stringify(serverPath)});`}
            (async () => { ${code} })();
        `;
        const result = spawnSync(process.execPath, ['-e', script], {
            cwd: directory,
            env,
            encoding: 'utf8'
        });
        assert.ifError(result.error);
        return result;
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

test('reads split credentials from config.env and reuses the client', () => {
    const result = runTest([
        'MONGODB_PREFIX=mongodb://',
        'MONGODB_USERNAME=user@example',
        'MONGODB_PASSWORD=p@ss:word',
        'MONGODB_URL=@localhost:27017/',
        'MONGODB_DATABASE=lessons'
    ].join('\n'), `
        const first = await connectToDatabase();
        const second = await connectToDatabase();
        assert.equal(first.client, second.client);
        assert.equal(first.name, 'lessons');
        assert.equal(first.client.options.credentials.username, 'user@example');
        assert.equal(first.client.options.credentials.password, 'p@ss:word');
    `);
    assert.equal(result.status, 0, result.stderr);
});

test('continues to accept MONGODB_URI', () => {
    const result = runTest('MONGODB_URI=mongodb://localhost:27017/', `
        const db = await connectToDatabase();
        assert.equal(db.name, 'Johann876');
        assert.equal(db.client.options.hosts[0].host, 'localhost');
    `);
    assert.equal(result.status, 0, result.stderr);
});

test('reports incomplete connection settings', () => {
    const result = runTest('MONGODB_PREFIX=mongodb://', `
        await assert.rejects(connectToDatabase(), /Missing: MONGODB_USERNAME, MONGODB_PASSWORD, MONGODB_URL/);
    `);
    assert.equal(result.status, 0, result.stderr);
});

test('reports successful connection when started directly', () => {
    const result = runTest('MONGODB_URI=mongodb://localhost:27017/', `
        process.argv[1] = ${JSON.stringify(serverPath)};
        require('node:module').runMain();
    `, true);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Connected to MongoDB/);
});

test('reports connection failure when started directly', () => {
    const result = runTest(null, `
        process.argv[1] = ${JSON.stringify(serverPath)};
        require('node:module').runMain();
    `, true);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Connection failed:.*Missing:/);
});

test('exits when startup has no database configuration', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'server-start-test-'));
    try {
        const env = { ...process.env, DOTENV_CONFIG_QUIET: 'true', PORT: '0' };
        for (const name of Object.keys(env)) {
            if (name.startsWith('MONGODB_')) delete env[name];
        }
        const result = spawnSync(process.execPath, [serverPath], {
            cwd: directory,
            env,
            encoding: 'utf8',
            timeout: 5000
        });
        assert.ifError(result.error);
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Connection failed:.*Missing:/);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

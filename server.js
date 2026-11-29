require('dotenv').config({ path: './config.env' });
require('dotenv').config();
var express = require('express');
var cors = require('cors');
var path = require('path');
var app = express();
app.use(function(request, response, next) {
    const requestPath = request.path;
    response.on('finish', function() {
        console.log(`${request.method} ${requestPath} ${response.statusCode}`);
    });
    next();
});
app.use(cors());
app.use(express.json());
app.use('/images', express.static(path.join(__dirname, 'public', 'images')));
app.use('/images', function(request, response) {
    response.status(404).json({ error: 'Image not found' });
});
const port = process.env.PORT || 3000;
const { MongoClient, ObjectId } = require('mongodb');

let client;

async function connectToDatabase() {
    if (!client) {
        let mongoUri = process.env.MONGODB_URI;
        if (!mongoUri) {
            const required = ['MONGODB_PREFIX', 'MONGODB_USERNAME', 'MONGODB_PASSWORD', 'MONGODB_URL'];
            const missing = required.filter(name => !process.env[name]);
            if (missing.length) {
                return Promise.reject(new Error(`Set MONGODB_URI or provide all MongoDB connection variables. Missing: ${missing.join(', ')}`));
            }
            mongoUri = process.env.MONGODB_PREFIX +
                encodeURIComponent(process.env.MONGODB_USERNAME) + ':' +
                encodeURIComponent(process.env.MONGODB_PASSWORD) +
                process.env.MONGODB_URL;
        }
        client = new MongoClient(mongoUri);
    }
    await client.connect();
    return client.db(process.env.MONGODB_DATABASE || 'Johann876');
}

app.get('/lessons', async function(request, response) {
    try {
        const db = await connectToDatabase();
        const lessons = await db.collection('Lessons').find({}).toArray();
        response.json(lessons);
    } catch (error) {
        console.error('Failed to retrieve lessons:', error);
        response.status(500).json({ error: 'Failed to retrieve lessons' });
    }
});

app.post('/orders', async function(request, response) {
    const { name, phone, items } = request.body || {};
    if (typeof name !== 'string' || !/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(name) ||
        typeof phone !== 'string' || !/^[0-9]+$/.test(phone) ||
        !Array.isArray(items) || items.length === 0 ||
        !items.every(item => item && typeof item.id === 'string' &&
            /^[0-9a-fA-F]{24}$/.test(item.id) &&
            Number.isSafeInteger(item.quantity) && item.quantity > 0)) {
        return response.status(400).json({ error: 'Invalid order' });
    }

    try {
        const db = await connectToDatabase();
        const result = await db.collection('orders').insertOne({
            name, phone, items: items.map(item => ({ id: item.id, quantity: item.quantity }))
        });
        response.status(201).json({ id: result.insertedId });
    } catch (error) {
        console.error('Failed to save order:', error);
        response.status(500).json({ error: 'Failed to save order' });
    }
});

app.put('/lessons/:id', async function(request, response) {
    const updates = request.body;
    if (!/^[0-9a-fA-F]{24}$/.test(request.params.id) ||
        !updates || typeof updates !== 'object' || Array.isArray(updates) ||
        Object.keys(updates).length === 0 ||
        Object.keys(updates).some(key => key === '_id' || key.startsWith('$') || key.includes('.'))) {
        return response.status(400).json({ error: 'Invalid lesson update' });
    }

    try {
        const db = await connectToDatabase();
        const result = await db.collection('Lessons').updateOne(
            { _id: new ObjectId(request.params.id) },
            { $set: updates }
        );
        if (result.matchedCount === 0) {
            return response.status(404).json({ error: 'Lesson not found' });
        }
        response.json({ matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });
    } catch (error) {
        console.error('Failed to update lesson:', error);
        response.status(500).json({ error: 'Failed to update lesson' });
    }
});

module.exports = { app, connectToDatabase };

if (require.main === module) {
    const server = app.listen(port, function() {
        console.log("App started on port " + port)
    });
    connectToDatabase().then(
        () => console.log('Connected to MongoDB'),
        (error) => {
            console.error('Connection failed:', error.message);
            process.exitCode = 1;
            server.close();
        }
    );
}

require('dotenv').config({ path: './config.env' });
require('dotenv').config();
var express = require('express');
var cors = require('cors');
var app = express();
app.use(cors());
const port = process.env.PORT || 3000;
const { MongoClient } = require('mongodb');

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

module.exports = { connectToDatabase };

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

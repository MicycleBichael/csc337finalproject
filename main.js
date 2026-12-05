const fs = require('fs')
const crypto = require('crypto')
const express = require('express')
const path = require('path')
const app = express()
const {MongoClient} = require('mongodb')

const public_html = path.join(__dirname, 'public_html')

var sessions = new Map();

// Functions
async function checkUser(username, password) {
    let client = new MongoClient('mongodb://localhost:27017');
    await client.connect();
    let db = client.db('glopsite');
    let coll = db.collection('users');
    let hash = crypto.createHash('sha256');
    let hashedPass = hash.update(password).digest('hex');
    let result = await coll.findOne({'username': username, 'password': hashedPass});
    await client.close();
    if(result == null) {
        return null;
    } else {
        let bytes = new Uint8Array(32);
        crypto.getRandomValues(bytes);
        let token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        let creationTime = new Date();
        let session = {'username': username, 'time': creationTime.getTime()};
        sessions.set(token, session);
        return token;
    }
}

// Get Requests - Pages
app.get('', (req, res) => res.redirect('/home'));
app.get('/home', (req, res) => res.sendFile(path.join(public_html, 'home.html')));
app.get('/account', (req, res) => res.sendFile(path.join(public_html, 'account.html')));
app.get('/search', (req, res) => res.sendFile(path.join(public_html, 'search.html')));
app.get('/login', (req, res) => res.sendFile(path.join(public_html, 'login.html')));

// Get Requests - Other Files
app.get('/source.js', (req, res) => res.sendFile(path.join(public_html, 'source.js')))
app.get('/style.css', (req, res) => res.sendFile(path.join(public_html, 'style.css')))
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(public_html, 'favicon.ico')))

// Post Requests
app.post('/lgnaction', express.json(), async (req, res) => {
    let token = await checkUser(req.body.username, req.body.password);
    res.send(token);
})
app.post('/getLoggedUser', express.json(), async (req, res) => {
    if(req.body.token && sessions.has(req.body.token)) {
        res.send(sessions.get(req.body.token));
    } else {
        res.send({});
    }
})

app.listen(8080, () => {
    console.log("Site loaded.");
})
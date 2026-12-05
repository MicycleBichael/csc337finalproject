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

// Get Requests - Data
app.get('/getBooks', async (req, res) => {
    let client = new MongoClient('mongodb://localhost:27017');
    await client.connect();
    let db = client.db('glopsite');
    let coll = db.collection('books');
    let books = await coll.find({}).toArray();
    await client.close();
    res.send(books);
});

app.get('/searchBooks', async (req, res) => {
    let title = req.query.title;
    let author = req.query.author;
    let genre = req.query.genre;
    let filter = {};
    if (title != undefined && typeof title != "string") {
        res.status(400).send("failed");
        return;
    }
    if(author != undefined && typeof author != "string") {
        res.status(400).send("failed");
        return;
    }
    if (genre != undefined && typeof genre != "string") {
        res.status(400).send("failed");
        return;
    }
    if (title) {
        filter.title = title;
    }
    if (author) {
        filter.author = author;
    }
    if (genre) {
        filter.genre = genre;
    }
    let client = new MongoClient('mongodb://localhost:27017');
    await client.connect();
    let db = client.db('glopsite');
    let coll = db.collection('books');
    let books = await coll.find(filter).toArray();
    await client.close();
    res.send(books);
});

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

app.post('/logout', express.json(), (req, res) => {
    if (!req.body) {
        res.status(400).send("failed");
        return;
    }
    let token = req.body.token;
    if (token && sessions.has(token)){
        sessions.delete(token);
        res.send("success");
    } else {
        res.send("failed");
    }
});

app.post('/getCart', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)){
        let session = sessions.get(req.body.token);
        let username = session.username;
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let cart = await coll.find({
            username: username
        }).toArray();
        await client.close();
        res.send(cart);
    } else {
        res.status(401).send("failed");
    }
});

app.post('/removeFromCart', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)){
        let session = sessions.get(req.body.token);
        let username = session.username;
        let bookId = req.body.bookId;
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        await coll.deleteOne({
            username: username, 
            bookId: bookId
        });
        await client.close();
        res.send("success");
    } else {
        res.status(401).send("failed");
    }
});

app.post('/updateCartQuantity', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)){
        let session = sessions.get(req.body.token);
        let username = session.username;
        let bookId = req.body.bookId;
        let quantity = req.body.quantity;
        if (typeof quantity != "number" || quantity < 1 ||
            quantity % 1 != 0){
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        await coll.updateOne({
            username: username,
            bookId: bookId
        }, {
            $set: {quantity: quantity}
        });
        await client.close();
        res.send("success");
    } else {
        res.status(401).send("failed");
    }
});

app.post('/addToCart', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)) {
        let session = sessions.get(req.body.token);
        let username = session.username;
        let bookId = req.body.bookId;
        if (typeof bookId != "number" &&
            typeof bookId != "string") {
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let result = await coll.findOne({
            username: username,
            bookId: bookId
        });
        if (result == null) {
            await coll.insertOne({
                username: username,
                bookId: bookId,
                quantity: 1
            });
        } else {
            await coll.updateOne({
                username: username,
                bookId: bookId
            }, {
                $set: {quantity: result.quantity + 1}
            });
        }
        await client.close();
        res.send("success");
    } else {
        res.status(401).send("failed");
    }
});

app.post('/getOrders', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)) {
        let session = sessions.get(req.body.token);
        let username = session.username;
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('orders');
        let orders = await coll.find({
            username: username
        }).toArray();
        await client.close();
        res.send(orders);
    } else {
        res.status(401).send("failed");
    }
});

app.post('/checkout', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)) {
        let session = sessions.get(req.body.token);
        let username = session.username;
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let books = db.collection('books');
        let orders = db.collection('orders');
        let cart = await coll.find({
            username: username
        }).toArray();
        if (cart.length == 0) {
            await client.close();
            res.status(400).send("failed");
            return;
        }

        // Checkout logic goes here
        let total = 0;
        let items = [];
        
        for ( let i = 0; i < cart.length; i++) {
            let book = await books.findOne({
                bookId: cart[i].bookId
            });
            if  (book == null || typeof book.price != "number" ||
                book.price < 0 || book.price - book.price != 0) {
                await client.close();
                res.status(400).send("failed");
                return;
            }
            total += book.price * cart[i].quantity;

            items.push({
                bookId: cart[i].bookId,
                quantity: cart[i].quantity,
                price: book.price
            });
        }
        await orders.insertOne({
            username: username,
            items: items,
            total: total
        });
        await coll.deleteMany({
            username: username
        });
        await client.close();
        res.send("success");
    } else {
        res.status(401).send("failed");
    }
});

app.listen(8080, () => {
    console.log("Site loaded.");
})

const fs = require('fs')
const crypto = require('crypto')
const express = require('express')
const path = require('path')
const app = express()
const {MongoClient, ObjectId} = require('mongodb')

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
        let session = {'username': username, 'time': creationTime.getTime(), 
                      'role':result.role};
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
app.get('/admin', (req, res) => res.sendFile(path.join(public_html, 'admin.html')));
app.get('/cart', (req, res) => res.sendFile(path.join(public_html, 'cart.html')));

// Get Requests - Other Files
app.get('/source.js', (req, res) => res.sendFile(path.join(public_html, 'source.js')))
app.get('/style.css', (req, res) => res.sendFile(path.join(public_html, 'style.css')))
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(public_html, 'favicon.ico')))
app.get('/images/:fileName', (req, res) => {
    res.sendFile(path.join(public_html, `images/${req.params.fileName}`));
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
app.post('/getBooks', express.json(), async (req, res) => {
    let searchQuery = req.body.s;
    let filter = {};
    if(searchQuery != undefined) {
        filter['$or'] = [
            {'title': searchQuery},
            {'author': searchQuery}
        ];
    }
    if(req.body.genre != undefined) {
        filter.genre = req.body.genre;
    }
        
    let page = 0;
    let resultCount = 15;
    if (req.body.page !== undefined) {
        if (typeof req.body.page != "number" &&
            typeof req.body.page != "string"){
            res.status(400).send("failed");
            return;
        }
        if (typeof req.body.page == "string" &&
            req.body.page.trim() == "") {
            res.status(400).send("failed");
            return;
        }
        page = Number(req.body.page);
    
       if(page < 0 || page % 1 != 0) {
            res.status(400).send("failed");
            return;
       }
   }
    
    let client = new MongoClient('mongodb://localhost:27017');
    await client.connect();
    let db = client.db('glopsite');
    let coll = db.collection('books');
    // Skipping for pageination. If we have that many books
    let books = await coll.find(filter).skip(page*resultCount).limit(resultCount).toArray();
    await client.close();
    res.send({'books': books});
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
        let books = db.collection('books');
        for (let i = 0; i < cart.length; i++) {
            if (typeof cart[i].bookId == "string" &&
                ObjectId.isValid(cart[i].bookId)) {
                let book = await books.findOne({
                    _id: new ObjectId(cart[i].bookId)
                });
                if (book != null) {
                    cart[i].title = book.title;
                    cart[i].author = book.author;
                    cart[i].price = book.price;
                    cart[i].cover = book.cover;
                }
            }
        }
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
        if (typeof bookId != "string" ||
            !ObjectId.isValid(bookId)){
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let result = await coll.deleteOne({
            username: username, 
            bookId: bookId
        });
        await client.close();
        if (result.deletedCount == 0) {
            res.status(404).send("failed");
            return;
        }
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
        if (typeof bookId != "string" ||
            !ObjectId.isValid(bookId)) {
            res.status(400).send("failed");
            return;
        }
        if (typeof quantity != "number" || quantity < 1 ||
            quantity % 1 != 0){
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let result = await coll.updateOne({
            username: username,
            bookId: bookId
        }, {
            $set: {quantity: quantity}
        });
        await client.close();
        if (result.matchedCount == 0) {
            res.status(404).send("failed");
            return;
        }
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
        if (typeof bookId != "string" ||
            !ObjectId.isValid(bookId)){
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('carts');
        let books = db.collection('books');
        let book = await books.findOne({
            _id: new ObjectId(bookId)
        });
        if (book == null) {
            await client.close();
            res.status(404).send("failed");
            return;
        }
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
app.post('/getAllOrders', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)){
        let session = sessions.get(req.body.token);
        if(session.role != "admin"){
            res.status(403).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('orders');
        let orders = await coll.find({}).toArray();
        await client.close();
        res.send(orders);
    } else {
        res.status(401).send("failed");
    }
});
app.post('/markOrderReceived', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)){
        let session = sessions.get(req.body.token);
        if(session.role != "admin") {
            res.status(403).send("failed");
            return;
        }
        let orderId = req.body.orderId;
        if(typeof orderId != "string" ||
           !ObjectId.isValid(orderId)){
            res.status(400).send("failed");
            return;
        }
        let client = new MongoClient('mongodb://localhost:27017');
        await client.connect();
        let db = client.db('glopsite');
        let coll = db.collection('orders');
        let result = await coll.updateOne({
            _id: new ObjectId(orderId),
            dateReceived: null
        }, {
            $set: {dateReceived: new Date()}
        });
        await client.close();
        if (result.modifiedCount == 0){
            res.status(400).send("failed");
        } else { 
            res.send("success");
        }
    } else {
        res.status(401).send("failed");
    }
});
app.post('/checkout', express.json(), async (req, res) => {
    if (req.body && req.body.token && sessions.has(req.body.token)) {
        let session = sessions.get(req.body.token);
        let username = session.username;
        let recipient = req.body.recipient;
        let address = req.body.address;
        if (typeof recipient != "string" ||
            typeof address != "string" ||
            recipient.trim() == "" || address.trim() == "") {
            res.status(400).send("failed");
            return;
        }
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
            if (!ObjectId.isValid(cart[i].bookId)){
                await client.close();
                res.status(400).send("failed");
                return;
            }
            let book = await books.findOne({
               _id: new ObjectId(cart[i].bookId)
            });
            if  (book == null || typeof book.price != "number" ||
                book.price < 0 || book.price - book.price != 0) {
                await client.close();
                res.status(400).send("failed");
                return;
            }
            if (typeof cart[i].quantity != "number" ||
                cart[i].quantity < 1 ||
                cart[i].quantity % 1 != 0) {
                await client.close();
                res.status(400).send("failed");
                return;
            }
            total += book.price * cart[i].quantity;

            items.push({
                bookId: cart[i].bookId,
                title: book.title,
                author: book.author,
                quantity: cart[i].quantity,
                price: book.price
            });
        }
        await orders.insertOne({
            username: username,
            recipient: recipient,
            address: address,
            dateOrdered: new Date(),
            dateReceived: null,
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

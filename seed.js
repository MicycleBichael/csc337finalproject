/*
    This file initializes some seed data so that the database is not empty.
*/

const fs = require('fs')
const crypto = require('crypto')
const path = require('path');
const {MongoClient} = require('mongodb')

async function main() {
    let client = new MongoClient('mongodb://localhost:27017');
    try {
        await client.connect();
        let db = client.db('glopsite');
        let users = db.collection('users');
        let books = db.collection('books');
        let seedFile = JSON.parse(fs.readFileSync(path.join(__dirname, 'seedData.json'), {'encoding': 'utf8'}));

        console.log(`Preloading ${seedFile['users'].length} seed users...`);
        for(let i = 0; i < seedFile['users'].length; i++) {
            let currUser = seedFile['users'][i];
            let extant = await users.findOne({username: currUser['username']});
            if(extant == null) {
                let hash = crypto.createHash('sha256');
                let hashedPass = hash.update(currUser['password']).digest('hex');
                await users.insertOne({'username': currUser['username'],
                    'password': hashedPass, 'role': currUser['role']});
            } else {
                console.log(`User ${currUser['username']} already exists!`);
            }
        }
        console.log("Seed users loaded.");

        console.log(`Preloading ${seedFile['books'].length} seed books...`); 
        for(let i = 0; i < seedFile['books'].length; i++) {
            let currBook = seedFile['books'][i];
            let extant = await books.findOne({title: currBook['title'], author: currBook['author']});
            if(extant == null) {
                await books.insertOne({
                    'title': currBook['title'],
                    'author': currBook['author'],
                    'genre': currBook['genre'],
                    'cover': currBook['cover'],
                    'price': currBook['price']
                });
            } else {
                await  books.updateOne({
                    '_id': extant['_id']
                }, {
                    $set: {'price': currBook['price']}
               });
            }
        }
            
        console.log("Seed books loaded.");
    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

main();

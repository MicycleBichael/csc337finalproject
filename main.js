const fs = require('fs')
const crypto = require('crypto')
const express = require('express')
const path = require('path')
const app = express()
const {MongoClient} = require('mongodb')

const public_html = path.join(__dirname, 'public_html')

// Get Requests - Pages
app.get('', (req, res) => res.redirect('/home'));
app.get('/home', (req, res) => res.sendFile(path.join(public_html, 'home.html')));

// Get Requests - Other Files
app.get('/main.js', (req, res) => res.sendFile(path.join(public_html, 'main.js')))
app.get('/style.css', (req, res) => res.sendFile(path.join(public_html, 'style.css')))
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(public_html, 'favicon.ico')))

app.listen(8080, () => {
    console.log("Site loaded.");
})
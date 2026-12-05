var http = require('http')
var fs = require('fs')
path = require('path')

types = {
    '.html': 'text/html',
    '.png': 'image/png',
    '.jpg': 'image/jpeg'
}


http.createServer(function (req, res) {
    console.log(req.url)
    res.writeHead(200, {'Content-Type':'text/html'})

    if (req.url == "/"){
        fs.readFile(path.join(__dirname,'./about.html'), (err,data) =>{
            if (err) {
                res.end("Home file could not be loaded")
                return;
            }
            res.end(data)
        })
    }
    else if (req.url == "/store_clicked"){
        fs.readFile(path.join(__dirname,'./product.html'), (err,data) =>{
            if (err) {
                res.end("Product file could not be loaded")
                return;
            }
            res.end(data)
        })
    }
    else if (req.url == "/cart_clicked"){
        fs.readFile(path.join(__dirname,'./cart.html'), (err,data) =>{
            if (err) {
                res.end("Product file could not be loaded")
                return;
            }
            res.end(data)
        })
    }
    else if (req.url == "/contact_clicked"){
        fs.readFile(path.join(__dirname,'./contact.html'), (err,data) =>{
            if (err) {
                res.end("Product file could not be loaded")
                return;
            }
            res.end(data)
        })
    }
   
    
}).listen(8080)

console.log('Server started ...')


/*
    This file contains JavaScript logic used clientside by pages.
*/

async function loginSubmit() {

    let username = document.getElementById("username").value;
    let password = document.getElementById("password").value;
    let body = {
        'username': username,
        'password': password
    };
    let res = await fetch('/lgnaction', {
        'method': 'POST',
        'body': JSON.stringify(body),
        'headers': {'Content-Type': 'application/json'}
    });
    let text = await res.text();
    console.log(`this is our text '${text}'`);
    if(text == "") {
        document.getElementById('loginFail').style.display = "block";
    } else {
        window.localStorage.setItem('glopsiteToken', text);
        window.location.href = '/home';
    }
}

async function logout(){
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch ('/logout', {
        method: 'POST',
        body: JSON.stringify({
            token: token
        }),
        headers: {'Content-Type': 'application/json'}
    });
    localStorage.removeItem('glopsiteToken');
    window.location.href = '/login';
}

async function search() {
    let search = document.getElementById("searchBar").value;
    let redirect = `search?`;
    let paramList = [];
    if(search.length > 0) {
        paramList.push(`s=${search}`);
    }
    if(paramList.length > 0) {
        redirect += paramList.join("&");
        window.location.href = redirect;
    }
}

async function addBookToCart(id) {
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/addToCart', {
        method: 'POST',
        body: JSON.stringify({
            token: token,
            bookId: id
        }), 
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 200){
        alert("Book added to cart.");
    } else if (res.status == 401) {
        window.location.href = '/login';
    } else {
        alert("Failed to add book to cart.");
    }
}

// Page load functions
// This function contains logic common to loading all pages.
async function onLoad() {
    let token = window.localStorage.getItem('glopsiteToken');
    let body = {};
    if(token != null) {
        body = {'token': token}
    }
    let res = await fetch('/getLoggedUser', {
        'method': 'POST',
        'body': JSON.stringify(body),
        'headers': {'Content-Type': 'application/json'}
    });
    let json = await res.json();
    if (json.role == "admin") {
        document.getElementById('tabElementAdmin').style.display = "inline";
    }
}

async function onLoadHome() {
    onLoad();
    let token = window.localStorage.getItem('glopsiteToken');
    let body = {};
    if(token != null) {
        body = {'token': token}
    }
    let res = await fetch('/getLoggedUser', {
        'method': 'POST',
        'body': JSON.stringify(body),
        'headers': {'Content-Type': 'application/json'}
    });
    let json = await res.json();
    if(json.username) {
        let nameTest = document.getElementById('nameTest');
        nameTest.innerText = `Hello ${json['username']}! You had succesfuly logged in.`;
        document.getElementById('logoutButton').style.display = "inline";
    }
    if (json.role == "admin") {
        document.getElementById('tabElementAdmin').style.display = "inline";
    }
}

async function onLoadLogin() {
    onLoad();
    let password = document.getElementById("password");
    password.addEventListener("keypress", (event) => {
        if(event.key == "Enter") {
            loginSubmit();
        }
    });
}

async function onLoadSearch() {
    onLoad();
    let params = new URLSearchParams(document.location.search);
    let searchBar = document.getElementById('searchBar');
    searchBar.addEventListener("keypress", (event) => {
        if(event.key == "Enter") {
            search();
        }
    });
    let keys = params.keys();
    let s = params.get("s");
    if(s != null) {
        searchBar.value = s;
    }
    let searchObj = {};
    params.forEach((value, key) => {
        searchObj[key] = value;
    });
    console.log(searchObj);
    let res = await fetch('/getBooks', {
        'method': 'POST',
        'body': JSON.stringify(searchObj),
        'headers': {'Content-Type': 'application/json'}
    });
    let resJSON = await res.json();
    if(resJSON != null) {
        let resultsDiv = document.getElementById('resultsDiv');
        for(let i = 0; i < resJSON.books.length; i++) {
            let currBookObj = resJSON.books[i];
            let newBook = document.createElement('div');
            newBook.setAttribute("class", "bookTile");
            newBook.setAttribute("onclick", `addBookToCart("${currBookObj._id}")`);
            newBook.innerHTML += `
                <img src="${currBookObj.cover}" alt="Cover Image"><br>
                <span class="bookTitle">${currBookObj.title}</span><br>
                <span class="bookAuthor">${currBookObj.author}</span><br>
                <span class="bookGenre">${currBookObj.genre}</span>
            `;
            resultsDiv.appendChild(newBook);
        }
    }
}

async function onLoadCart() {
    onLoad();
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/getCart', {
        method: 'POST',
        body: JSON.stringify({
            token: token
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 401) {
        window.location.href = '/login';
        return;
    }
    if (res.status != 200) {
        alert("Failed to load cart.");
        return;
    }
    let cart = await res.json();
    console.log(cart);
    let cartItems = document.getElementById('cartItems');
    cartItems.innerHTML = "";
    if (cart.length == 0) {
        cartItems.textContent = "Your cart is empty.";
    }
    let total = 0;
    for (let i = 0; i < cart.length; i++) {
        let book = cart[i];
        total += book.price * book.quantity;
        let newBook = document.createElement('div');
        newBook.setAttribute("class", "cartTile");
        newBook.style.whiteSpace = "pre-line";
        newBook.textContent = 
            "Title: " + book.title + "\n" +
            "Author: " + book.author + "\n" + 
            "Price: $" + book.price + "\n" +
            "Quantity: " + book.quantity + "\n";
        let increase = document.createElement('button');
        increase.innerText = "+";
        increase.setAttribute("onclick",
                              `updateCartQuantity("${book.bookId}", ${book.quantity + 1})`);
        newBook.appendChild(increase);
        let decrease = document.createElement('button');
        decrease.innerText = "-";
        decrease.setAttribute("onclick",
                              `updateCartQuantity("${book.bookId}", ${book.quantity - 1})`);
        newBook.appendChild(decrease);
        if (book.quantity == 1) {
            decrease.disabled = true;
        }
        let button = document.createElement('button');
        button.innerText = "Remove";
        button.setAttribute("onclick",
                            `removeFromCart("${book.bookId}")`);
        newBook.appendChild(button)
        cartItems.appendChild(newBook);
    }
    document.getElementById('cartTotal').textContent = 
        "Total: $" + total.toFixed(2);
}
async function onLoadOrders() {
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/getOrders', {
        method: 'POST',
        body: JSON.stringify({
            token: token
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status != 200) {
        alert("Failed to load orders.");
        return;
    }
    let orders = await res.json();
    console.log(orders);
    let orderHistory = document.getElementById('orderHistory');
    orderHistory.innerHTML = "";
    if (orders.length == 0) {
        orderHistory.textContent = "You have no previous orders.";
    }
    for (let i = 0; i < orders.length; i++) {
        let order = orders[i];
        let newOrder = document.createElement('div');
        newOrder.setAttribute("class", "orderTile");
        newOrder.style.whiteSpace = "pre-line";
        newOrder.textContent = 
            "Recipient: " + order.recipient + "\n" +
            "Address: " + order.address + "\n" +
            "Date Ordered: " + order.dateOrdered + "\n";
        if (order.dateReceived == null) {
            newOrder.textContent += "Date Received: Pending\n";
        } else {
            newOrder.textContent +=
                "Date Received: " + order.dateReceived + "\n";
        }
        for (let j = 0; j < order.items.length; j++) {
            let book = order.items[j];
            newOrder.textContent += 
                "Title: " + book.title + "\n" + 
                "Author: " + book.author + "\n" + 
                "Quantity: " + book.quantity + "\n";
        }
        newOrder.textContent += "Total: $" + order.total + "\n";
        orderHistory.appendChild(newOrder);
    }
}
    
async function removeFromCart(bookId) {
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/removeFromCart', {
        method: 'POST',
        body: JSON.stringify({
            token: token,
            bookId: bookId
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 200) {
        onLoadCart();
    } else {
        alert("Failed to remove book.");
    }
}
async function updateCartQuantity(bookId, quantity) {
    let token = localStorage.getItem('glopsiteToken');
    console.log(quantity);
    console.log(typeof quantity);
    let res = await fetch('/updateCartQuantity', {
        method: 'POST',
        body: JSON.stringify({
            token: token,
            bookId: bookId,
            quantity: quantity
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 200) {
        onLoadCart();
    } else {
        alert("Failed to update quantity.");
    }
}
async function checkout() {
    let token = localStorage.getItem('glopsiteToken');
    let recipient = document.getElementById('recipient').value;
    let address = document.getElementById('address').value;
    if (recipient == "" || address == "") {
        alert("Please enter a recipient and address.");
        return;
    }
    let res = await fetch('/checkout', {
        method: 'POST',
        body: JSON.stringify({
            token: token,
            recipient: recipient,
            address: address
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 200){
        alert("Order placed successfully.");
        onLoadCart();
        onLoadOrders();
    } else {
        alert("Failed to place order.");
    }
}
    
async function onLoadAdmin(){
    onLoad();
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/getAllOrders', {
        method: 'POST',
        body: JSON.stringify({
            token: token
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status != 200){
        window.location.href = '/home';
        return;
    }
    let orders = await res.json();
    console.log(orders);
    let ordersDiv = document.getElementById('ordersDiv');
    ordersDiv.innerHTML = "";
    for (let i = 0; i < orders.length; i++){
        let order = orders[i];
        let newOrder = document.createElement('div');
        newOrder.setAttribute("class", "orderTile");
        newOrder.style.whiteSpace = "pre-line";
        newOrder.textContent = 
            "Username: " + order.username + "\n" +
            "Recipient: " + order.recipient + "\n" +
            "Address: " + order.address + "\n" +
            "Date Ordered: " + order.dateOrdered + "\n";
        if (order.dateReceived == null) {
            newOrder.textContent += "Date Received: Pending\n";
        } else {
            newOrder.textContent +=
                "Date Received: " + order.dateReceived + "\n";
        }
        for (let j = 0; j < order.items.length; j++) {
            let book = order.items[j];
            newOrder.textContent +=
                "Title: " + book.title + "\n" +
                "Author: " + book.author + "\n" +
                "Quantity: " + book.quantity + "\n";
        }
        newOrder.textContent += "Total: $" + order.total + "\n";
        if (order.dateReceived == null){
            let button = document.createElement('button');
            button.innerText = "Mark as Received";
            button.setAttribute("onclick",
                                `markOrderReceived("${order._id}")`);
            newOrder.appendChild(button);
        }
        ordersDiv.appendChild(newOrder);
    }
}
async function markOrderReceived(orderId) {
    let token = localStorage.getItem('glopsiteToken');
    let res = await fetch('/markOrderReceived', {
        method: 'POST',
        body: JSON.stringify({
            token: token,
            orderId: orderId
        }),
        headers: {'Content-Type': 'application/json'}
    });
    if (res.status == 200) {
        onLoadAdmin();
    } else {
        alert("Failed to update order.");
    }
}
async function tabClicked(tab){
    switch (tab){
        // case "colateral":
        //     window.location.href = '/home'
        //     break;
        case "home":
            window.location.href = '/home'
            break;
        case "login":
            window.location.href = '/login'
            break;
        case "search":
            window.location.href = '/search'
            break;
        case "cart":
            window.location.href = '/cart'
            break;
        case "admin":
            console.log('admin seen')
            window.location.href = '/admin'
        

    }
}

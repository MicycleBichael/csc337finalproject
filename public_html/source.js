async function onLoadLogin() {
    onLoad();
}

async function loginSubmit() {
    let username = document.getElementById("username").value;
    let password = document.getElementById("password").value;
    let body = {
        'username': username,
        'password': password
    };
    let res = await fetch('lgnaction', {
        'method': 'POST',
        'body': JSON.stringify(body),
        'headers': {'Content-Type': 'application/json'}
    });
    let text = await res.text();
    if(text == "") {
        document.getElementById('loginFail').style.display = "block";
    } else {
        window.localStorage.setItem('glopsiteToken', text);
        window.location.href = '/home';
    }
}

async function onLoadHome() {
    onLoad();
    let token = window.localStorage.getItem('glopsiteToken');
    let body = {};
    if(token != null) {
        body = {'token': token}
    }
    let res = await fetch('getLoggedUser', {
        'method': 'POST',
        'body': JSON.stringify(body),
        'headers': {'Content-Type': 'application/json'}
    });
    let json = await res.json();
    console.log(json);
    if(json.username) {
        let nameTest = document.getElementById('nameTest');
        nameTest.innerText = json['username'];
    }
}

async function onLoad() {

}
const fs = require("fs");
const key = fs.readFileSync(".//smart-deals-f6fc8-firebase-adminsdk-fbsvc-63dc1f7b04.json", "utf8");
const base64 = Buffer.from(key).toString("base64");
console.log(base64);
const express = require('express');
const cors = require('cors');
require('dotenv').config()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express()
const port = process.env.PORT || 3000
// console.log(process.env)


const admin = require("firebase-admin");
const decoded = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString("utf8");
const serviceAccount = JSON.parse(decoded);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});



// middleware all item
app.use(cors());
app.use(express.json());

const verifyFirebaseToken = async (req, res, next) => {
    const authorization = req.headers.authorization
    if (!authorization) {
        return res.status(401).send({ message: 'unauthorized access' })
    }
    const token = authorization.split(' ')[1]
    try {
        const decoded = await admin.auth().verifyIdToken(token)
        req.token_email = decoded.email
        next()
    } catch (error) {
        return res.status(401).send({ message: 'unauthorized access' })
    }
}


app.get('/', (req, res) => {
    res.send('simple-deals-server')
})

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.f47fo9z.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});


async function run() {
    try {
        // await client.connect();
        const database = client.db("smart-deals");
        const productsCollection = database.collection("products");
        const bidsCollection = database.collection("bids")
        const userCollection = database.collection("users")

        app.get('/products', verifyFirebaseToken, async (req, res) => {
            // const projectFields = {title: 1, price_min: 1, price_max: 1}
            // const cursor = productsCollection.find().sort({price_min: 1}).limit(5).project(projectFields)

            const email = req.query.email
            const query = {}
            if (email) {
                query.email = email
            }

            const cursor = productsCollection.find(query)
            const result = await cursor.toArray()
            res.send(result)
        })

        // latest product
        app.get('/latest-product', async (req, res) => {
            try {
                const cursor = productsCollection.find().sort({ created_at: -1 }).limit(6);
                const result = await cursor.toArray();
                res.send(result);
            } catch (err) {
                console.error(err);
                res.status(500).send({ message: "Internal Server Error" });
            }
        });


        app.get('/products/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: id }
            const result = await productsCollection.findOne(query)
            res.send(result)
        })


        // jwt custom
        app.post('/getToken', (req, res) => {
            const loggedUser = req.body.email
            const token = jwt.sign({ email: loggedUser }, process.env.JWT_SECRET, { expiresIn: "1h" })
            res.send({ token: token })
        })


        // user collection
        app.post('/users', async (req, res) => {
            const newUser = req.body
            // Use email to check if the user already exists
            const existingUser = await userCollection.findOne({ email: newUser.email });
            if (existingUser) {
                return res.send({ message: "User already exists", inserted: false });
            }

            const result = await userCollection.insertOne(newUser)
            res.send(result)
        })


        // product collection
        app.post('/products', verifyFirebaseToken, async (req, res) => {
            console.log('header in the post', req.headers)
            const newProduct = req.body
            const result = await productsCollection.insertOne(newProduct)
            res.send(result)
        })



        app.patch('/products/:id', async (req, res) => {
            const id = req.params.id
            const updateProduct = req.body
            const query = { _id: new ObjectId(id) }
            const update = {
                $set: {
                    name: updateProduct.name,
                    price: updateProduct.price
                }
            }
            const options = {}
            const result = await productsCollection.updateOne(query, update, options)
            res.send(result)

        })

        app.delete('/products/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: new ObjectId(id) }
            const result = await productsCollection.deleteOne(query)
            res.send(result)

        })



        // bids related  with firebase
        app.get("/bids", verifyFirebaseToken, async (req, res) => {
            // console.log(req.headers)
            const email = req.query.buyer_email
            const query = {}
            if (email) {
                if (email !== req.token_email) {
                    return res.status(403).send({ message: "unauthorize access" })
                }
                query.buyer_email = email
            }
            const cursor = bidsCollection.find(query)
            const result = await cursor.toArray()
            res.send(result)
        })


        //used projects
        app.get('/products/bids/:productId', async (req, res) => {
            const productId = req.params.productId
            const query = { product: productId }
            const cursor = bidsCollection.find(query).sort({ bid_price: -1 })
            const result = await cursor.toArray()
            res.send(result)

        })

        app.post('/bids', async (req, res) => {
            const newBids = req.body
            const result = await bidsCollection.insertOne(newBids)
            res.send(result)
        })
        app.delete('/bids/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: new ObjectId(id) }
            const result = await bidsCollection.deleteOne(query)
            res.send(result)
        })


        // await client.db("admin").command({ ping: 1 });
        // console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {

    }
}
run().catch(console.dir);



app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})
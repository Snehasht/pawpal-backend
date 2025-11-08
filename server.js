import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import connectDB from './config/mongodb.js'
import connectCloudinary from './config/cloudinary.js'
import adminRouter from './routes/adminRoute.js'
import petRouter from './routes/petRoute.js'
import userRouter from './routes/userRoute.js'
import paymentRouter from './routes/paymentRoute.js'


// app config
const app = express()
const port = process.env.PORT || 4000
connectDB()
connectCloudinary()

//middlewares
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors())

//api endpoints
app.use('/api/admin', adminRouter)
app.use('/api/pet',petRouter)
app.use('/api/user', userRouter)
app.use('/api/payment', paymentRouter)




app.get('/', (req, res) => {
    res.send('api running successfully')
})

app.listen(port, () => console.log("Server Started", port))
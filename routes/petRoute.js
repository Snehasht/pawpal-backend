import express from 'express'
import { petList, loginPet } from '../controllers/petController.js'

const petRouter = express.Router()

petRouter.get('/list',petList)
petRouter.post('/login',loginPet)


export default petRouter
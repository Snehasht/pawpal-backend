import express from 'express'
import { addPet, allPets,loginAdmin, appointmentsAdmin, appointmentCancel, adminDashboard } from '../controllers/adminController.js'
import upload from '../middlewares/multer.js'
import authAdmin from '../middlewares/authAdmin.js'
import { changeAvailability } from '../controllers/petController.js'

const adminRouter = express.Router()

adminRouter.post('/add-pet', authAdmin, upload.single('image'), addPet)
adminRouter.post('/login', loginAdmin)
adminRouter.post('/all-pets', authAdmin, allPets)
adminRouter.post('/change-availability', authAdmin, changeAvailability)
adminRouter.get('/appointments', authAdmin, appointmentsAdmin)
adminRouter.post('/cancel-appointment', authAdmin, appointmentCancel)
adminRouter.get('/dashboard', authAdmin, adminDashboard)


export default adminRouter
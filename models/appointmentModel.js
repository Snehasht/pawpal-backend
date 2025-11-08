import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema({
    userId: {type:String, required: true},
    petId: {type:String, required: true},
    slotDate: {type:String, required: true},
    slotTime: {type:String, required: true},
    userData: {type:Object, required: true},
    petData: {type:Object, required: true},
    amount: {type:Number, required: true},
    date: {type:Number, required: true},
    cancelled: {type:Boolean, required: false, default: false},
    payment: {type:Boolean, required: false, default: false},
    isCompleted: {type:Boolean, required: false, default: false},
    transactionId: {type:String, required: false},
    transactionUUID: {type:String, required: false},


})

const appointmentModel = mongoose.models.appointment || mongoose.model('appointment', appointmentSchema)
export default appointmentModel
import {v2 as cloudinary} from 'cloudinary'
import petModel from '../models/petModel.js'
import jwt from 'jsonwebtoken'
import appointmentModel from '../models/appointmentModel.js'
import userModel from '../models/userModel.js'


// API for adding pet
const addPet = async(req,res) => {

    try{
        

        const {name, breed, age, gender, size, vaccinated, description, location, address, fee} = req.body;
        const imagefile = req.file

        // checking for all data to add pet
        if(!name || !breed || !age || !gender ||!size ||!vaccinated ||!description || !location || !address || !fee ){
            return res.json({success: false, message: "All required fields must be filled"})
        }
        
        //upload image to clodinary
        const imageUpload = await cloudinary.uploader.upload(imagefile.path, {resource_type: "image"})
        const imageUrl = imageUpload.secure_url;

        const petData = {
            name,
            breed,
            age,
            gender,
            size,
            vaccinated,
            description,
            location,
            address: JSON.parse(address),
            fee,
            image: imageUrl,
             
        }

        const newPet = new petModel(petData)
        await newPet.save()

        res.json({success: true, message: "Pet Added "})

    }catch(error){
        console.log(error)
        res.json({success: false, message:error.message})
    }

}

//API for admin login
const loginAdmin = async(req,res) => {
    try{

        const {email, password} = req.body;

        if(email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD){

            const token = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });
            res.json({success:true,token})

        }else{
            res.json({success: false, message: "Invalid Credentials"})
        }


    }catch(error){
        console.log(error)
        res.json({success: false, message:error.message})
    }
}

// API to get all pets list for admin panel
const allPets =async (req,res) => {
    try {

        const pets = await petModel.find({})
        res.json({success:true,pets})
        
    } catch (error) {
        console.log(error)
        res.json({success: false, message:error.message})
    }

}

//API to get all appointments list

const appointmentsAdmin = async (req,res) => {
    try {
        
        const appointments = await appointmentModel.find({})
        res.json({success:true,appointments})

    } catch (error) {
        console.log(error)
        res.json({success: false, message:error.message})
    }
}

//API for appointment cancellation
const appointmentCancel = async (req,res) => {
  try {
    const {appointmentId} = req.body

    if (!appointmentId) {
      return res.json({success:false,message:'Missing appointmentId'})
    }

    const appointmentData = await appointmentModel.findById(appointmentId)

    if (!appointmentData) {
      return res.json({success:false,message:'Appointment not found'})
    }

    await appointmentModel.findByIdAndUpdate(appointmentId, {cancelled:true})

    //releasing pet slot

    const {petId,slotDate, slotTime} = appointmentData

    const petData = await petModel.findById(petId)

    let slots_booked = petData.slots_booked

    slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime)

    await petModel.findByIdAndUpdate(petId, {slots_booked})

    res.json({success:true, message:'Appointment Cancelled'})

  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: error.message });
  }
}

//API to get dashboard data for admin panel
const adminDashboard = async (req,res) => {
    try {
        
        const pets =  await petModel.find({})
        const users = await userModel.find({})
        const appointments = await appointmentModel.find({})

        // Sort appointments by date (newest first) and get latest 5
        const latestAppointments = appointments
            .sort((a, b) => (b.date || 0) - (a.date || 0))
            .slice(0, 5)

        const dashData = {
            pets : pets.length,
            appointments : appointments.length,
            adopters: users.length,
            latestAppointments: latestAppointments
        }

        res.json({success:true,dashData})

    } catch (error) {
        console.log(error)
        res.json({success:false,message: error.message})
    }
}

export {addPet, loginAdmin, allPets, appointmentsAdmin, appointmentCancel, adminDashboard}
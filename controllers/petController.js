import petModel from "../models/petModel.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

const changeAvailability = async (req,res) => {
    try {
        
        const {petId} = req.body

        const petData = await petModel.findById(petId)
        await petModel.findByIdAndUpdate(petId,{available: !petData.available})
        res.json({success:true, message: 'Availability Changed'})

    } catch (error) {
        console.log(error)
        res.json({success: false, message:error.message})
    }
}

const petList = async (req,res) => {
    try {
        const pets = await petModel.find({})
        
        res.json({success:true,pets})

    } catch (error) {
        console.log(error)
        res.json({success: false, message:error.message})
        
    }
}

//API for pet login
const loginPet = async (req,res) => {
    try {

        const {email, password} = req.body

        const pet = await petModel.findOne({email})
        
        if (!pet) {
            return res.json({success: false, message: 'Invalid Credentials'})
        }

        const isMatch = await bcrypt.compare(password, pet.password)

        if (isMatch) {

            const token = jwt.sign({id: pet._id}, process.env.JWT_SECRET)

            res.json({success: true, token})

        } else {
            res.json({success: false, message: 'Invalid Credentials'})
        }

    } catch (error) {
        console.log(error)
        res.json({success: false, message: error.message})
    }
}

export {changeAvailability, petList, loginPet}
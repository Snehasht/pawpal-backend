import validator from "validator";
import bcrypt from "bcrypt";
import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken";
import {v2 as cloudinary} from 'cloudinary'
import petModel from "../models/petModel.js";
import appointmentModel from "../models/appointmentModel.js";

// API to register user
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !password || !email) {
      return res.json({ success: false, message: "Missing Details" });
    }

    //validating email format
    if (!validator.isEmail(email)) {
      return res.json({ success: false, message: "Enter a valid email" });
    }

    // validating strong password
    if (password.length < 8) {
      return res.json({ success: false, message: "Enter a strong password" });
    }

    //hashing user password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const userData = {
      name,
      email,
      password: hashedPassword,
    };

    const newUser = new userModel(userData);
    const user = await newUser.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

    res.json({ success: true, token });
  } catch (error) {
    console.log(error)
    res.json({success: false, message:error.message})
  }
};

//API for user login
const loginUser = async (req,res) => {
    
    try {

        const {email,password} = req.body
        const user = await userModel.findOne({email})

        if (!user) {
            return res.json({success: false, message:'User does not exist'}) 
        }
        
        const isMatch = await bcrypt.compare(password,user.password)

        if (isMatch) {
            const token = jwt.sign({id:user._id}, process.env.JWT_SECRET)
            res.json({success:true, token})
        }else{
            res.json ({success: false,message:"Invalid credentials"})
        }

    } catch (error) {
       console.log(error)
       res.json({success: false, message:error.message}) 
        
    }

}

//API to get user profile data
const getProfile = async ( req,res) => {
  
  try {
    
   const userId= req.userId;

    const userData = await userModel.findById(userId).select('-password')

    res.json({success:true,userData})

  } catch (error) {
      console.log(error)
      res.json({success: false, message:error.message}) 
  }

}

//API to update user profile
 const updateProfile = async (req,res) => 
{
  try {
    
      const {name, phone, address, dob, gender} = req.body
      const userId = req.userId; // ✅ get from middleware
      const imageFile = req.file

      if (!name || !phone || !dob ||!gender) {
         return res.json({success:false,message:"Data Missing"})
      }

      await userModel.findByIdAndUpdate(userId,{name,phone,address:JSON.parse(address),dob,gender})
      
      if (imageFile) {
        
        //upload image to cloudinary
        const imageUpload =await cloudinary.uploader.upload(imageFile.path,{resource_type:'image'})
        const imageURL = imageUpload.secure_url

        await userModel.findByIdAndUpdate(userId,{image:imageURL})
      }

      res.json({success:true,message:"Profile Updated"})

  } catch (error) {
      console.log(error)
      res.json({success: false, message:error.message})
  }
}

 //API to book appointment
 const bookAppointment =async (req,res) => 
{
  try {
    
    const{userId, petId, slotDate, slotTime} = req.body

    const petData = await petModel.findById(petId)

    // Helper to normalize time strings to 24-hour HH:mm (handles "10:00 AM" etc.)
    const toCanonicalTime = (timeStr) => {
      if (!timeStr) return '';
      // If already in HH:mm format, return as-is
      const hhmmMatch = /^\d{2}:\d{2}$/.test(timeStr);
      if (hhmmMatch) return timeStr;
      // Try to parse common locale time strings
      const parsed = Date.parse(`1970-01-01 ${timeStr}`);
      if (!Number.isNaN(parsed)) {
        const d = new Date(parsed);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      }
      // Fallback: attempt manual AM/PM conversion
      const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*([APap][Mm])?$/);
      if (m) {
        let h = parseInt(m[1], 10);
        const mm = m[2];
        const ampm = (m[3] || '').toUpperCase();
        if (ampm === 'PM' && h < 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;
        return `${String(h).padStart(2,'0')}:${mm}`;
      }
      return timeStr; // last resort
    };

    //checking for slot availability with canonical time
    const slots_booked = (petData?.slots_booked) || {}
    const newCanonical = toCanonicalTime(slotTime);
    const existingForDate = Array.isArray(slots_booked[slotDate]) ? slots_booked[slotDate] : [];
    const existingCanonical = existingForDate.map(toCanonicalTime);

    if (existingCanonical.includes(newCanonical)) {
      return res.json({success:false,message:'Slot not available'});
    }

    const updatedForDate = Array.from(new Set([...existingCanonical, newCanonical]));
    slots_booked[slotDate] = updatedForDate;

    const userData =await userModel.findById(userId).select('-password')

    const petDataCopy = petData.toObject()
    delete petDataCopy.slots_booked

    const appointmentData ={
        userId,
        petId,
        userData,
      petData: petDataCopy,
      amount:petData.fee,
        slotTime,
        slotDate,
          date: Date.now(),
          cancelled: false,
          payment: false,
          isCompleted: false
      }
      const newAppointment = new appointmentModel(appointmentData)
      await newAppointment.save()

      //save new slots data in pet Data
      await petModel.findByIdAndUpdate(petId, { slots_booked });

      return res.json({ success:true, message: 'Appointment Booked', appointmentId: newAppointment._id });
    }
  catch (error) {
    console.log(error);
    return res.json({ success: false, message: error.message });
  }
}

//API to get user appointments for frontend my-appointments page
const listAppointment = async (req,res) => {
  try {
    const userId = req.userId; // set by authUser middleware from token
    if (!userId) {
      return res.json({ success: false, message: 'Unauthorized' });
    }
    const appointments = await appointmentModel.find({ userId });
    return res.json({ success: true, appointments });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: error.message });
  }
}

//API to cancel appointment
const cancelAppointment = async (req,res) => {
  try {
    const userId = req.userId; // from authUser middleware
    const {appointmentId} = req.body

    if (!appointmentId) {
      return res.json({success:false,message:'Missing appointmentId'})
    }

    const appointmentData = await appointmentModel.findById(appointmentId)

    if (!appointmentData) {
      return res.json({success:false,message:'Appointment not found'})
    }

    //verify appointment user
    if (appointmentData.userId !== userId){
      return res.json({success:false,message:'Unauthorized action'})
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



export {registerUser,loginUser,getProfile, updateProfile, bookAppointment, listAppointment , cancelAppointment}

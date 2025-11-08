import mongoose from "mongoose";

const petSchema = new mongoose.Schema({
  name: {type: String, required: true},
  breed: {type: String, required: true},
  age: {type: Number, required: true},
  gender: {type: String, enum: ["Male", "Female"], required: true},
  size: {type: String, required: true},
  vaccinated: {type: Boolean, default: true},
  description: {type: String,required: true},
  location: {type: String, required: true},
  address: {type: Object, required: true}, // Added address field as an object
  image: {type: String, required: true}, // URL or filename of the image
  fee: {type: Number, required: true}, // adoption fee
  date: { type: Date, default: Date.now },
  // Map of date string (YYYY-MM-DD) -> array of time strings booked for that date
  slots_booked: { type: Object, default: {} },
available: { type: Boolean, default: true },
},{minimize: false});

const petModel = mongoose.models.pet ||mongoose.model("Pet", petSchema);

export default petModel;

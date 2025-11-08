import express from 'express';
import { initiatePayment, paymentSuccess, paymentFailure, verifyPayment } from '../controllers/paymentController.js';
import authUser from '../middlewares/authUser.js';

const paymentRouter = express.Router();

// Initiate payment (requires authentication)
paymentRouter.post('/initiate', authUser, initiatePayment);

// Payment callbacks (no authentication needed - called by eSewa)
paymentRouter.get('/success', paymentSuccess);
paymentRouter.get('/failure', paymentFailure);
paymentRouter.post('/verify-payment', verifyPayment);

export default paymentRouter;


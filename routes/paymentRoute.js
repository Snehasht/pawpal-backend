import express from 'express';
import { initiatePayment, paymentSuccess, paymentFailure, verifyPayment, verifyPaymentByAppointment, markAsPaid } from '../controllers/paymentController.js';
import authUser from '../middlewares/authUser.js';

const paymentRouter = express.Router();

// Initiate payment (requires authentication)
paymentRouter.post('/initiate', authUser, initiatePayment);

// Payment callbacks (no authentication needed - called by eSewa)
paymentRouter.get('/success', paymentSuccess);
paymentRouter.post('/success', paymentSuccess); // Handle POST redirects from eSewa v2
paymentRouter.get('/failure', paymentFailure);
paymentRouter.post('/failure', paymentFailure); // Handle POST redirects from eSewa v2
paymentRouter.post('/verify-payment', verifyPayment);
paymentRouter.post('/verify-by-appointment', verifyPaymentByAppointment);
paymentRouter.post('/mark-as-paid', markAsPaid); // Mark payment as paid when status is COMPLETE

export default paymentRouter;


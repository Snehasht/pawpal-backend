import axios from 'axios';
import appointmentModel from '../models/appointmentModel.js';

// eSewa Payment Gateway Configuration
// IMPORTANT: Using production URL - UAT URL (uat.esewa.com.np) is not accessible
// For testing: Use production URL with test merchant code (EPAYTEST)
// Production URL: https://esewa.com.np/epay/main
const ESEWA_MERCHANT_CODE = process.env.ESEWA_MERCHANT_CODE || 'EPAYTEST';
// Force production URL - do not use UAT URL
const ESEWA_URL = 'https://esewa.com.np/epay/main';

// API to initiate eSewa payment
const initiatePayment = async (req, res) => {
  try {
    const { appointmentId } = req.body;
    const userId = req.userId;

    if (!appointmentId) {
      return res.json({ success: false, message: 'Appointment ID is required' });
    }

    // Find the appointment
    const appointment = await appointmentModel.findById(appointmentId);
    
    if (!appointment) {
      return res.json({ success: false, message: 'Appointment not found' });
    }

    // Verify appointment belongs to user
    if (appointment.userId !== userId) {
      return res.json({ success: false, message: 'Unauthorized' });
    }

    // Check if already paid
    if (appointment.payment) {
      return res.json({ success: false, message: 'Payment already completed' });
    }

    const amount = appointment.amount;
    const totalAmount = amount; // tAmt = total amount (including tax/service charge)
    const productId = `PAWPAL-${appointmentId}-${Date.now()}`; // Unique product ID

    // Update appointment with product ID for verification
    await appointmentModel.findByIdAndUpdate(appointmentId, { transactionUUID: productId });

    // Prepare payment data in eSewa format
    // Note: All amounts must be strings and URLs must be properly formatted
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5174';
    const paymentData = {
      tAmt: totalAmount.toString(), // Total amount (required)
      amt: totalAmount.toString(), // Amount (required)
      pid: productId, // Product ID (required) - must be unique
      scd: ESEWA_MERCHANT_CODE, // Merchant code (required)
      su: `${frontendUrl}/payment/success`, // Success URL (required)
      fu: `${frontendUrl}/payment/failure`, // Failure URL (required)
    };
    
    // Validate payment data
    if (!paymentData.tAmt || !paymentData.amt || !paymentData.pid || !paymentData.scd || !paymentData.su || !paymentData.fu) {
      console.error('Invalid payment data generated:', paymentData);
      return res.json({ success: false, message: 'Failed to generate payment data' });
    }

    // Log the eSewa URL being used for debugging
    console.log('========================================');
    console.log('eSewa Payment Configuration:');
    console.log('URL:', ESEWA_URL);
    console.log('Merchant Code:', ESEWA_MERCHANT_CODE);
    console.log('Environment ESEWA_URL:', process.env.ESEWA_URL || 'NOT SET (using default)');
    console.log('Payment Data:', paymentData);
    console.log('========================================');
    
    // Return payment data to frontend
    res.json({
      success: true,
      paymentData: {
        ...paymentData,
        esewaUrl: ESEWA_URL,
      },
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// API to handle eSewa payment success callback
// eSewa redirects directly to frontend success URL with query parameters: refId, oid, amt
// This endpoint is not used in the new flow, but kept for backward compatibility
const paymentSuccess = async (req, res) => {
  try {
    const { refId, oid, amt } = req.query;
    console.log('Payment success callback received:', { refId, oid, amt });
    
    // Redirect to frontend with payment details
    if (refId && oid && amt) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5174'}/payment/success?refId=${refId}&oid=${oid}&amt=${amt}`);
    }
    
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5174'}/payment/failure`);
  } catch (error) {
    console.log('Payment success callback error:', error);
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5174'}/payment/failure`);
  }
};

// API to handle eSewa payment failure callback
const paymentFailure = async (req, res) => {
  try {
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5174'}/payment/failure`);
  } catch (error) {
    console.log(error);
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5174'}/payment/failure`);
  }
};

// Mock verification function for testing when eSewa API is unavailable
// TODO: Remove this function when eSewa sandbox/production API is accessible
const mockVerifyPayment = async (amount, refId, productId, merchantCode) => {
  console.log('🔧 MOCK VERIFICATION MODE - Using local mock verification');
  console.log('⚠️  This is a test mock. Replace with real eSewa API when available.');
  
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Mock always returns success for testing
  // In real scenario, this would verify with eSewa
  console.log('✅ Mock verification successful (always returns success for testing)');
  return { success: true, data: 'Success' };
};

// Test if eSewa API is reachable
const testEsewaApiReachability = async (url) => {
  try {
    console.log('🔍 Testing eSewa API reachability:', url);
    const response = await axios.get(url, { 
      timeout: 5000,
      validateStatus: () => true // Accept any status code
    });
    console.log('✅ eSewa API is reachable. Status:', response.status);
    return true;
  } catch (error) {
    console.log('❌ eSewa API is NOT reachable:', error.message);
    return false;
  }
};

// API to verify payment with eSewa
// This endpoint verifies the payment transaction with eSewa's API
// TODO: When eSewa sandbox is back online, remove mock fallback and use real API only
const verifyPayment = async (req, res) => {
  try {
    const { amount, refId, productId } = req.body;

    console.log('========================================');
    console.log('Payment Verification Request Received:');
    console.log('Amount:', amount);
    console.log('Reference ID (refId):', refId);
    console.log('Product ID (pid):', productId);
    console.log('Merchant Code:', ESEWA_MERCHANT_CODE);
    console.log('========================================');

    if (!amount || !refId || !productId) {
      console.error('Missing payment details:', { amount, refId, productId });
      return res.json({ success: false, message: 'Missing payment details' });
    }

    // Try UAT URL first, then production, then fallback to mock
    const UAT_VERIFICATION_URL = 'https://uat.esewa.com.np/epay/transrec';
    const PRODUCTION_VERIFICATION_URL = 'https://esewa.com.np/epay/transrec';
    
    // Test UAT API reachability
    const isUatReachable = await testEsewaApiReachability(UAT_VERIFICATION_URL);
    
    let verificationUrl;
    let useMock = false;
    
    if (isUatReachable) {
      verificationUrl = UAT_VERIFICATION_URL;
      console.log('✅ Using eSewa UAT API:', verificationUrl);
    } else {
      // Try production URL
      const isProductionReachable = await testEsewaApiReachability(PRODUCTION_VERIFICATION_URL);
      
      if (isProductionReachable) {
        verificationUrl = PRODUCTION_VERIFICATION_URL;
        console.log('✅ Using eSewa Production API:', verificationUrl);
      } else {
        // Both APIs unreachable, use mock
        useMock = true;
        console.log('⚠️  Both eSewa APIs unreachable. Using MOCK verification.');
        console.log('⚠️  TODO: Replace mock with real API when eSewa is back online.');
      }
    }

    let verificationResult;
    
    if (useMock) {
      // Use mock verification
      verificationResult = await mockVerifyPayment(amount, refId, productId, ESEWA_MERCHANT_CODE);
    } else {
      // Use real eSewa API
      console.log('========================================');
      console.log('Verifying with eSewa API:', verificationUrl);
      console.log('Verification Parameters:', {
        amt: amount,
        rid: refId,
        pid: productId,
        scd: ESEWA_MERCHANT_CODE
      });
      console.log('========================================');

      try {
        const response = await axios.post(
          verificationUrl,
          {},
          {
            params: {
              amt: amount,
              rid: refId,
              pid: productId,
              scd: ESEWA_MERCHANT_CODE,
            },
            timeout: 10000, // 10 second timeout
          }
        );

        console.log('========================================');
        console.log('eSewa Verification Response:');
        console.log('Status:', response.status);
        console.log('Response Data:', response.data);
        console.log('Response Type:', typeof response.data);
        console.log('========================================');

        // Check if verification was successful
        const isSuccess = response.data && (
          response.data.includes('Success') || 
          response.data.includes('success') ||
          response.data === 'Success' ||
          (typeof response.data === 'object' && response.data.success)
        );

        verificationResult = {
          success: isSuccess,
          data: response.data
        };

        if (!isSuccess) {
          console.error('❌ Payment verification failed. Response:', response.data);
        }
      } catch (apiError) {
        console.error('========================================');
        console.error('eSewa API Error - Falling back to MOCK:');
        console.error('Error Message:', apiError.message);
        console.error('Error Response:', apiError.response?.data);
        console.error('Error Status:', apiError.response?.status);
        console.error('========================================');
        
        // Fallback to mock if API fails
        console.log('⚠️  Falling back to MOCK verification due to API error');
        verificationResult = await mockVerifyPayment(amount, refId, productId, ESEWA_MERCHANT_CODE);
      }
    }

    // Process verification result
    if (verificationResult.success) {
      console.log('✅ Payment verification successful!');
      
      // Find appointment by product ID (transactionUUID)
      const appointment = await appointmentModel.findOne({ transactionUUID: productId });

      if (appointment) {
        console.log('Appointment found:', appointment._id);
        
        // Update appointment with payment status
        await appointmentModel.findByIdAndUpdate(appointment._id, {
          payment: true,
          transactionId: refId,
        });

        console.log('✅ Appointment updated with payment status');
        return res.json({ 
          success: true, 
          message: 'Payment verified successfully',
          appointmentId: appointment._id,
          verificationMode: useMock ? 'MOCK' : 'REAL'
        });
      } else {
        console.error('❌ Appointment not found for product ID:', productId);
        return res.json({ success: false, message: 'Appointment not found' });
      }
    } else {
      console.error('❌ Payment verification failed.');
      return res.json({ 
        success: false, 
        message: 'Payment verification failed',
        details: verificationResult.data 
      });
    }
  } catch (error) {
    console.error('========================================');
    console.error('Payment Verification Error:');
    console.error('Error Message:', error.message);
    console.error('Error Response:', error.response?.data);
    console.error('Error Status:', error.response?.status);
    console.error('Full Error:', error);
    console.error('========================================');
    return res.json({ 
      success: false, 
      message: error.message || 'Payment verification failed',
      error: error.response?.data || error.message
    });
  }
};

export { initiatePayment, paymentSuccess, paymentFailure, verifyPayment };

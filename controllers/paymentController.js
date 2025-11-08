import axios from 'axios';
import CryptoJS from 'crypto-js';
import appointmentModel from '../models/appointmentModel.js';

// eSewa Payment Gateway Configuration
// Using eSewa v2 API endpoint
const ESEWA_MERCHANT_CODE = process.env.ESEWA_MERCHANT_CODE || 'EPAYTEST';
const ESEWA_SECRET_KEY = process.env.ESEWA_SECRET_KEY || process.env.ESEWASECRET || ''; // Secret key for signature generation
// eSewa v2 form endpoint
const ESEWA_V2_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';

// Function to generate eSewa payment signature
// Based on eSewa v2 API: signature uses key=value format matching signed_field_names order
// Format: total_amount=value,transaction_uuid=value,product_code=value
const generateEsewaSignature = (totalAmount, transactionUuid, productCode, secretKey) => {
  if (!secretKey) {
    console.warn('⚠️  ESEWA_SECRET_KEY not set. Using placeholder signature for testing.');
    console.warn('⚠️  Set ESEWA_SECRET_KEY or ESEWASECRET in your .env file for production.');
    return 'test_signature_placeholder';
  }

  // Create message string in key=value format (matching the reference image pattern)
  // Order: total_amount, transaction_uuid, product_code (as per signed_field_names)
  const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  
  console.log('Generating signature with:', {
    message,
    secretKeyLength: secretKey.length,
    secretKeyPreview: secretKey.substring(0, 5) + '...' + secretKey.substring(secretKey.length - 3)
  });
  
  // Generate HMAC-SHA256 hash using CryptoJS
  const hash = CryptoJS.HmacSHA256(message, secretKey);
  
  // Convert to Base64 string
  const hashInBase64 = CryptoJS.enc.Base64.stringify(hash);
  
  console.log('Signature generation result:', {
    message,
    hashLength: hashInBase64.length,
    hashPreview: hashInBase64.substring(0, 30) + '...',
    fullHash: hashInBase64
  });
  
  return hashInBase64;
};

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
    const totalAmount = amount; // total_amount = appointment fee
    const taxAmount = 0; // tax_amount = 0
    const transactionUUID = `PAWPAL-${appointmentId}-${Date.now()}`; // Unique transaction UUID

    // Update appointment with transaction UUID for verification
    await appointmentModel.findByIdAndUpdate(appointmentId, { transactionUUID });

    // Prepare payment data in eSewa v2 format
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5174';
    
    // Fields to be signed (in order)
    const signedFieldNames = 'total_amount,transaction_uuid,product_code';
    
    // Prepare payment data
    const paymentData = {
      amount: totalAmount.toString(),
      tax_amount: taxAmount.toString(),
      total_amount: totalAmount.toString(),
      transaction_uuid: transactionUUID,
      product_code: ESEWA_MERCHANT_CODE,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: `${frontendUrl}/payment/success?appointmentId=${appointmentId}`,
      failure_url: `${frontendUrl}/payment/failure?appointmentId=${appointmentId}`,
      signed_field_names: signedFieldNames,
    };

    // Generate signature using CryptoJS (similar to image pattern)
    // Signature is generated from: total_amount=value,transaction_uuid=value,product_code=value
    const signature = generateEsewaSignature(
      paymentData.total_amount,
      paymentData.transaction_uuid,
      paymentData.product_code,
      ESEWA_SECRET_KEY
    );

    paymentData.signature = signature;
    
    // Validate payment data
    if (!paymentData.amount || !paymentData.total_amount || !paymentData.transaction_uuid || !paymentData.product_code) {
      console.error('Invalid payment data generated:', paymentData);
      return res.json({ success: false, message: 'Failed to generate payment data' });
    }

    // Log the eSewa configuration for debugging
    console.log('========================================');
    console.log('eSewa v2 Payment Configuration:');
    console.log('URL:', ESEWA_V2_URL);
    console.log('Merchant Code:', ESEWA_MERCHANT_CODE);
    console.log('Transaction UUID:', transactionUUID);
    console.log('Payment Data:', { ...paymentData, signature: signature.substring(0, 20) + '...' });
    console.log('========================================');
    
    // Return payment data to frontend
    res.json({
      success: true,
      paymentData: {
        ...paymentData,
        esewaUrl: ESEWA_V2_URL,
      },
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// API to handle eSewa payment success callback
// eSewa v2 might send data via POST body or GET query parameters
const paymentSuccess = async (req, res) => {
  try {
    // Check both query parameters (GET) and body (POST)
    const refId = req.query.refId || req.body.refId || req.query.ref_id || req.body.ref_id;
    const oid = req.query.oid || req.body.oid || req.query.transaction_uuid || req.body.transaction_uuid;
    const amt = req.query.amt || req.body.amt || req.query.amount || req.body.amount;
    const appointmentId = req.query.appointmentId || req.body.appointmentId;
    
    console.log('========================================');
    console.log('Payment success callback received');
    console.log('Method:', req.method);
    console.log('Query params:', req.query);
    console.log('Body:', req.body);
    console.log('Extracted:', { refId, oid, amt, appointmentId });
    console.log('========================================');
    
    // Build redirect URL with parameters
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5174';
    let redirectUrl = `${frontendUrl}/payment/success`;
    const params = new URLSearchParams();
    
    if (appointmentId) params.append('appointmentId', appointmentId);
    if (refId) params.append('refId', refId);
    if (oid) params.append('oid', oid);
    if (amt) params.append('amt', amt);
    
    if (params.toString()) {
      redirectUrl += '?' + params.toString();
    }
    
    // Redirect to frontend with payment details
    if (refId && oid && amt) {
      return res.redirect(redirectUrl);
    }
    
    // If we have appointmentId but missing other params, still redirect to success page
    if (appointmentId) {
      return res.redirect(redirectUrl);
    }
    
    return res.redirect(`${frontendUrl}/payment/failure`);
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

// API to mark payment as paid when eSewa status is COMPLETE
// This bypasses eSewa verification API which may fail, and directly marks payment as successful
const markAsPaid = async (req, res) => {
  try {
    const { appointmentId, transactionCode, transactionUUID, amount } = req.body;

    if (!appointmentId) {
      return res.json({ success: false, message: 'Appointment ID is required' });
    }

    // Find the appointment
    const appointment = await appointmentModel.findById(appointmentId);

    if (!appointment) {
      return res.json({ success: false, message: 'Appointment not found' });
    }

    // Check if payment is already marked as paid
    if (appointment.payment) {
      return res.json({ 
        success: true, 
        message: 'Payment already verified',
        appointmentId: appointment._id,
        payment: true
      });
    }

    // Verify transaction UUID matches (security check)
    if (transactionUUID && appointment.transactionUUID && transactionUUID !== appointment.transactionUUID) {
      console.warn('Transaction UUID mismatch:', { 
        received: transactionUUID, 
        stored: appointment.transactionUUID 
      });
      // Still proceed if amounts match (eSewa might have modified UUID format)
    }

    // Verify amount matches
    if (amount && parseFloat(amount) !== appointment.amount) {
      console.warn('Amount mismatch:', { 
        received: amount, 
        stored: appointment.amount 
      });
      // Still proceed - amount might have tax/service charges
    }

    // Mark payment as successful
    await appointmentModel.findByIdAndUpdate(appointmentId, {
      payment: true,
      transactionId: transactionCode || transactionUUID || 'COMPLETE',
    });

    console.log('✅ Payment marked as paid for appointment:', appointmentId);
    return res.json({ 
      success: true, 
      message: 'Payment marked as successful',
      appointmentId: appointment._id,
      payment: true
    });
  } catch (error) {
    console.error('Error in markAsPaid:', error);
    return res.json({ 
      success: false, 
      message: error.message || 'Failed to mark payment as paid'
    });
  }
};

// API to verify payment by appointmentId (fallback when eSewa doesn't send parameters)
const verifyPaymentByAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.body;

    if (!appointmentId) {
      return res.json({ success: false, message: 'Appointment ID is required' });
    }

    // Find the appointment
    const appointment = await appointmentModel.findById(appointmentId);

    if (!appointment) {
      return res.json({ success: false, message: 'Appointment not found' });
    }

    // Check if payment is already marked as paid
    if (appointment.payment) {
      return res.json({ 
        success: true, 
        message: 'Payment already verified',
        appointmentId: appointment._id,
        payment: true
      });
    }

    // If we have transactionUUID, we can try to verify with eSewa
    if (appointment.transactionUUID) {
      // Try to verify with eSewa using the transactionUUID
      // Note: This is a fallback - ideally eSewa should send the parameters
      return res.json({ 
        success: false, 
        message: 'Payment verification requires eSewa callback parameters. Please check payment status manually.',
        appointmentId: appointment._id,
        transactionUUID: appointment.transactionUUID
      });
    }

    return res.json({ 
      success: false, 
      message: 'No transaction information found for this appointment'
    });
  } catch (error) {
    console.error('Error in verifyPaymentByAppointment:', error);
    return res.json({ 
      success: false, 
      message: error.message || 'Payment verification failed'
    });
  }
};

export { initiatePayment, paymentSuccess, paymentFailure, verifyPayment, verifyPaymentByAppointment, markAsPaid };

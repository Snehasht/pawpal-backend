import jwt from 'jsonwebtoken';

// user authentication middleware
const authUser = async (req, res, next) => {
  try {
    const {token} = req.headers;

    if (!token) {
      return res.json({ success: false, message: "Not Authorized Login Again" });
    }

    // Check if token is a valid string (not 'false' or other invalid values)
    if (typeof token !== 'string' || token === 'false' || token === 'null' || token === 'undefined') {
      return res.json({ success: false, message: "Invalid token. Please login again." });
    }

    // Verify token format before verifying
    if (!token.trim() || token.length < 10) {
      return res.json({ success: false, message: "Invalid token format. Please login again." });
    }

    const token_decode = jwt.verify(token, process.env.JWT_SECRET);

    if (!token_decode || !token_decode.id) {
      return res.json({ success: false, message: "Invalid token payload. Please login again." });
    }

    req.userId = token_decode.id
    next();

  } catch (error) {
    console.log('JWT Error:', error.message);
    if (error.name === 'JsonWebTokenError') {
      return res.json({ success: false, message: "Invalid token. Please login again." });
    }
    if (error.name === 'TokenExpiredError') {
      return res.json({ success: false, message: "Token expired. Please login again." });
    }
    res.json({ success: false, message: error.message || "Authentication failed" });
  }
};

export default authUser;
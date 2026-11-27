
const { z } = require('zod');

// Registration validation
const registerSchema = z.strictObject({
  name: z.string()
    .trim()
    .min(2, 'Name must have at least 2 characters')
    .max(100, 'Name is too long'),

  email: z.email()
    .max(255)
    .transform(email => email.toLowerCase()),

  password: z.string()
    .min(12, 'Password must have at least 12 characters')
    .max(128, 'Password is too long')
});

// Login validation
const loginSchema = z.strictObject({
  email: z.email()
    .max(255)
    .transform(email => email.toLowerCase()),

  password: z.string()
    .min(1, 'Password is required')
    .max(128, 'Password is too long')
});

// Export both validators
module.exports = {
  registerSchema,
  loginSchema
};

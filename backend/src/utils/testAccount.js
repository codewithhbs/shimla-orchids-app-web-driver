// Test/review login: fixed OTP, nothing sent. Override with TEST_MOBILES=num1,num2 and TEST_OTP
const list = (process.env.TEST_MOBILES || '7217619794').split(',').map((s) => s.trim()).filter(Boolean);
export const TEST_OTP = process.env.TEST_OTP || '123456';
export const isTestMobile = (m) => list.includes(m);

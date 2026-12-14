const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.EMAIL_FROM) {
    return null;
  }
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      ...(process.env.SMTP_USER ? {
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' },
      } : {}),
    });
  }
  return transporter;
}

function isEmailDeliveryConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
}

async function sendEmailCode({ to, code, purpose }) {
  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      const error = new Error('EMAIL_DELIVERY_UNAVAILABLE');
      error.code = 'EMAIL_DELIVERY_UNAVAILABLE';
      error.status = 503;
      throw error;
    }
    console.info(`[Auth] Development ${purpose} code for ${to}: ${code}`);
    return;
  }

  const subject = purpose === 'verify_email' ? 'Auction.mn имэйл баталгаажуулах код' : 'Auction.mn нууц үг сэргээх код';
  const text = `Таны баталгаажуулах код: ${code}\nКод 10 минутын дараа хүчингүй болно.`;
  await transport.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text,
    html: `<p>Таны баталгаажуулах код:</p><p style="font-size:24px;font-weight:bold;letter-spacing:6px">${code}</p><p>Код 10 минутын дараа хүчингүй болно.</p>`,
  });
}

module.exports = { isEmailDeliveryConfigured, sendEmailCode };

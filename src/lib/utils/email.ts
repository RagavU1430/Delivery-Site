import nodemailer from "nodemailer";

interface SendOtpEmailParams {
  to: string;
  otp: string;
  purpose: "signup" | "reset";
}

export async function sendOtpEmail({ to, otp, purpose }: SendOtpEmailParams) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD must be configured in .env.local");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass,
    },
  });

  const subject =
    purpose === "signup"
      ? "Verify your Sirunalli account"
      : "Reset your Sirunalli password";

  const heading =
    purpose === "signup"
      ? "Verify your email address"
      : "Reset your password";

  const bodyCopy =
    purpose === "signup"
      ? "Use the 6-digit code below to complete your Sirunalli account registration."
      : "Use the 6-digit code below to reset your Sirunalli password.";

  await transporter.sendMail({
    from: `Sirunalli <${user}>`,
    to,
    subject,
    html: `
      <div style="background-color:#FAF7F2;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F1F1F;">
        <div style="max-width:440px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E1D8;border-radius:12px;padding:32px;">
          <p style="margin:0 0 8px;font-size:20px;font-weight:600;color:#1F1F1F;">Sirunalli</p>
          <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;color:#1F1F1F;">${heading}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#6B6B6B;">${bodyCopy}</p>
          <div style="background:#FAF7F2;border:1px solid #E7E1D8;border-radius:12px;padding:16px;text-align:center;margin-bottom:24px;">
            <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1F1F1F;">${otp}</span>
          </div>
          <p style="margin:0;font-size:13px;color:#6B6B6B;">
            This code expires in 10 minutes. If you did not request this, you can safely ignore this email.
          </p>
        </div>
      </div>
    `,
  });
}

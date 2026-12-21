import { z } from "zod";
import { indianMobileSchema } from "./auth";

export const paymentMethodSchema = z.enum([
  "upi",
  "credit_card",
  "debit_card",
  "net_banking",
]);

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  mobile: indianMobileSchema,
  addressLine: z
    .string()
    .trim()
    .min(5, "Enter your house/street address")
    .max(200),
  city: z.string().trim().min(2, "Enter your city").max(60),
  state: z.string().trim().min(2, "Enter your state").max(60),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode"),
  paymentMethod: paymentMethodSchema,
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

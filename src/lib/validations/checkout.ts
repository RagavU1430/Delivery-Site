import { z } from "zod";
import { indianMobileSchema } from "./auth";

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
  paymentMethod: z.enum(["cod", "upi"]),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
